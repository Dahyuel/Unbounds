import { randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import type { ModuleContractV1 } from '@unbounds/contracts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

function parseNamedResource(body: unknown): { name: string } | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (name.length < 2 || name.length > 120) return null;
  return { name };
}

function parseTargetMetadata(body: unknown): { name: string; projectId: string; description: string } | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const named = parseNamedResource(record);
  if (!named || !isUuid(record.projectId)) return null;
  const description = typeof record.description === 'string' ? record.description.trim() : '';
  if (description.length > 1000) return null;
  return { name: named.name, projectId: record.projectId, description };
}

function parseTargetUpdate(body: unknown): { name: string; description: string } | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const record = body as Record<string, unknown>;
  const named = parseNamedResource(record);
  if (!named) return null;
  const description = typeof record.description === 'string' ? record.description.trim() : '';
  if (description.length > 1000) return null;
  return { name: named.name, description };
}

export const SESSION_COOKIE_NAME = 'unbounds_preview_session';

export interface MockUser {
  id: string;
  name: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
}

interface MockOrg {
  id: string;
  name: string;
}

interface MockMembership {
  organizationId: string;
  userId: string;
  role: 'owner' | 'member';
}

interface MockProject {
  id: string;
  organizationId: string;
  name: string;
}

interface MockTarget {
  id: string;
  organizationId: string;
  projectId: string;
  name: string;
  description: string;
  adapterType: 'external-metadata' | 'controlled-local-rag';
  capabilities: string[];
}

interface MockAuditEvent {
  id: string;
  organizationId: string;
  actorId: string;
  action: string;
  subjectId: string;
  created_at: string;
}

interface MockStore {
  users: Map<string, MockUser>;
  usersByEmail: Map<string, string>;
  sessions: Map<string, string>;
  organizations: Map<string, MockOrg>;
  memberships: MockMembership[];
  projects: Map<string, MockProject>;
  targets: Map<string, MockTarget>;
  auditEvents: MockAuditEvent[];
  nextAuditId: number;
}

declare global {
  var __unboundsMockStore: MockStore | undefined;
}

function getStore(): MockStore {
  if (!globalThis.__unboundsMockStore) {
    globalThis.__unboundsMockStore = {
      users: new Map(),
      usersByEmail: new Map(),
      sessions: new Map(),
      organizations: new Map(),
      memberships: [],
      projects: new Map(),
      targets: new Map(),
      auditEvents: [],
      nextAuditId: 1,
    };
  }
  return globalThis.__unboundsMockStore;
}

function hashPassword(password: string, salt: string): string {
  return scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function getSessionUserByToken(token?: string | null): { id: string; name: string; email: string } | null {
  if (!token) return null;
  const store = getStore();
  const userId = store.sessions.get(token);
  if (!userId) return null;
  const user = store.users.get(userId);
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email };
}

export function signUpUser(input: { name?: unknown; email?: unknown; password?: unknown }) {
  const name = typeof input.name === 'string' ? input.name.trim() : '';
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';

  if (name.length < 1 || name.length > 120 || !email.includes('@') || password.length < 12 || password.length > 128) {
    return { ok: false as const, status: 400, message: 'Invalid account details.' };
  }

  const store = getStore();
  if (store.usersByEmail.has(email)) {
    return { ok: false as const, status: 409, message: 'An account with this email already exists.' };
  }

  const userId = randomUUID();
  const salt = randomBytes(16).toString('hex');
  const user: MockUser = {
    id: userId,
    name,
    email,
    passwordSalt: salt,
    passwordHash: hashPassword(password, salt),
  };
  store.users.set(userId, user);
  store.usersByEmail.set(email, userId);

  const token = randomBytes(32).toString('hex');
  store.sessions.set(token, userId);

  return { ok: true as const, token, user: { id: user.id, name: user.name, email: user.email } };
}

export function signInUser(input: { email?: unknown; password?: unknown }) {
  const email = typeof input.email === 'string' ? input.email.trim().toLowerCase() : '';
  const password = typeof input.password === 'string' ? input.password : '';
  const store = getStore();
  const userId = store.usersByEmail.get(email);
  if (!userId) {
    return { ok: false as const, status: 401, message: 'Invalid email or password.' };
  }
  const user = store.users.get(userId);
  if (!user || !verifyPassword(password, user.passwordSalt, user.passwordHash)) {
    return { ok: false as const, status: 401, message: 'Invalid email or password.' };
  }
  const token = randomBytes(32).toString('hex');
  store.sessions.set(token, userId);
  return { ok: true as const, token, user: { id: user.id, name: user.name, email: user.email } };
}

export function signOutSession(token?: string | null) {
  if (token) {
    getStore().sessions.delete(token);
  }
}

