import 'reflect-metadata';
import { Body, Controller, Get, Module, Param, Patch, Post, Req, UnauthorizedException, ForbiddenException, BadRequestException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { fromNodeHeaders, toNodeHandler } from 'better-auth/node';
import { id, namedResource, targetMetadata, targetUpdate, type ModuleContractV1 } from '@unbounds/contracts';
import type { PoolClient } from 'pg';
import { auth, db } from './auth.js';
import { env } from './config.js';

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
async function tenant<T>(req: Request, org: string, run: (client: PoolClient, user: string) => Promise<T>) {
  const user = await identity(req);
  parse(id, org);
  return transaction(async client => {
    const member = await client.query('select role from organization_memberships where organization_id=$1 and user_id=$2', [org,user.id]);
    if (!member.rowCount || (req.method !== 'GET' && member.rows[0].role !== 'owner')) throw new ForbiddenException();
    await client.query("select set_config('unbounds.organization',$1,true)",[org]);
    return run(client,user.id);
  });
}
function one<T>(rows: T[]): T {
  if (!rows.length) throw new NotFoundException();
  return rows[0];
}
async function audit(client: PoolClient, org: string, actor: string, action: string, subject: string) {
  await client.query('insert into audit_events(organization_id,actor_id,action,subject_id) values ($1,$2,$3,$4)',[org,actor,action,subject]);
}

@Controller('api/v1')
class PlatformController {
  @Get('me') async me(@Req() req: Request) {
    const { id, name, email } = await identity(req);
    return { id,name,email };
  }
  @Patch('me') async updateMe(@Req() req: Request,@Body() body: unknown) {
    const user = await identity(req);
    const {name} = parse(namedResource,body);
    await auth.api.updateUser({ headers: fromNodeHeaders(req.headers), body:{name} });
    return {id:user.id,email:user.email,name};
  }
  @Get('organizations') async organizations(@Req() req: Request) {
    const user = await identity(req);
    return (await db.query('select o.id,o.name,m.role from organizations o join organization_memberships m on m.organization_id=o.id where m.user_id=$1 order by o.name',[user.id])).rows;
  }
  @Post('organizations') async createOrganization(@Req() req: Request,@Body() body: unknown) {
    const user = await identity(req);
    const {name} = parse(namedResource,body);
    const org = randomUUID();
    return transaction(async client => {
      await client.query('insert into organizations values ($1,$2)',[org,name]);
      await client.query("insert into organization_memberships values ($1,$2,'owner')",[org,user.id]);
      await client.query("select set_config('unbounds.organization',$1,true)",[org]);
      await audit(client,org,user.id,'organization.created',org);
      return {id:org,name,role:'owner'};
    });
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
    });
  }
  @Patch('organizations/:org/projects/:resource') updateProject(@Req() req: Request,@Param('org') org: string,@Param('resource') resource: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const row = one((await client.query('update projects set name=$3 where organization_id=$1 and id=$2 returning id,name',[org,parse(id,resource),parse(namedResource,body).name])).rows);
      await audit(client,org,user,'project.updated',resource);
      return row;
    });
  }
  @Get('organizations/:org/targets') targets(@Req() req: Request,@Param('org') org: string) {
    return tenant(req,org,async client => (await client.query('select id,name,description,project_id as "projectId" from rag_targets where organization_id=$1 order by name',[org])).rows);
  }
  @Get('organizations/:org/targets/:resource') target(@Req() req: Request,@Param('org') org: string,@Param('resource') resource: string) {
    return tenant(req,org,async client => one((await client.query('select id,name,description,project_id as "projectId" from rag_targets where organization_id=$1 and id=$2',[org,parse(id,resource)])).rows));
  }
  @Post('organizations/:org/targets') createTarget(@Req() req: Request,@Param('org') org: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const data = parse(targetMetadata,body);
      one((await client.query('select id from projects where organization_id=$1 and id=$2',[org,data.projectId])).rows);
      const target = randomUUID();
      await client.query('insert into rag_targets values ($1,$2,$3,$4,$5)',[target,org,data.projectId,data.name,data.description]);
      await audit(client,org,user,'target.created',target);
      return {id:target,...data};
    });
  }
  @Patch('organizations/:org/targets/:resource') updateTarget(@Req() req: Request,@Param('org') org: string,@Param('resource') resource: string,@Body() body: unknown) {
    return tenant(req,org,async (client,user) => {
      const data = parse(targetUpdate,body);
      const row = one((await client.query('update rag_targets set name=$3, description=$4 where organization_id=$1 and id=$2 returning id,name,description,project_id as "projectId"',[org,parse(id,resource),data.name,data.description])).rows);
      await audit(client,org,user,'target.updated',resource);
      return row;
    });
  }
  @Get('modules') async modules(@Req() req: Request) {
    await identity(req);
    const {rows} = await db.query('select id,name from module_definitions order by id');
    return rows.map(({id,name}): ModuleContractV1 => ({contractVersion:1,id,name,version:null,status:'not-installed',enabled:false,capabilities:[],configurationRequirements:[],authorizedEntryPoints:[]}));
  }
  @Get('organizations/:org/audit') audit(@Req() req: Request,@Param('org') org: string) {
    return tenant(req,org,async client => (await client.query('select id,action,created_at from audit_events where organization_id=$1 order by id desc limit 20',[org])).rows);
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


