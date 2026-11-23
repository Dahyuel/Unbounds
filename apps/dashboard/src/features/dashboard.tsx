'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import type { ModuleContractV1 } from '@unbounds/contracts';
import { api, ApiFailure } from '../lib/api';
import { Button } from '../components/ui';
import { RagAssessmentWorkspace } from './rag-assessment';

type Item = { id: string; name: string; description?: string; role?: string };
type Event = { id: string; action: string; created_at: string };
type ToolId = 'safe-harbor' | 'rag-assessment';

const navigation = [
  { label: 'Home', href: '/dashboard', icon: '⌂' },
  { label: 'Tools', href: '/dashboard/tools', icon: '◇' },
  { label: 'Analytics', href: '/dashboard/analytics', icon: '▥' },
  { label: 'Settings', href: '/dashboard/settings', icon: '⚙' },
];

const toolDetails: Record<ToolId, { title: string; description: string; eyebrow: string; icon: string; bullets: string[] }> = {
  'safe-harbor': {
    title: 'Safe Harbor',
    description: 'Set guardrails around AI interactions and keep policy decisions visible to your team.',
    eyebrow: 'AI interaction protection',
    icon: '◈',
    bullets: ['Policy configuration', 'Prompt and response controls', 'Governance activity'],
  },
  'rag-assessment': {
    title: 'RAG Security Assessment',
    description: 'Organize the targets you plan to assess and review security assessment activity.',
    eyebrow: 'Retrieval security',
    icon: '⌕',
    bullets: ['Assessment targets', 'Assessment runs and findings', 'Evidence and reports'],
  },
};

function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}>{children}</section>;
}

function SectionHeading({ eyebrow, title, detail }: { eyebrow?: string; title: string; detail?: string }) {
  return <div className="section-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h1>{title}</h1>{detail && <p className="section-detail">{detail}</p>}</div></div>;
}

function Metric({ label, value, detail, icon }: { label: string; value: string | number; detail: string; icon: string }) {
  return <Panel className="metric-card"><div className="metric-top"><span className="metric-icon">{icon}</span><span className="metric-kicker">Workspace</span></div><p className="metric-label">{label}</p><p className="metric-value">{value}</p><p className="metric-detail">{detail}</p></Panel>;
}