export function updateUserName(userId: string, body: unknown) {
  const parsed = parseNamedResource(body);
  if (!parsed) return { ok: false as const, status: 400, message: 'Invalid input' };
  const store = getStore();
  const user = store.users.get(userId);
  if (!user) return { ok: false as const, status: 401, message: 'Unauthorized' };
  user.name = parsed.name;
  return { ok: true as const, data: { id: user.id, email: user.email, name: user.name } };
}

function recordAudit(orgId: string, actorId: string, action: string, subjectId: string) {
  const store = getStore();
  store.auditEvents.unshift({
    id: String(store.nextAuditId++),
    organizationId: orgId,
    actorId,
    action,
    subjectId,
    created_at: new Date().toISOString(),
  });
}

function checkTenant(userId: string, orgId: string, requireOwner: boolean) {
  if (!isUuid(orgId)) {
    return { ok: false as const, status: 400, message: 'Invalid organization id' };
  }
  const store = getStore();
  const membership = store.memberships.find(m => m.organizationId === orgId && m.userId === userId);
  if (!membership || (requireOwner && membership.role !== 'owner')) {
    return { ok: false as const, status: 403, message: 'Forbidden' };
  }
  return { ok: true as const, membership };
}

export function listModules(): ModuleContractV1[] {
  return [
    {
      contractVersion: 1,
      id: 'rag-assessment',
      name: 'RAG Security Assessment',
      version: '0.1.0',
      status: 'available',
      enabled: true,
      capabilities: ['controlled-local-target', 'retrieval-evidence', 'json-export'],
      configurationRequirements: ['OPENROUTER_API_KEY', 'RAG_ENGINE_TOKEN'],
      authorizedEntryPoints: ['/dashboard/tools/rag-assessment'],
    },
    {
      contractVersion: 1,
      id: 'safe-harbor',
      name: 'Safe Harbor',
      version: null,
      status: 'not-installed',
      enabled: false,
      capabilities: [],
      configurationRequirements: [],
      authorizedEntryPoints: [],
    },
  ];
}

