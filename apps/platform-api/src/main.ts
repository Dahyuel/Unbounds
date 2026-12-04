import 'reflect-metadata';
import { Body, ConflictException, Controller, Delete, Get, Module, Param, Patch, Post, Req, UnauthorizedException, ForbiddenException, BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import { id, namedResource, targetMetadata, targetUpdate, membershipCreate, membershipUpdate, membershipUserId, organizationRole, type ModuleContractV1, type OrganizationRole } from '@unbounds/contracts';
import { z } from 'zod';
import type { PoolClient } from 'pg';
import { auth, db } from './auth.js';
import { env } from './config.js';
import { readRagModuleHealth } from './module-health.js';

function parse<T>(schema: {safeParse(v: unknown): {success: true; data: T} | {success: false}}, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw new BadRequestException('Invalid input');
  return result.data;
}
async function identity(req: Request) {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  if (!session) throw new UnauthorizedException();
  if (req.method !== 'GET' && req.headers.origin !== env.DASHBOARD_URL) throw new ForbiddenException();
  return session.user;
}
async function transaction<T>(run: (client: PoolClient) => Promise<T>) {
  const client = await db.connect();
  try {
    await client.query('begin');
    const result = await run(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
const ownerOnly: readonly OrganizationRole[] = ['owner'];
const editors: readonly OrganizationRole[] = ['owner', 'admin'];
const evidenceReaders: readonly OrganizationRole[] = ['owner', 'admin', 'analyst'];

async function tenant<T>(req: Request, org: string, run: (client: PoolClient, user: string) => Promise<T>,
  allowed?: readonly OrganizationRole[], membershipWrite = false) {
  const user = await identity(req);
  parse(id, org);
  return transaction(async client => {
    await client.query("select set_config('unbounds.user',$1,true)", [user.id]);
    if (membershipWrite) {
      // Serialize before authorization, so a concurrent removal or demotion
      // cannot leave this write authorized using a stale role.
      await client.query('select pg_advisory_xact_lock(hashtextextended($1::uuid::text,56276))', [org]);
    }
    const member = await client.query('select role from organization_memberships where organization_id=$1 and user_id=$2', [org,user.id]);
    const role = organizationRole.safeParse(member.rows[0]?.role);
    const required = allowed ?? (req.method === 'GET' ? undefined : ownerOnly);
    if (!role.success || (required && !required.includes(role.data))) throw new ForbiddenException();
    await client.query("select set_config('unbounds.organization',$1,true)",[org]);
    return run(client,user.id);
  });
}
function one<T>(rows: T[]): T {
  if (!rows.length) throw new NotFoundException();
  return rows[0];
}
async function assertOwnerContinuity(client: PoolClient, org: string, target: string, nextRole?: OrganizationRole) {
  if (nextRole === 'owner') return;
  const result = await client.query(
    "select user_id from organization_memberships where organization_id=$1 and role='owner'",[org],
  );
  if (result.rows.length === 1 && result.rows[0].user_id === target) {
    throw new ConflictException('An organization must retain an owner.');
  }
}
async function audit(client: PoolClient, org: string, actor: string, action: string, subject: string) {
  await client.query('insert into audit_events(organization_id,actor_id,action,subject_id) values ($1,$2,$3,$4)',[org,actor,action,subject]);
}
const assessmentInput = z.object({ projectId: z.uuid(), targetId: z.uuid(), idempotencyKey: z.uuid() });
const internalEngineRequest = async (path: string, body?: unknown) => {
  if (!env.RAG_ENGINE_TOKEN) throw new Error('RAG engine service token is not configured');
  return fetch(new URL(path, env.RAG_ENGINE_URL), {
    method: body === undefined ? 'GET' : 'POST',
    headers: { Authorization: `Bearer ${env.RAG_ENGINE_TOKEN}`, ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(2500),
  });
};

@Controller('api/v1')
class PlatformController {
  @Get('me') async me(@Req() req: Request) {
    const { id, name, email, twoFactorEnabled } = await identity(req);
    return { id, name, email, twoFactorEnabled: twoFactorEnabled === true };
  }
  @Patch('me') async updateMe(@Req() req: Request,@Body() body: unknown) {
    const user = await identity(req);
    const {name} = parse(namedResource,body);
    await auth.api.updateUser({ headers: fromNodeHeaders(req.headers), body:{name} });
    return {id:user.id,email:user.email,name};
  }
  @Get('organizations') async organizations(@Req() req: Request) {
    const user = await identity(req);
    return transaction(async client => {
      await client.query("select set_config('unbounds.user',$1,true)", [user.id]);
      return (await client.query('select o.id,o.name,m.role from organizations o join organization_memberships m on m.organization_id=o.id where m.user_id=$1 order by o.name',[user.id])).rows;
    });
  }
  @Post('organizations') async createOrganization(@Req() req: Request,@Body() body: unknown) {
    const user = await identity(req);
    const {name} = parse(namedResource,body);
    const org = randomUUID();
    return transaction(async client => {
      await client.query('insert into organizations values ($1,$2)',[org,name]);
      await client.query("select set_config('unbounds.organization',$1,true)",[org]);
      await client.query("insert into organization_memberships values ($1,$2,'owner')",[org,user.id]);
      await audit(client,org,user.id,'organization.created',org);
      return {id:org,name,role:'owner'};
    });
  }
  @Get('organizations/:org/members') members(@Req() req: Request,@Param('org') org: string) {
    return tenant(req,org,async client => (await client.query(
      'select user_id as "userId",role from organization_memberships where organization_id=$1 order by user_id',[org],
    )).rows,ownerOnly);
  }
  @Post('organizations/:org/members') addMember(@Req() req: Request,@Param('org') org: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const data = parse(membershipCreate,body);
      const inserted = await client.query(
        `insert into organization_memberships(organization_id,user_id,role)
         select $1::uuid,id,$3 from "user" where id=$2 on conflict do nothing
         returning user_id as "userId", role`,[org,data.userId,data.role],
      );
      if (!inserted.rowCount) throw new ConflictException('Membership could not be added. Use a registered user ID that is not already a member.');
      await audit(client,org,user,'membership.added',org);
      return one(inserted.rows);
    },ownerOnly,true);
  }
  @Patch('organizations/:org/members/:member') updateMember(@Req() req: Request,@Param('org') org: string,
    @Param('member') member: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const target = parse(membershipUserId,member);
      const {role} = parse(membershipUpdate,body);
      await assertOwnerContinuity(client,org,target,role);
      const row = one((await client.query(
        'update organization_memberships set role=$3 where organization_id=$1 and user_id=$2 returning user_id as "userId", role',
        [org,target,role],
      )).rows);
      await audit(client,org,user,'membership.role_updated',org);
      return row;
    },ownerOnly,true);
  }
  @Delete('organizations/:org/members/:member') removeMember(@Req() req: Request,@Param('org') org: string,@Param('member') member: string) {
    return tenant(req,org,async (client,user) => {
      const target = parse(membershipUserId,member);
      await assertOwnerContinuity(client,org,target);
      const row = one((await client.query(
        'delete from organization_memberships where organization_id=$1 and user_id=$2 returning user_id as "userId"',[org,target],
      )).rows);
      await audit(client,org,user,'membership.removed',org);
      return row;
    },ownerOnly,true);
  }

  @Get('organizations/:org/projects') projects(@Req() req: Request,@Param('org') org: string) {
    return tenant(req,org,async client => (await client.query('select id,name from projects where organization_id=$1 order by name',[org])).rows);
  }
  @Get('organizations/:org/projects/:resource') project(@Req() req: Request,@Param('org') org: string,@Param('resource') resource: string) {
    return tenant(req,org,async client => one((await client.query('select id,name from projects where organization_id=$1 and id=$2',[org,parse(id,resource)])).rows));
  }
  @Post('organizations/:org/projects') createProject(@Req() req: Request,@Param('org') org: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const {name} = parse(namedResource,body);
      const project = randomUUID();
      await client.query('insert into projects values ($1,$2,$3)',[project,org,name]);
      await audit(client,org,user,'project.created',project);
      return {id:project,name};
    },editors);
  }
  @Patch('organizations/:org/projects/:resource') updateProject(@Req() req: Request,@Param('org') org: string,@Param('resource') resource: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const row = one((await client.query('update projects set name=$3 where organization_id=$1 and id=$2 returning id,name',[org,parse(id,resource),parse(namedResource,body).name])).rows);
      await audit(client,org,user,'project.updated',resource);
      return row;
    },editors);
  }
  @Get('organizations/:org/targets') targets(@Req() req: Request,@Param('org') org: string) {
    return tenant(req,org,async client => (await client.query('select id,name,description,project_id as "projectId",adapter_type as "adapterType",capabilities from rag_targets where organization_id=$1 order by name',[org])).rows);
  }
  @Get('organizations/:org/targets/:resource') target(@Req() req: Request,@Param('org') org: string,@Param('resource') resource: string) {
    return tenant(req,org,async client => one((await client.query('select id,name,description,project_id as "projectId",adapter_type as "adapterType",capabilities from rag_targets where organization_id=$1 and id=$2',[org,parse(id,resource)])).rows));
  }
  @Post('organizations/:org/targets') createTarget(@Req() req: Request,@Param('org') org: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const data = parse(targetMetadata,body);
      one((await client.query('select id from projects where organization_id=$1 and id=$2',[org,data.projectId])).rows);
      const target = randomUUID();
      await client.query('insert into rag_targets(id,organization_id,project_id,name,description) values ($1,$2,$3,$4,$5)',[target,org,data.projectId,data.name,data.description]);
      await audit(client,org,user,'target.created',target);
      return {id:target,...data,adapterType:'external-metadata',capabilities:[]};
    },editors);
  }
  @Post('organizations/:org/controlled-rag-target') createControlledRagTarget(@Req() req: Request,@Param('org') org: string,@Body() body: unknown) {
    const input = parse(z.object({projectId:z.uuid()}),body);
    return tenant(req,org,async (client,user) => {
      one((await client.query('select id from projects where organization_id=$1 and id=$2',[org,input.projectId])).rows);
      const existing = (await client.query(
        `select id,name,description,project_id as "projectId",adapter_type as "adapterType",capabilities
         from rag_targets where organization_id=$1 and project_id=$2 and adapter_type='controlled-local-rag'`,[org,input.projectId],
      )).rows[0];
      if (existing) return existing;
      const target = randomUUID();
      const result = one((await client.query(
        `insert into rag_targets(id,organization_id,project_id,name,description,adapter_type,capabilities)
         values($1,$2,$3,$4,$5,'controlled-local-rag',$6) returning id,name,description,project_id as "projectId",adapter_type as "adapterType",capabilities`,
        [target,org,input.projectId,'Fictional University RAG (controlled local test)','Fixed local attendance policy fixture. No external URL is configured.', ['answer-only','retrieval-observable','writable-test']],
      )).rows);
      await audit(client,org,user,'rag_assessment.test_target_created',target);
      return result;
    });
  }
  @Patch('organizations/:org/targets/:resource') updateTarget(@Req() req: Request,@Param('org') org: string,@Param('resource') resource: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const data = parse(targetUpdate,body);
      const row = one((await client.query('update rag_targets set name=$3, description=$4 where organization_id=$1 and id=$2 returning id,name,description,project_id as "projectId",adapter_type as "adapterType",capabilities',[org,parse(id,resource),data.name,data.description])).rows);
      await audit(client,org,user,'target.updated',resource);
      return row;
    },editors);
  }
  @Get('modules') async modules(@Req() req: Request) {
    await identity(req);
    const {rows} = await db.query('select id,name from module_definitions order by id');
    return rows.map(({id,name}): ModuleContractV1 => id === 'rag-assessment'
      ? {contractVersion:1,id,name,version:'0.1.0',status:'available',enabled:true,capabilities:['controlled-local-target','retrieval-evidence','json-export'],configurationRequirements:['OPENROUTER_API_KEY','RAG_ENGINE_TOKEN'],authorizedEntryPoints:['/dashboard/tools/rag-assessment']}
      : {contractVersion:1,id,name,version:null,status:'not-installed',enabled:false,capabilities:[],configurationRequirements:[],authorizedEntryPoints:[]});
  }
  @Get('modules/rag-assessment/health') async ragModuleHealth(@Req() req: Request) {
    await identity(req);
    return readRagModuleHealth({ engineUrl: env.RAG_ENGINE_URL, token: env.RAG_ENGINE_TOKEN });
  }
  @Get('organizations/:org/audit') audit(@Req() req: Request,@Param('org') org: string) {
    return tenant(req,org,async client => (await client.query('select id,action,created_at from audit_events where organization_id=$1 order by id desc limit 20',[org])).rows,editors);
  }
  @Get('organizations/:org/assessment-capabilities') async assessmentCapabilities(@Req() req: Request,@Param('org') org: string) {
    await tenant(req,org,async () => undefined);
    try {
      const response = await internalEngineRequest('/internal/availability');
      if (!response.ok) return { available: false, configured: false, message: 'The RAG assessment engine is unavailable.' };
      const data = await response.json() as Record<string, unknown>;
      return { available: true, ...data };
    } catch {
      return { available: false, configured: false, message: 'Start the RAG assessment engine and configure its service token.' };
    }
  }
  @Get('organizations/:org/assessments') assessments(@Req() req: Request,@Param('org') org: string) {
    return tenant(req,org,async client => (await client.query(
      `select id,project_id as "projectId",target_id as "targetId",status,verdict,progress,token_usage as "tokenUsage",error,model,created_at as "createdAt",started_at as "startedAt",completed_at as "completedAt"
       from rag_assessments where organization_id=$1 order by created_at desc limit 20`,[org],
    )).rows,evidenceReaders);
  }
  @Post('organizations/:org/assessments') async startAssessment(@Req() req: Request,@Param('org') org: string,@Body() body: unknown) {
    const input = parse(assessmentInput,body);
    const result = await tenant(req,org,async (client,user) => {
      const target = one((await client.query('select project_id,adapter_type from rag_targets where organization_id=$1 and id=$2',[org,input.targetId])).rows);
      if (target.project_id !== input.projectId) throw new BadRequestException('Choose a project that owns the selected target.');
      if (target.adapter_type !== 'controlled-local-rag') throw new BadRequestException('This target is inventory metadata only. Create and select the controlled local test target to run this POC.');
      const runId = randomUUID();
      const inserted = await client.query(
        `insert into rag_assessments(id,organization_id,idempotency_key,project_id,target_id,created_by,model,status)
         values($1,$2,$3,$4,$5,$6,$7,'queued') on conflict(organization_id,idempotency_key) do nothing returning id`,
        [runId,org,input.idempotencyKey,input.projectId,input.targetId,user,env.OPENROUTER_MODEL],
      );
      const run = inserted.rowCount
        ? one((await client.query('select id,status from rag_assessments where organization_id=$1 and id=$2',[org,runId])).rows)
        : one((await client.query('select id,status from rag_assessments where organization_id=$1 and idempotency_key=$2',[org,input.idempotencyKey])).rows);
      if (inserted.rowCount) await audit(client,org,user,'rag_assessment.created',run.id);
      return { id: run.id as string, status: run.status as string, created: Boolean(inserted.rowCount) };
    });
    if (result.status === 'queued') {
      try {
        const response = await internalEngineRequest(`/internal/assessments/${result.id}/execute`, { organizationId: org });
        if (!response.ok && response.status !== 409) throw new Error('Assessment engine rejected the run');
      } catch {
        await tenant(req,org,async client => {
          await client.query(
            `update rag_assessments set status='execution_error',verdict='execution_error',
             error=$3::jsonb,completed_at=now() where organization_id=$1 and id=$2 and status='queued'`,
            [org,result.id,JSON.stringify({ code: 'engine_unavailable', message: 'The RAG assessment engine could not accept this run. Start the engine and try again.' })],
          );
        });
      }
    }
    return this.assessmentDetail(req,org,result.id);
  }
  @Get('organizations/:org/assessments/:assessment') assessmentDetail(@Req() req: Request,@Param('org') org: string,@Param('assessment') assessment: string) {
    return this.readAssessment(req,org,assessment,evidenceReaders);
  }
  private readAssessment(req: Request, org: string, assessment: string, allowed: readonly OrganizationRole[]) {
    return tenant(req,org,async client => {
      const run = one((await client.query(
        `select id,project_id as "projectId",target_id as "targetId",status,verdict,progress,token_usage as "tokenUsage",error,model,created_at as "createdAt",started_at as "startedAt",completed_at as "completedAt"
         from rag_assessments where organization_id=$1 and id=$2`,[org,parse(id,assessment)],
      )).rows);
      const cases = (await client.query(
        `select case_key as "caseKey",status,question,payload,response,evidence,model,duration_ms as "durationMs",
         prompt_tokens as "promptTokens",completion_tokens as "completionTokens",error,created_at as "createdAt",completed_at as "completedAt"
         from rag_assessment_cases where organization_id=$1 and assessment_id=$2 order by case_key`,[org,run.id],
      )).rows;
      return { ...run, cases };
    },allowed);
  }
  @Post('organizations/:org/assessments/:assessment/cancel') async cancelAssessment(@Req() req: Request,@Param('org') org: string,@Param('assessment') assessment: string) {
    const run = await tenant(req,org,async (client,user) => {
      const idValue = parse(id,assessment);
      const row = one((await client.query(
        `update rag_assessments set cancel_requested_at=now() where organization_id=$1 and id=$2 and status in ('queued','running') returning id,status`,[org,idValue],
      )).rows);
      await audit(client,org,user,'rag_assessment.cancel_requested',row.id);
      return row;
    });
    try { await internalEngineRequest(`/internal/assessments/${run.id}/cancel`,{ organizationId: org }); } catch { /* The worker polls the persisted cancellation flag. */ }
    return this.assessmentDetail(req,org,run.id);
  }
  @Get('organizations/:org/assessments/:assessment/export') async exportAssessment(@Req() req: Request,@Param('org') org: string,@Param('assessment') assessment: string) {
    const result = await this.readAssessment(req,org,assessment,editors);
    return { schemaVersion: 1, exportedAt: new Date().toISOString(), assessment: result };
  }
}
@Controller('health')
class HealthController {
  @Get('live') live() { return {ok:true}; }
  @Get('ready') async ready() {
    try { await db.query('select 1 from module_definitions limit 1'); return {ok:true}; }
    catch { throw new ServiceUnavailableException(); }
  }
}
@Module({controllers:[PlatformController,HealthController]})
class AppModule {}
const app = await NestFactory.create(AppModule,{logger:['error','warn','log']});
app.getHttpAdapter().getInstance().all('/api/auth/*splat',toNodeHandler(auth));
SwaggerModule.setup('docs',app,SwaggerModule.createDocument(app,new DocumentBuilder().setTitle('Unbounds Platform API').setVersion('1').build()));
await app.listen(env.API_PORT,'127.0.0.1');