export function Dashboard({ section, name, email }: { section: string; name: string; email: string }) {
  const [organizations, setOrganizations] = useState<Item[]>([]);
  const [org, setOrg] = useState('');
  const [projects, setProjects] = useState<Item[]>([]);
  const [targets, setTargets] = useState<Item[]>([]);
  const [modules, setModules] = useState<ModuleContractV1[]>([]);
  const [events, setEvents] = useState<Event[]>([]);
  const [revision, refresh] = useState(0);
  const [ready, setReady] = useState(false);
  const [loadedOrg, setLoadedOrg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  function report(failure: unknown) {
    if (failure instanceof ApiFailure && failure.status === 401) { window.location.replace('/login'); return; }
    setError('We couldn’t complete that request. Check the details and try again.');
  }

  useEffect(() => {
    let active = true;
    Promise.all([api<Item[]>('v1/organizations'), api<ModuleContractV1[]>('v1/modules')])
      .then(([orgs, available]) => {
        if (active) {
          setOrganizations(orgs);
          setModules(available);
          setOrg(current => orgs.some(item => item.id === current) ? current : orgs[0]?.id ?? '');
        }
      }).catch(failure => { if (active) report(failure); }).finally(() => { if (active) setReady(true); });
    return () => { active = false; };
  }, [revision]);

  useEffect(() => {
    if (!org) { setProjects([]); setTargets([]); setEvents([]); setLoadedOrg(''); return; }
    let active = true;
    const prefix = `v1/organizations/${org}`;
    Promise.all([api<Item[]>(`${prefix}/projects`), api<Item[]>(`${prefix}/targets`), api<Event[]>(`${prefix}/audit`)])
      .then(([p, t, e]) => { if (active) { setProjects(p); setTargets(t); setEvents(e); setLoadedOrg(org); } })
      .catch(failure => { if (active) report(failure); });
    return () => { active = false; };
  }, [org, revision]);

  async function submit(event: FormEvent<HTMLFormElement>, path: string, method = 'POST') {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true); setError('');
    try {
      await api(path, Object.fromEntries(new FormData(form)), method);
      if (method === 'PATCH') window.location.reload();
      else { form.reset(); refresh(value => value + 1); }
    } catch (failure) { report(failure); } finally { setBusy(false); }
  }

  async function logout() {
    setBusy(true);
    try { await api('auth/sign-out', {}); window.location.replace('/login'); }
    catch (failure) { report(failure); setBusy(false); }
  }

  const prefix = `v1/organizations/${org}`;
  const organization = organizations.find(item => item.id === org);
  const owner = organization?.role === 'owner';
  const tenantReady = loadedOrg === org;
  const current = navigation.find(item => item.href === (section === 'home' ? '/dashboard' : `/dashboard/${section.split('/')[0]}`)) ?? navigation[0];
  const tool = section.startsWith('tools/') ? toolDetails[section.split('/')[1] as ToolId] : undefined;
  const moduleStatus = (id: ToolId) => modules.find(item => item.id === id)?.status ?? 'not-installed';

  return <div className="workspace-shell">
    <header className="workspace-header">
      <Link href="/dashboard" className="brand-lockup" aria-label="Unbounds home"><img src="/brand/unbounds-logo-original-color.png" alt="" /><span>Workspace</span></Link>
      <nav aria-label="Main navigation" className="main-nav">
        {navigation.map(item => <Link key={item.href} href={item.href} aria-current={current.href === item.href ? 'page' : undefined} className="nav-link"><span className="nav-icon" aria-hidden="true">{item.icon}</span>{item.label}</Link>)}
      </nav>
      <div className="account-menu"><span className="avatar" aria-hidden="true">{(name || email || 'U').slice(0, 1).toUpperCase()}</span><div className="account-copy"><strong>{name}</strong><span>{organization?.name ?? 'Personal workspace'}</span></div><button type="button" className="logout-button" onClick={logout} disabled={busy}>Log out</button></div>
    </header>

    <main className="workspace-main">
      <div className="welcome-row"><div><p className="eyebrow">UNBOUNDS SECURITY WORKSPACE</p><h1>{section === 'home' ? `Welcome back, ${name.split(' ')[0] || 'there'}` : section === 'analytics' ? 'Analytics' : section === 'settings' ? 'Settings' : tool?.title ?? 'Your tools'}</h1><p className="section-detail">{section === 'home' ? 'A clear view of your organization, security tools, and recent activity.' : section === 'analytics' ? 'A live snapshot of the workspace data currently available.' : section === 'settings' ? 'Manage your profile and the organization you are working in.' : tool?.description ?? 'Choose a security tool to open its workspace.'}</p></div>
        {organizations.length > 0 && <label className="org-switcher"><span>Workspace</span><select value={org} onChange={event => setOrg(event.target.value)} aria-label="Current organization">{organizations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>}
      </div>

      {error && <div role="alert" className="alert"><span>{error}</span><button type="button" onClick={() => { setError(''); refresh(value => value + 1); }}>Retry</button></div>}
      {!ready && <Panel><p role="status">Loading your workspace…</p></Panel>}

      {ready && !org && <Panel className="onboarding-card"><div className="onboarding-mark">U</div><p className="eyebrow">YOUR SECURE WORKSPACE</p><h2>Start with an organization</h2><p>Create your organization to bring your security work together in one place.</p><form onSubmit={event => submit(event, 'v1/organizations')}><label>Organization name<input name="name" required minLength={2} maxLength={120} placeholder="e.g. Acme Security" /></label><Button disabled={busy}>Create organization</Button></form></Panel>}

      {section === 'home' && org && <div className="page-stack">
        <div className="metric-grid"><Metric label="Projects" value={tenantReady ? projects.length : '—'} detail="Registered in this workspace" icon="▦" /><Metric label="Targets" value={tenantReady ? targets.length : '—'} detail="Metadata registered for review" icon="◎" /><Metric label="Security tools" value={modules.length} detail="Listed in the platform registry" icon="◇" /><Metric label="Recent events" value={tenantReady ? events.length : '—'} detail="Recorded workspace activity" icon="↗" /></div>
        <div className="content-grid"><Panel><div className="panel-heading"><div><p className="eyebrow">YOUR TOOLKIT</p><h2>Security tools</h2></div><Link href="/dashboard/tools" className="text-link">View all tools <span aria-hidden="true">→</span></Link></div><div className="tool-mini-grid">{(Object.keys(toolDetails) as ToolId[]).map(id => <ToolCard key={id} id={id} status={moduleStatus(id)} compact />)}</div></Panel>
          <Panel><div className="panel-heading"><div><p className="eyebrow">WORKSPACE PULSE</p><h2>Recent activity</h2></div><Link href="/dashboard/analytics" className="icon-link" aria-label="View analytics">↗</Link></div>{tenantReady && events.length ? <ul className="activity-list">{events.slice(0, 5).map(event => <li key={event.id}><span className="activity-dot" /><div><strong>{event.action.replaceAll('.', ' ')}</strong><time>{new Date(event.created_at).toLocaleString()}</time></div></li>)}</ul> : <EmptyState title="Nothing to report yet" detail={tenantReady ? 'Workspace activity will appear here as your team gets started.' : 'Loading your recent workspace activity…'} />}</Panel></div>
      </div>}

      {section === 'tools' && org && <div className="page-stack"><Panel className="tools-intro"><p className="eyebrow">UNBOUNDS TOOLKIT</p><h2>Protection and assessment, in one workspace.</h2><p>Open a tool to see its workspace, configuration areas, and current availability.</p></Panel><div className="tool-grid">{(Object.keys(toolDetails) as ToolId[]).map(id => <ToolCard key={id} id={id} status={moduleStatus(id)} />)}</div></div>}

      {tool && org && <div className="page-stack"><Link href="/dashboard/tools" className="back-link">← All tools</Link><div className="tool-hero"><div className="tool-hero-icon">{tool.icon}</div><div><p className="eyebrow">{tool.eyebrow}</p><h2>{tool.title}</h2><p>{tool.description}</p></div><span className={`status-pill ${moduleStatus(section.split('/')[1] as ToolId) === 'available' ? 'is-ready' : ''}`}>{moduleStatus(section.split('/')[1] as ToolId) === 'available' ? 'Available' : 'Not installed'}</span></div>{section === 'tools/rag-assessment' ? <RagAssessmentWorkspace orgId={org} projects={projects} targets={targets} onError={setError} /> : <div className="tool-detail-grid"><Panel><p className="eyebrow">TOOL WORKSPACE</p><h3>What you can manage here</h3><ul className="feature-list">{tool.bullets.map(item => <li key={item}><span>✓</span>{item}</li>)}</ul><div className="notice-card"><strong>{moduleStatus(section.split('/')[1] as ToolId) === 'available' ? 'Ready to use' : 'Tool runtime not connected'}</strong><p>{moduleStatus(section.split('/')[1] as ToolId) === 'available' ? 'This tool is registered as available. Its controls will appear here as they are connected.' : 'This module is in the platform registry, but its runtime has not been installed. No scans or policy enforcement are being run yet.'}</p></div></Panel><Panel><p className="eyebrow">ORGANIZATION</p><h3>{organization?.name ?? 'Current workspace'}</h3><p className="section-detail">{projects.length} projects · {targets.length} registered targets</p><div className="quick-links"><Link href="/dashboard/projects" className="text-link">Manage projects <span aria-hidden="true">→</span></Link>{section.endsWith("rag-assessment") && <Link href="/dashboard/targets" className="text-link">Manage targets <span aria-hidden="true">→</span></Link>}</div></Panel></div>}</div>}

      {section === 'analytics' && org && <div className="page-stack"><div className="metric-grid"><Metric label="Projects" value={tenantReady ? projects.length : '—'} detail="Across the active organization" icon="▦" /><Metric label="Registered targets" value={tenantReady ? targets.length : '—'} detail="Target metadata only" icon="◎" /><Metric label="Recorded activity" value={tenantReady ? events.length : '—'} detail="Events in the audit feed" icon="↗" /><Metric label="Installed tools" value={modules.filter(module => module.status === 'available').length} detail="Registry status: available" icon="◇" /></div><Panel><div className="panel-heading"><div><p className="eyebrow">AUDIT FEED</p><h2>Workspace activity</h2></div><span className="subtle-tag">Live workspace records</span></div>{tenantReady && events.length ? <ul className="activity-list analytics-list">{events.map(event => <li key={event.id}><span className="activity-dot" /><div><strong>{event.action.replaceAll('.', ' ')}</strong><time>{new Date(event.created_at).toLocaleString()}</time></div></li>)}</ul> : <EmptyState title="No activity to chart yet" detail="Analytics will grow as the workspace records projects, targets, and security events." />}</Panel><p className="data-note">Analytics use records currently available from the platform API. Assessment findings and policy metrics will appear when those tool runtimes are connected.</p></div>}

      {section === 'projects' && org && <div className="page-stack"><SectionHeading eyebrow="ORGANIZATION SETUP" title="Projects" detail="Group your AI systems and security targets by project." /><Panel><div className="panel-heading"><div><p className="eyebrow">PROJECTS</p><h2>Registered projects</h2></div><span className="subtle-tag">{projects.length} total</span></div>{tenantReady && projects.length ? <ul className="simple-list">{projects.map(item => <li key={item.id}><strong>{item.name}</strong><span>Project</span></li>)}</ul> : <EmptyState title="No projects yet" detail="Create a project to organize targets in this organization." />}{owner && <form className="inline-form" onSubmit={event => submit(event, `${prefix}/projects`)}><label>New project<input name="name" required minLength={2} maxLength={120} placeholder="Project name" /></label><Button disabled={busy}>Add project</Button></form>}</Panel></div>}

      {section === 'targets' && org && <div className="page-stack"><SectionHeading eyebrow="AI INVENTORY" title="Targets" detail="Register target metadata for your team. The platform does not fetch or scan target URLs." /><Panel><div className="panel-heading"><div><p className="eyebrow">REGISTERED TARGETS</p><h2>Target inventory</h2></div><span className="subtle-tag">{targets.length} total</span></div>{tenantReady && targets.length ? <ul className="simple-list">{targets.map(item => <li key={item.id}><div><strong>{item.name}</strong><p>{item.description || 'No description provided'}</p></div><span>Metadata only</span></li>)}</ul> : <EmptyState title="No targets registered" detail="Add a target after creating a project." />}{owner && (projects.length ? <form className="target-form" onSubmit={event => submit(event, `${prefix}/targets`)}><label>Project<select name="projectId" required>{projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Target name<input name="name" required minLength={2} maxLength={120} placeholder="Internal assistant" /></label><label>Description<textarea name="description" maxLength={1000} placeholder="What does this AI system do?" /></label><Button disabled={busy}>Register target</Button></form> : <p className="form-hint">Create a project before registering a target. <Link href="/dashboard/projects" className="text-link">Go to projects →</Link></p>)}</Panel></div>}

      {section === 'settings' && org && <div className="page-stack"><SectionHeading eyebrow="PREFERENCES" title="Settings" detail="Your account and organization context for this workspace." /><div className="settings-grid"><Panel><p className="eyebrow">YOUR ACCOUNT</p><h2>Profile</h2><p className="settings-email">{email}</p><form onSubmit={event => submit(event, 'v1/me', 'PATCH')}><label>Display name<input name="name" required defaultValue={name} minLength={2} maxLength={120} /></label><Button disabled={busy}>Save profile</Button></form></Panel><Panel><p className="eyebrow">ACTIVE ORGANIZATION</p><h2>{organization?.name}</h2><p className="section-detail">Your role <strong>{organization?.role ?? 'member'}</strong></p><div className="settings-divider" /><p className="eyebrow">WORKSPACE DATA</p><p className="settings-counts">{projects.length} projects <span>·</span> {targets.length} targets <span>·</span> {events.length} audit events</p><p className="form-hint">Organization and member management will appear here when those settings are available.</p></Panel></div></div>}
    </main>
  </div>;
}

function ToolCard({ id, status, compact = false }: { id: ToolId; status: string; compact?: boolean }) {
  const tool = toolDetails[id];
  return <Link href={`/dashboard/tools/${id}`} className={`tool-card ${compact ? 'compact' : ''}`}><div className="tool-card-top"><span className="tool-card-icon">{tool.icon}</span><span className={`status-pill ${status === 'available' ? 'is-ready' : ''}`}>{status === 'available' ? 'Available' : 'In development'}</span></div><p className="eyebrow">{tool.eyebrow}</p><h3>{tool.title}</h3><p>{tool.description}</p><span className="tool-card-link">Open tool <span aria-hidden="true">→</span></span></Link>;
}

function EmptyState({ title, detail }: { title: string; detail: string }) {
  return <div className="empty-state"><span className="empty-mark" aria-hidden="true">◇</span><strong>{title}</strong><p>{detail}</p></div>;
}