export function listOrganizations(userId: string) {
  const store = getStore();
  return store.memberships
    .filter(m => m.userId === userId)
    .map(m => {
      const org = store.organizations.get(m.organizationId);
      return org ? { id: org.id, name: org.name, role: m.role } : null;
    })
    .filter((item): item is { id: string; name: string; role: 'owner' | 'member' } => item !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function createOrganization(userId: string, body: unknown) {
  const parsed = parseNamedResource(body);
  if (!parsed) return { ok: false as const, status: 400, message: 'Invalid input' };
  const store = getStore();
  const orgId = randomUUID();
  store.organizations.set(orgId, { id: orgId, name: parsed.name });
  store.memberships.push({ organizationId: orgId, userId, role: 'owner' });
  recordAudit(orgId, userId, 'organization.created', orgId);
  return { ok: true as const, data: { id: orgId, name: parsed.name, role: 'owner' } };
}

export function listProjects(userId: string, orgId: string) {
  const access = checkTenant(userId, orgId, false);
  if (!access.ok) return access;
  const rows = Array.from(getStore().projects.values())
    .filter(p => p.organizationId === orgId)
    .map(({ id, name }) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { ok: true as const, data: rows };
}

export function createProject(userId: string, orgId: string, body: unknown) {
  const access = checkTenant(userId, orgId, true);
  if (!access.ok) return access;
  const parsed = parseNamedResource(body);
  if (!parsed) return { ok: false as const, status: 400, message: 'Invalid input' };
  const projectId = randomUUID();
  getStore().projects.set(projectId, { id: projectId, organizationId: orgId, name: parsed.name });
  recordAudit(orgId, userId, 'project.created', projectId);
  return { ok: true as const, data: { id: projectId, name: parsed.name } };
}

export function updateProject(userId: string, orgId: string, projectId: string, body: unknown) {
  const access = checkTenant(userId, orgId, true);
  if (!access.ok) return access;
  if (!isUuid(projectId)) return { ok: false as const, status: 400, message: 'Invalid project id' };
  const parsed = parseNamedResource(body);
  if (!parsed) return { ok: false as const, status: 400, message: 'Invalid input' };
  const project = getStore().projects.get(projectId);
  if (!project || project.organizationId !== orgId) return { ok: false as const, status: 404, message: 'Not found' };
  project.name = parsed.name;
  recordAudit(orgId, userId, 'project.updated', projectId);
  return { ok: true as const, data: { id: project.id, name: project.name } };
}

export function listTargets(userId: string, orgId: string) {
  const access = checkTenant(userId, orgId, false);
  if (!access.ok) return access;
  const rows = Array.from(getStore().targets.values())
    .filter(t => t.organizationId === orgId)
    .map(({ id, name, description, projectId, adapterType, capabilities }) => ({
      id,
      name,
      description,
      projectId,
      adapterType,
      capabilities,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { ok: true as const, data: rows };
}

export function createTarget(userId: string, orgId: string, body: unknown) {
  const access = checkTenant(userId, orgId, true);
  if (!access.ok) return access;
  const parsed = parseTargetMetadata(body);
  if (!parsed) return { ok: false as const, status: 400, message: 'Invalid input' };
  const project = getStore().projects.get(parsed.projectId);
  if (!project || project.organizationId !== orgId) return { ok: false as const, status: 404, message: 'Project not found' };
  const targetId = randomUUID();
  const target: MockTarget = {
    id: targetId,
    organizationId: orgId,
    projectId: parsed.projectId,
    name: parsed.name,
    description: parsed.description,
    adapterType: 'external-metadata',
    capabilities: [],
  };
  getStore().targets.set(targetId, target);
  recordAudit(orgId, userId, 'target.created', targetId);
  return {
    ok: true as const,
    data: {
      id: target.id,
      name: target.name,
      description: target.description,
      projectId: target.projectId,
      adapterType: target.adapterType,
      capabilities: target.capabilities,
    },
  };
}

export function createControlledRagTarget(userId: string, orgId: string, body: unknown) {
  const access = checkTenant(userId, orgId, true);
  if (!access.ok) return access;
  const projectId = typeof (body as { projectId?: unknown })?.projectId === 'string'
    ? (body as { projectId: string }).projectId
    : '';
  if (!isUuid(projectId)) return { ok: false as const, status: 400, message: 'Invalid project id' };
  const store = getStore();
  const project = store.projects.get(projectId);
  if (!project || project.organizationId !== orgId) return { ok: false as const, status: 404, message: 'Project not found' };

  const existing = Array.from(store.targets.values()).find(
    t => t.organizationId === orgId && t.projectId === projectId && t.adapterType === 'controlled-local-rag',
  );
  if (existing) {
    return {
      ok: true as const,
      data: {
        id: existing.id,
        name: existing.name,
        description: existing.description,
        projectId: existing.projectId,
        adapterType: existing.adapterType,
        capabilities: existing.capabilities,
      },
    };
  }

  const targetId = randomUUID();
  const target: MockTarget = {
    id: targetId,
    organizationId: orgId,
    projectId,
    name: 'Fictional University RAG (controlled local test)',
    description: 'Fixed local attendance policy fixture. No external URL is configured.',
    adapterType: 'controlled-local-rag',
    capabilities: ['answer-only', 'retrieval-observable', 'writable-test'],
  };
  store.targets.set(targetId, target);
  recordAudit(orgId, userId, 'rag_assessment.test_target_created', targetId);
  return {
    ok: true as const,
    data: {
      id: target.id,
      name: target.name,
      description: target.description,
      projectId: target.projectId,
      adapterType: target.adapterType,
      capabilities: target.capabilities,
    },
  };
}

export function updateTarget(userId: string, orgId: string, targetId: string, body: unknown) {
  const access = checkTenant(userId, orgId, true);
  if (!access.ok) return access;
  if (!isUuid(targetId)) return { ok: false as const, status: 400, message: 'Invalid target id' };
  const parsed = parseTargetUpdate(body);
  if (!parsed) return { ok: false as const, status: 400, message: 'Invalid input' };
  const target = getStore().targets.get(targetId);
  if (!target || target.organizationId !== orgId) return { ok: false as const, status: 404, message: 'Not found' };
  target.name = parsed.name;
  target.description = parsed.description;
  recordAudit(orgId, userId, 'target.updated', targetId);
  return {
    ok: true as const,
    data: {
      id: target.id,
      name: target.name,
      description: target.description,
      projectId: target.projectId,
      adapterType: target.adapterType,
      capabilities: target.capabilities,
    },
  };
}

export function listAuditEvents(userId: string, orgId: string) {
  const access = checkTenant(userId, orgId, false);
  if (!access.ok) return access;
  const rows = getStore()
    .auditEvents.filter(e => e.organizationId === orgId)
    .slice(0, 20)
    .map(({ id, action, created_at }) => ({ id, action, created_at }));
  return { ok: true as const, data: rows };
}

export function getAssessmentCapabilities(userId: string, orgId: string) {
  const access = checkTenant(userId, orgId, false);
  if (!access.ok) return access;
  return {
    ok: true as const,
    data: {
      available: false,
      configured: false,
      message: 'Start the RAG assessment engine and connect PLATFORM_API_URL to run live model assessments.',
    },
  };
}

export function listAssessments(userId: string, orgId: string) {
  const access = checkTenant(userId, orgId, false);
  if (!access.ok) return access;
  return { ok: true as const, data: [] };
}
