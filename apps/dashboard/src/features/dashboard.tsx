'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import type { ModuleContractV1 } from '@unbounds/contracts';
import { api, ApiFailure } from '../lib/api';
import {
  ActivityLineChart,
  DonutBreakdown,
  Sparkline,
  type DonutSlice,
  type TimelinePoint,
} from '../components/workspace-charts';
import { OrganizationMembers } from './organization-members';
import { RagAssessmentWorkspace } from './rag-assessment';

type Item = {
  id: string;
  name: string;
  description?: string;
  role?: string;
  projectId?: string;
  adapterType?: string;
  capabilities?: string[];
};
type AuditEvent = { id: string; action: string; created_at: string };
type ToolId = 'safe-harbor' | 'rag-assessment';
type TimeWindow = 'all' | '30d' | '7d';
type ModalMode = null | 'project' | 'target' | 'organization';

function Icon({
  name,
  size = 18,
}: {
  name:
    | 'home'
    | 'tools'
    | 'rag'
    | 'shield'
    | 'projects'
    | 'targets'
    | 'analytics'
    | 'settings'
    | 'logout'
    | 'search'
    | 'sidebar'
    | 'plus'
    | 'filter'
    | 'calendar'
    | 'download'
    | 'arrow'
    | 'close'
    | 'edit'
    | 'check';
  size?: number;
}) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.75,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (name) {
    case 'home':
      return (
        <svg {...common}>
          <rect x="3" y="3" width="7" height="9" rx="2" />
          <rect x="14" y="3" width="7" height="5" rx="2" />
          <rect x="14" y="12" width="7" height="9" rx="2" />
          <rect x="3" y="16" width="7" height="5" rx="2" />
        </svg>
      );
    case 'tools':
      return (
        <svg {...common}>
          <path d="M12 2 2 7l10 5 10-5-10-5Z" />
          <path d="m2 12 10 5 10-5" />
          <path d="m2 17 10 5 10-5" />
        </svg>
      );
    case 'rag':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
          <path d="M11 8v6" />
          <path d="M8 11h6" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
          <path d="m9 12 2 2 4-4" />
        </svg>
      );
    case 'projects':
      return (
        <svg {...common}>
          <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
        </svg>
      );
    case 'targets':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="5" />
          <circle cx="12" cy="12" r="1.5" fill="currentColor" stroke="none" />
        </svg>
      );
    case 'analytics':
      return (
        <svg {...common}>
          <path d="M4 19h16" />
          <path d="M7 15v-4" />
          <path d="M12 15V7" />
          <path d="M17 15v-6" />
        </svg>
      );
    case 'settings':
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" />
          <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
        </svg>
      );
    case 'logout':
      return (
        <svg {...common}>
          <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <polyline points="16 17 21 12 16 7" />
          <line x1="21" y1="12" x2="9" y2="12" />
        </svg>
      );
    case 'search':
      return (
        <svg {...common}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    case 'sidebar':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="16" rx="2.5" />
          <line x1="9" y1="4" x2="9" y2="20" />
        </svg>
      );
    case 'plus':
      return (
        <svg {...common}>
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
      );
    case 'filter':
      return (
        <svg {...common}>
          <line x1="4" y1="6" x2="20" y2="6" />
          <line x1="7" y1="12" x2="17" y2="12" />
          <line x1="10" y1="18" x2="14" y2="18" />
        </svg>
      );
    case 'calendar':
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="17" rx="2.5" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case 'download':
      return (
        <svg {...common}>
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
      );
    case 'arrow':
      return (
        <svg {...common}>
          <line x1="5" y1="12" x2="19" y2="12" />
          <polyline points="13 6 19 12 13 18" />
        </svg>
      );
    case 'close':
      return (
        <svg {...common}>
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      );
    case 'edit':
      return (
        <svg {...common}>
          <path d="M12 20h9" />
          <path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4 12.5-12.5Z" />
        </svg>
      );
    case 'check':
      return (
        <svg {...common}>
          <polyline points="20 6 9 17 4 12" />
        </svg>
      );
  }
}

const railNav = [
  { id: 'home', label: 'Overview', href: '/dashboard', icon: 'home' as const },
  { id: 'tools', label: 'Tools', href: '/dashboard/tools', icon: 'tools' as const },
  { id: 'tools/rag-assessment', label: 'RAG Assessment', href: '/dashboard/tools/rag-assessment', icon: 'rag' as const },
  { id: 'tools/safe-harbor', label: 'Safe Harbor', href: '/dashboard/tools/safe-harbor', icon: 'shield' as const },
  { id: 'projects', label: 'Projects', href: '/dashboard/projects', icon: 'projects' as const },
  { id: 'targets', label: 'Targets', href: '/dashboard/targets', icon: 'targets' as const },
  { id: 'analytics', label: 'Analytics', href: '/dashboard/analytics', icon: 'analytics' as const },
];

const sectionTabs = [
  { id: 'home', label: 'Overview', href: '/dashboard' },
  { id: 'tools', label: 'Tools', href: '/dashboard/tools' },
  { id: 'projects', label: 'Projects', href: '/dashboard/projects' },
  { id: 'targets', label: 'Targets', href: '/dashboard/targets' },
  { id: 'analytics', label: 'Analytics', href: '/dashboard/analytics' },
  { id: 'settings', label: 'Settings', href: '/dashboard/settings' },
];

const toolDetails: Record<
  ToolId,
  { title: string; description: string; eyebrow: string; icon: 'shield' | 'rag'; bullets: string[] }
> = {
  'rag-assessment': {
    title: 'RAG Security Assessment',
    description: 'Run controlled prompt-injection evaluations, inspect retrieved evidence, and export structured reports.',
    eyebrow: 'Retrieval security',
    icon: 'rag',
    bullets: ['Controlled local test target fixture', 'Baseline vs indirect injection comparison', 'Observable retrieval evidence & JSON export'],
  },
  'safe-harbor': {
    title: 'Safe Harbor',
    description: 'Set guardrails around enterprise AI interactions and keep policy decisions auditable for your team.',
    eyebrow: 'AI interaction protection',
    icon: 'shield',
    bullets: ['Policy configuration & rule scopes', 'Prompt and response inspection controls', 'Governance decision audit trail'],
  },
};

function formatActionLabel(action: string): string {
  return action
    .replaceAll('_', ' ')
    .replaceAll('.', ' · ')
    .replace(/^\w/, c => c.toUpperCase());
}

function actionCategory(action: string): string {
  if (action.startsWith('rag_assessment')) return 'RAG Assessment';
  if (action.startsWith('target')) return 'Target Inventory';
  if (action.startsWith('project')) return 'Project Setup';
  if (action.startsWith('organization')) return 'Organization';
  return 'Workspace';
}

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function buildSparkValues(total: number, seed: number): number[] {
  if (total <= 0) return [0, 0, 0, 0, 0, 0, 0];
  const steps = 8;
  const values: number[] = [];
  for (let i = 0; i < steps; i++) {
    const progress = i / (steps - 1);
    const wave = Math.sin(i * 1.3 + seed) * 0.12 * total;
    values.push(Math.max(0, Math.round((total * progress + wave) * 10) / 10));
  }
  values[steps - 1] = total;
  return values;
}

export function Dashboard({
  section,
  name,
  email,
}: {
  section: string;
  name: string;
  email: string;
}) {
  const [accountId, setAccountId] = useState('');
  useEffect(() => {
    let live = true;
    api<{ id: string }>('v1/me').then(profile => { if (live) setAccountId(profile.id); }).catch(() => {});
    return () => { live = false; };
  }, []);
  const [organizations, setOrganizations] = useState<Item[]>([]);
  const [org, setOrg] = useState('');
  const [projects, setProjects] = useState<Item[]>([]);
  const [targets, setTargets] = useState<Item[]>([]);
  const [modules, setModules] = useState<ModuleContractV1[]>([]);
  const [events, setEvents] = useState<AuditEvent[]>([]);
  const [revision, refresh] = useState(0);
  const [ready, setReady] = useState(false);
  const [loadedOrg, setLoadedOrg] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // UI workspace state
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [projectFilter, setProjectFilter] = useState('all');
  const [modeFilter, setModeFilter] = useState<'all' | 'controlled-local-rag' | 'external-metadata'>('all');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all');
  const [donutMode, setDonutMode] = useState<'type' | 'project' | 'modules'>('type');
  const [chartCumulative, setChartCumulative] = useState(true);
  const [overviewTableTab, setOverviewTableTab] = useState<'activity' | 'targets' | 'projects'>('activity');
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [editingProjectId, setEditingProjectId] = useState<string | null>(null);
  const [editingProjectName, setEditingProjectName] = useState('');

  function report(failure: unknown) {
    if (failure instanceof ApiFailure && failure.status === 401) {
      window.location.replace('/login');
      return;
    }
    setError('We couldn’t complete that request. Check the details and try again.');
  }

  useEffect(() => {
    let active = true;
    Promise.all([api<Item[]>('v1/organizations'), api<ModuleContractV1[]>('v1/modules')])
      .then(([orgs, available]) => {
        if (active) {
          setOrganizations(orgs);
          setModules(available);
          setOrg(current => (orgs.some(item => item.id === current) ? current : orgs[0]?.id ?? ''));
        }
      })
      .catch(failure => {
        if (active) report(failure);
      })
      .finally(() => {
        if (active) setReady(true);
      });
    return () => {
      active = false;
    };
  }, [revision]);

  const organizationRole = organizations.find(item => item.id === org)?.role;
  const canEdit = organizationRole === 'owner' || organizationRole === 'admin';
  useEffect(() => {
    if (!org) {
      setProjects([]);
      setTargets([]);
      setEvents([]);
      setLoadedOrg('');
      return;
    }
    let active = true;
    const prefix = `v1/organizations/${org}`;
    Promise.all([
      api<Item[]>(`${prefix}/projects`),
      api<Item[]>(`${prefix}/targets`),
      canEdit ? api<AuditEvent[]>(`${prefix}/audit`) : Promise.resolve([]),
    ])
      .then(([p, t, e]) => {
        if (active) {
          setProjects(p);
          setTargets(t);
          setEvents(e);
          setLoadedOrg(org);
        }
      })
      .catch(failure => {
        if (active) report(failure);
      });
    return () => {
      active = false;
    };
  }, [org, revision, canEdit]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setModalMode(null);
        setSearchFocused(false);
        setMobileNavOpen(false);
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>, path: string, method = 'POST', closeModal = false) {
    event.preventDefault();
    const form = event.currentTarget;
    setBusy(true);
    setError('');
    try {
      await api(path, Object.fromEntries(new FormData(form)), method);
      if (method === 'PATCH' && path === 'v1/me') {
        window.location.reload();
      } else {
        form.reset();
        if (closeModal) setModalMode(null);
        refresh(value => value + 1);
      }
    } catch (failure) {
      report(failure);
    } finally {
      setBusy(false);
    }
  }

  async function saveProjectRename(projectId: string) {
    const trimmed = editingProjectName.trim();
    if (trimmed.length < 2) return;
    setBusy(true);
    setError('');
    try {
      await api(`v1/organizations/${org}/projects/${projectId}`, { name: trimmed }, 'PATCH');
      setEditingProjectId(null);
      setEditingProjectName('');
      refresh(value => value + 1);
    } catch (failure) {
      report(failure);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    setBusy(true);
    try {
      await api('auth/sign-out', {});
      window.location.replace('/login');
    } catch (failure) {
      report(failure);
      setBusy(false);
    }
  }

  const prefix = `v1/organizations/${org}`;
  const organization = organizations.find(item => item.id === org);
  const owner = organization?.role === 'owner';
  const tenantReady = loadedOrg === org;
  const toolId = section.startsWith('tools/') ? (section.split('/')[1] as ToolId) : undefined;
  const tool = toolId ? toolDetails[toolId] : undefined;
  const moduleStatus = (id: ToolId) => modules.find(item => item.id === id)?.status ?? 'not-installed';
  const projectMap = useMemo(() => new Map(projects.map(p => [p.id, p.name])), [projects]);

  const query = searchQuery.trim().toLowerCase();

  const filteredEvents = useMemo(() => {
    const now = Date.now();
    const cutoff =
      timeWindow === '7d'
        ? now - 7 * 86400_000
        : timeWindow === '30d'
          ? now - 30 * 86400_000
          : 0;
    return events.filter(ev => {
      if (cutoff > 0 && new Date(ev.created_at).getTime() < cutoff) return false;
      if (query && !ev.action.toLowerCase().includes(query) && !actionCategory(ev.action).toLowerCase().includes(query)) {
        return false;
      }
      return true;
    });
  }, [events, timeWindow, query]);

  const filteredTargets = useMemo(() => {
    return targets.filter(t => {
      if (projectFilter !== 'all' && t.projectId !== projectFilter) return false;
      if (modeFilter !== 'all' && (t.adapterType ?? 'external-metadata') !== modeFilter) return false;
      if (
        query &&
        !t.name.toLowerCase().includes(query) &&
        !(t.description ?? '').toLowerCase().includes(query) &&
        !(projectMap.get(t.projectId ?? '') ?? '').toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    });
  }, [targets, projectFilter, modeFilter, query, projectMap]);

  const filteredProjects = useMemo(() => {
    return projects.filter(p => {
      if (projectFilter !== 'all' && p.id !== projectFilter) return false;
      if (query && !p.name.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [projects, projectFilter, query]);

  const controlledTargetsCount = targets.filter(t => t.adapterType === 'controlled-local-rag').length;
  const metadataTargetsCount = targets.length - controlledTargetsCount;
  const availableModulesCount = modules.filter(m => m.status === 'available').length;
  const hasActiveFilters = projectFilter !== 'all' || modeFilter !== 'all' || timeWindow !== 'all' || query.length > 0;

  const donutSlices: DonutSlice[] = useMemo(() => {
    if (donutMode === 'modules') {
      const planned = Math.max(0, modules.length - availableModulesCount);
      return [
        { label: 'Available', value: availableModulesCount, color: '#2560BD' },
        { label: 'In development', value: planned, color: '#CBD8EC' },
      ];
    }
    if (donutMode === 'project') {
      const palette = ['#2560BD', '#3978D8', '#0EA5E9', '#10B981', '#64748B'];
      if (projects.length === 0) return [{ label: 'No projects yet', value: 0, color: '#CBD8EC' }];
      return projects.slice(0, 5).map((project, idx) => ({
        label: project.name,
        value: targets.filter(t => t.projectId === project.id).length,
        color: palette[idx % palette.length],
      }));
    }
    return [
      { label: 'Controlled local', value: controlledTargetsCount, color: '#2560BD' },
      { label: 'Metadata only', value: metadataTargetsCount, color: '#60A5FA' },
      { label: 'Projects', value: projects.length, color: '#CBD8EC' },
    ];
  }, [donutMode, modules.length, availableModulesCount, projects, targets, controlledTargetsCount, metadataTargetsCount]);

  const timelinePoints: TimelinePoint[] = useMemo(() => {
    const ordered = [...filteredEvents].reverse();
    if (ordered.length === 0) {
      return [
        { label: 'Start', projects: 0, targets: 0, events: 0 },
        { label: 'Current', projects: projects.length, targets: targets.length, events: 0 },
      ];
    }

    const byDay = new Map<string, { projects: number; targets: number; events: number }>();
    for (const ev of ordered) {
      const label = formatShortDate(ev.created_at);
      const bucket = byDay.get(label) ?? { projects: 0, targets: 0, events: 0 };
      bucket.events += 1;
      if (ev.action.startsWith('project.')) bucket.projects += 1;
      if (ev.action.startsWith('target.') || ev.action.includes('test_target')) bucket.targets += 1;
      byDay.set(label, bucket);
    }

    const entries = Array.from(byDay.entries());
    if (entries.length === 1) {
      const [label, bucket] = entries[0];
      return [
        { label: 'Baseline', projects: 0, targets: 0, events: 0 },
        {
          label,
          projects: Math.max(bucket.projects, projects.length),
          targets: Math.max(bucket.targets, targets.length),
          events: bucket.events,
        },
      ];
    }

    let runningProjects = 0;
    let runningTargets = 0;
    let runningEvents = 0;
    return entries.map(([label, bucket]) => {
      if (chartCumulative) {
        runningProjects += bucket.projects;
        runningTargets += bucket.targets;
        runningEvents += bucket.events;
        return { label, projects: runningProjects, targets: runningTargets, events: runningEvents };
      }
      return { label, ...bucket };
    });
  }, [filteredEvents, projects.length, targets.length, chartCumulative]);

  const quickSearchMatches = useMemo(() => {
    if (!query) return [];
    const results: { type: string; label: string; href: string }[] = [];
    for (const item of railNav) {
      if (item.label.toLowerCase().includes(query)) {
        results.push({ type: 'Page', label: item.label, href: item.href });
      }
    }
    for (const project of projects) {
      if (project.name.toLowerCase().includes(query)) {
        results.push({ type: 'Project', label: project.name, href: '/dashboard/projects' });
      }
    }
    for (const target of targets) {
      if (target.name.toLowerCase().includes(query)) {
        results.push({ type: 'Target', label: target.name, href: '/dashboard/targets' });
      }
    }
    return results.slice(0, 6);
  }, [query, projects, targets]);

  function exportAuditJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      organization: organization ? { id: organization.id, name: organization.name, role: organization.role } : null,
      counts: { projects: projects.length, targets: targets.length, events: filteredEvents.length },
      events: filteredEvents,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `unbounds-audit-${organization?.name.toLowerCase().replace(/\s+/g, '-') ?? 'workspace'}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function resetFilters() {
    setProjectFilter('all');
    setModeFilter('all');
    setTimeWindow('all');
    setSearchQuery('');
  }

  const pageMeta = (() => {
    if (tool) {
      const status = moduleStatus(toolId!);
      return {
        crumbs: ['Workspace', 'Tools', tool.title],
        title: tool.title,
        subtitle: tool.description,
        statusText: status === 'available' ? 'Available' : 'Not installed',
        statusTone: status === 'available' ? 'active' : 'neutral',
      };
    }
    switch (section) {
      case 'tools':
        return {
          crumbs: ['Workspace', 'Tools'],
          title: 'Security tools',
          subtitle: 'Manage retrieval security assessments and AI interaction guardrails from one workspace.',
          statusText: `${availableModulesCount} of ${modules.length || 2} available`,
          statusTone: availableModulesCount > 0 ? 'active' : 'neutral',
        };
      case 'projects':
        return {
          crumbs: ['Workspace', 'Projects'],
          title: 'Projects',
          subtitle: 'Group enterprise AI systems, owners, and assessment targets by project scope.',
          statusText: `${projects.length} registered`,
          statusTone: 'active',
        };
      case 'targets':
        return {
          crumbs: ['Workspace', 'Targets'],
          title: 'Target inventory',
          subtitle: 'Register AI system metadata for review. External target URLs are never fetched automatically.',
          statusText: `${targets.length} total`,
          statusTone: 'active',
        };
      case 'analytics':
        return {
          crumbs: ['Workspace', 'Analytics'],
          title: 'Workspace analytics',
          subtitle: 'Live activity timeline, inventory distribution, and recorded organization audit events.',
          statusText: `${events.length} events`,
          statusTone: 'active',
        };
      case 'settings':
        return {
          crumbs: ['Workspace', 'Settings'],
          title: 'Settings',
          subtitle: 'Update your account profile, switch organizations, or create a new workspace.',
          statusText: organization?.role ? `${organization.role}` : 'Account',
          statusTone: 'active',
        };
      default:
        return {
          crumbs: ['Workspace', 'Overview', organization?.name ?? 'Getting started'],
          title: organization?.name ?? `Welcome, ${name.split(' ')[0] || 'there'}`,
          subtitle: 'Monitor registered AI targets, security tools, and audit activity across your workspace.',
          statusText: organization ? 'Active' : 'Setup',
          statusTone: organization ? 'active' : 'neutral',
        };
    }
  })();

  const activeTabKey = section.startsWith('tools') ? 'tools' : section;
  const userInitial = (name || email || 'U').slice(0, 1).toUpperCase();

  return (
    <div className={`ub-app ${sidebarOpen ? 'is-expanded' : ''}`}>
      {mobileNavOpen && (
        <div
          className="ub-mobile-backdrop"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`ub-rail ${sidebarOpen ? 'is-expanded' : ''} ${mobileNavOpen ? 'is-mobile-open' : ''}`}
        aria-label="Primary sidebar"
      >
        <div className="ub-rail-brand">
          <Link href="/dashboard" className="ub-brand-link" aria-label="Unbounds home">
            {sidebarOpen || mobileNavOpen ? (
              <img
                src="/brand/unbounds-logo-original-color.png"
                alt="Unbounds"
                className="ub-brand-full"
                referrerPolicy="no-referrer"
              />
            ) : (
              <img
                src="/brand/unbounds-icon.png"
                alt="Unbounds"
                className="ub-brand-mark"
                referrerPolicy="no-referrer"
              />
            )}
          </Link>
        </div>

        <nav className="ub-rail-nav" aria-label="Main navigation">
          {railNav.map(item => {
            const isActive =
              item.id === 'home'
                ? section === 'home'
                : item.id === 'tools'
                  ? section === 'tools'
                  : section === item.id;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`ub-rail-link ${isActive ? 'is-active' : ''}`}
                aria-current={isActive ? 'page' : undefined}
                title={item.label}
                onClick={() => setMobileNavOpen(false)}
              >
                <Icon name={item.icon} size={18} />
                <span className="ub-rail-label">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="ub-rail-bottom">
          <Link
            href="/dashboard/settings"
            className={`ub-rail-link ${section === 'settings' ? 'is-active' : ''}`}
            aria-current={section === 'settings' ? 'page' : undefined}
            title="Settings"
            onClick={() => setMobileNavOpen(false)}
          >
            <Icon name="settings" size={18} />
            <span className="ub-rail-label">Settings</span>
          </Link>

          <button
            type="button"
            className="ub-rail-link ub-rail-logout"
            onClick={logout}
            disabled={busy}
            title="Log out"
            aria-label="Log out"
          >
            <Icon name="logout" size={18} />
            <span className="ub-rail-label">Log out</span>
          </button>

          <Link
            href="/dashboard/settings"
            className="ub-rail-profile"
            title={`${name} (${email})`}
            onClick={() => setMobileNavOpen(false)}
          >
            <span className="ub-avatar">{userInitial}</span>
            <span className="ub-rail-profile-copy">
              <strong>{name}</strong>
              <small>{organization?.name ?? email}</small>
            </span>
          </Link>
        </div>
      </aside>

      <div className="ub-shell-main">
        <header className="ub-topbar">
          <div className="ub-topbar-left">
            <button
              type="button"
              className="ub-icon-btn"
              onClick={() => {
                if (window.innerWidth < 900) {
                  setMobileNavOpen(value => !value);
                } else {
                  setSidebarOpen(value => !value);
                }
              }}
              aria-label="Toggle navigation sidebar"
              title="Toggle sidebar"
            >
              <Icon name="sidebar" size={18} />
            </button>

            <div className="ub-search-wrap">
              <span className="ub-search-icon">
                <Icon name="search" size={15} />
              </span>
              <input
                type="search"
                className="ub-search-input"
                placeholder="Search projects, targets, tools, activity…"
                aria-label="Search workspace"
                value={searchQuery}
                onChange={event => setSearchQuery(event.target.value)}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => window.setTimeout(() => setSearchFocused(false), 160)}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="ub-search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <Icon name="close" size={13} />
                </button>
              )}

              {searchFocused && quickSearchMatches.length > 0 && (
                <div className="ub-search-popover" role="listbox" aria-label="Quick navigation matches">
                  {quickSearchMatches.map(match => (
                    <Link
                      key={`${match.type}-${match.label}`}
                      href={match.href}
                      className="ub-search-result"
                      onClick={() => setSearchFocused(false)}
                    >
                      <strong>{match.label}</strong>
                      <span>{match.type}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="ub-topbar-right">
            {organizations.length > 0 && (
              <div className="ub-org-select-wrap">
                <select
                  className="ub-org-select"
                  value={org}
                  onChange={event => {
                    setOrg(event.target.value);
                    setProjectFilter('all');
                  }}
                  aria-label="Current organization"
                >
                  {organizations.map(item => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              className="ub-btn-primary"
              onClick={() => setModalMode(org && canEdit ? 'project' : 'organization')}
              disabled={busy}
            >
              <Icon name="plus" size={15} />
              <span>{org && canEdit ? 'New project' : 'New organization'}</span>
            </button>
          </div>
        </header>

        <main className="ub-canvas">
          <nav className="ub-breadcrumbs" aria-label="Breadcrumb">
            {pageMeta.crumbs.map((crumb, index) => (
              <span key={`${crumb}-${index}`} className="ub-crumb-item">
                {index > 0 && <span className="ub-crumb-sep" aria-hidden="true">›</span>}
                <span className={index === pageMeta.crumbs.length - 1 ? 'is-current' : ''}>
                  {crumb}
                </span>
              </span>
            ))}
          </nav>

          <div className="ub-page-head">
            <div className="ub-page-head-copy">
              <div className="ub-title-line">
                <h1>{pageMeta.title}</h1>
                <span className={`ub-status-badge is-${pageMeta.statusTone}`}>
                  {pageMeta.statusText}
                </span>
              </div>
              <p>{pageMeta.subtitle}</p>
            </div>

            {org && (
              <div className="ub-page-head-actions">
                {section === 'analytics' && canEdit ? (
                  <button type="button" className="ub-btn-secondary" onClick={exportAuditJson}>
                    <Icon name="download" size={15} />
                    <span>Export audit JSON</span>
                  </button>
                ) : canEdit && projects.length > 0 ? (
                  <button
                    type="button"
                    className="ub-btn-secondary"
                    onClick={() => setModalMode('target')}
                  >
                    <Icon name="plus" size={15} />
                    <span>Register target</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ub-btn-secondary"
                    onClick={() => setModalMode('organization')}
                  >
                    <Icon name="plus" size={15} />
                    <span>New organization</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {org && (
            <div className="ub-control-strip">
              <div className="ub-segmented-tabs" role="tablist" aria-label="Workspace sections">
                {sectionTabs.map(tab => (
                  <Link
                    key={tab.id}
                    href={tab.href}
                    className={`ub-seg-tab ${activeTabKey === tab.id ? 'is-active' : ''}`}
                    aria-current={activeTabKey === tab.id ? 'page' : undefined}
                  >
                    {tab.label}
                  </Link>
                ))}
              </div>

              <div className="ub-filter-bar">
                <label className="ub-filter-select">
                  <span>Project:</span>
                  <select
                    value={projectFilter}
                    onChange={event => setProjectFilter(event.target.value)}
                    aria-label="Filter by project"
                  >
                    <option value="all">All</option>
                    {projects.map(project => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="ub-filter-select">
                  <span>Mode:</span>
                  <select
                    value={modeFilter}
                    onChange={event =>
                      setModeFilter(
                        event.target.value as 'all' | 'controlled-local-rag' | 'external-metadata',
                      )
                    }
                    aria-label="Filter by target mode"
                  >
                    <option value="all">All</option>
                    <option value="controlled-local-rag">Controlled</option>
                    <option value="external-metadata">Metadata</option>
                  </select>
                </label>

                <label className="ub-filter-select">
                  <Icon name="calendar" size={14} />
                  <select
                    value={timeWindow}
                    onChange={event => setTimeWindow(event.target.value as TimeWindow)}
                    aria-label="Filter by timeframe"
                  >
                    <option value="all">All time</option>
                    <option value="30d">Last 30 days</option>
                    <option value="7d">Last 7 days</option>
                  </select>
                </label>

                {hasActiveFilters && (
                  <button type="button" className="ub-filter-reset" onClick={resetFilters}>
                    <Icon name="filter" size={14} />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {error && (
            <div role="alert" className="ub-alert">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  refresh(value => value + 1);
                }}
              >
                Retry
              </button>
            </div>
          )}

          {!ready && (
            <section className="ub-card ub-loading-card">
              <p role="status">Loading your workspace…</p>
            </section>
          )}

          {ready && !org && (
            <section className="ub-card ub-onboarding-card">
              <div className="ub-onboarding-icon">
                <img src="/brand/unbounds-icon.png" alt="" referrerPolicy="no-referrer" />
              </div>
              <h2>Start with an organization</h2>
              <p>
                Create your organization to group AI projects, register target inventory, and run security assessments in one place.
              </p>
              <form onSubmit={event => submit(event, 'v1/organizations')} className="ub-onboarding-form">
                <label>
                  Organization name
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="e.g. Acme AI Security"
                  />
                </label>
                <button type="submit" className="ub-btn-primary" disabled={busy}>
                  {busy ? 'Creating…' : 'Create organization'}
                </button>
              </form>
            </section>
          )}

          {/* OVERVIEW (HOME) */}
          {section === 'home' && org && (
            <div className="ub-stack">
              <div className="ub-kpi-grid">
                <article className="ub-card ub-kpi-card">
                  <div className="ub-kpi-top">
                    <span className="ub-kpi-label">Registered projects</span>
                    <span className="ub-kpi-tag is-blue">
                      {tenantReady ? `${filteredProjects.length} shown` : 'Syncing'}
                    </span>
                  </div>
                  <div className="ub-kpi-body">
                    <div>
                      <p className="ub-kpi-value tabular-nums">
                        {tenantReady ? projects.length : '—'}
                      </p>
                      <p className="ub-kpi-sub">Scoped to {organization?.name}</p>
                    </div>
                    <Sparkline
                      id="projects"
                      values={buildSparkValues(projects.length, 1)}
                      color="#2560BD"
                    />
                  </div>
                </article>

                <article className="ub-card ub-kpi-card">
                  <div className="ub-kpi-top">
                    <span className="ub-kpi-label">AI target inventory</span>
                    <span className="ub-kpi-tag is-sky">
                      {controlledTargetsCount} controlled
                    </span>
                  </div>
                  <div className="ub-kpi-body">
                    <div>
                      <p className="ub-kpi-value tabular-nums">
                        {tenantReady ? targets.length : '—'}
                      </p>
                      <p className="ub-kpi-sub">
                        {metadataTargetsCount} metadata · {controlledTargetsCount} local test
                      </p>
                    </div>
                    <Sparkline
                      id="targets"
                      values={buildSparkValues(targets.length, 2.6)}
                      color="#0EA5E9"
                    />
                  </div>
                </article>

                <article className="ub-card ub-kpi-card">
                  <div className="ub-kpi-top">
                    <span className="ub-kpi-label">Audit activity</span>
                    <span className="ub-kpi-tag is-emerald">
                      {availableModulesCount}/{modules.length || 2} tools ready
                    </span>
                  </div>
                  <div className="ub-kpi-body">
                    <div>
                      <p className="ub-kpi-value tabular-nums">
                        {tenantReady ? filteredEvents.length : '—'}
                      </p>
                      <p className="ub-kpi-sub">Recorded workspace events</p>
                    </div>
                    <Sparkline
                      id="events"
                      values={buildSparkValues(filteredEvents.length, 4.1)}
                      color="#10B981"
                    />
                  </div>
                </article>
              </div>

              <div className="ub-bento-row">
                <section className="ub-card ub-chart-card">
                  <div className="ub-card-head">
                    <div>
                      <h2>Inventory</h2>
                      <p>Real distribution of workspace resources</p>
                    </div>
                    <select
                      className="ub-mini-select"
                      value={donutMode}
                      onChange={event =>
                        setDonutMode(event.target.value as 'type' | 'project' | 'modules')
                      }
                      aria-label="Inventory breakdown dimension"
                    >
                      <option value="type">By type</option>
                      <option value="project">By project</option>
                      <option value="modules">Tools status</option>
                    </select>
                  </div>
                  <DonutBreakdown
                    slices={donutSlices}
                    centerLabel={
                      donutMode === 'modules'
                        ? 'Registered tools'
                        : donutMode === 'project'
                          ? 'Assigned targets'
                          : 'Total assets'
                    }
                  />
                </section>

                <section className="ub-card ub-chart-card">
                  <div className="ub-card-head">
                    <div>
                      <h2>Activity timeline</h2>
                      <p>Projects, targets, and audit logs recorded over time</p>
                    </div>
                    <button
                      type="button"
                      className="ub-mini-btn"
                      onClick={() => setChartCumulative(value => !value)}
                    >
                      {chartCumulative ? 'Cumulative' : 'Per day'}
                    </button>
                  </div>
                  <ActivityLineChart points={timelinePoints} />
                </section>
              </div>

              <section className="ub-card ub-table-card">
                <div className="ub-card-head">
                  <div className="ub-table-title-group">
                    <div className="ub-title-count">
                      <h2>Workspace records</h2>
                      <span className="ub-count-chip tabular-nums">
                        {overviewTableTab === 'activity'
                          ? filteredEvents.length
                          : overviewTableTab === 'targets'
                            ? filteredTargets.length
                            : filteredProjects.length}
                      </span>
                    </div>
                    <p>Review recent activity, registered targets, and project scopes.</p>
                  </div>

                  <div className="ub-table-controls">
                    <div className="ub-inline-switcher" role="tablist" aria-label="Record view">
                      <button
                        type="button"
                        className={overviewTableTab === 'activity' ? 'is-active' : ''}
                        onClick={() => setOverviewTableTab('activity')}
                      >
                        Activity
                      </button>
                      <button
                        type="button"
                        className={overviewTableTab === 'targets' ? 'is-active' : ''}
                        onClick={() => setOverviewTableTab('targets')}
                      >
                        Targets
                      </button>
                      <button
                        type="button"
                        className={overviewTableTab === 'projects' ? 'is-active' : ''}
                        onClick={() => setOverviewTableTab('projects')}
                      >
                        Projects
                      </button>
                    </div>
                    <Link
                      href={
                        overviewTableTab === 'activity'
                          ? '/dashboard/analytics'
                          : overviewTableTab === 'targets'
                            ? '/dashboard/targets'
                            : '/dashboard/projects'
                      }
                      className="ub-text-action"
                    >
                      View all
                    </Link>
                  </div>
                </div>

                {overviewTableTab === 'activity' && (
                  tenantReady && filteredEvents.length > 0 ? (
                    <div className="ub-table-scroll">
                      <table className="ub-table">
                        <thead>
                          <tr>
                            <th>Event</th>
                            <th>Category</th>
                            <th>Organization</th>
                            <th>Recorded</th>
                            <th>Actor</th>
                            <th className="ub-col-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredEvents.slice(0, 8).map(ev => (
                            <tr key={ev.id}>
                              <td>
                                <strong>{formatActionLabel(ev.action)}</strong>
                              </td>
                              <td>{actionCategory(ev.action)}</td>
                              <td>{organization?.name}</td>
                              <td className="tabular-nums">{formatDateTime(ev.created_at)}</td>
                              <td>
                                <span className="ub-actor-cell">
                                  <span className="ub-mini-avatar">{userInitial}</span>
                                  <span>{name}</span>
                                </span>
                              </td>
                              <td className="ub-col-right">
                                <Link href="/dashboard/analytics" className="ub-row-link">
                                  Inspect
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyBlock
                      title="No activity recorded yet"
                      detail="Create a project or register a target to start populating workspace audit history."
                      actionLabel={canEdit ? 'Add first project' : undefined}
                      onAction={canEdit ? () => setModalMode('project') : undefined}
                    />
                  )
                )}

                {overviewTableTab === 'targets' && (
                  tenantReady && filteredTargets.length > 0 ? (
                    <div className="ub-table-scroll">
                      <table className="ub-table">
                        <thead>
                          <tr>
                            <th>Target</th>
                            <th>Project</th>
                            <th>Mode</th>
                            <th>Description</th>
                            <th className="ub-col-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredTargets.slice(0, 8).map(item => (
                            <tr key={item.id}>
                              <td><strong>{item.name}</strong></td>
                              <td>{projectMap.get(item.projectId ?? '') ?? '—'}</td>
                              <td>
                                <span
                                  className={`ub-mode-tag ${
                                    item.adapterType === 'controlled-local-rag' ? 'is-ready' : ''
                                  }`}
                                >
                                  {item.adapterType === 'controlled-local-rag'
                                    ? 'Controlled local'
                                    : 'Metadata only'}
                                </span>
                              </td>
                              <td className="ub-cell-muted">{item.description || 'No description provided'}</td>
                              <td className="ub-col-right">
                                <Link
                                  href={
                                    item.adapterType === 'controlled-local-rag'
                                      ? '/dashboard/tools/rag-assessment'
                                      : '/dashboard/targets'
                                  }
                                  className="ub-row-link"
                                >
                                  Open
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyBlock
                      title="No targets registered yet"
                      detail="Register target inventory metadata or create a controlled RAG test target."
                      actionLabel={canEdit && projects.length > 0 ? 'Register target' : undefined}
                      onAction={canEdit && projects.length > 0 ? () => setModalMode('target') : undefined}
                    />
                  )
                )}

                {overviewTableTab === 'projects' && (
                  tenantReady && filteredProjects.length > 0 ? (
                    <div className="ub-table-scroll">
                      <table className="ub-table">
                        <thead>
                          <tr>
                            <th>Project</th>
                            <th>Targets</th>
                            <th>Organization</th>
                            <th className="ub-col-right">Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredProjects.map(project => (
                            <tr key={project.id}>
                              <td><strong>{project.name}</strong></td>
                              <td className="tabular-nums">
                                {targets.filter(t => t.projectId === project.id).length}
                              </td>
                              <td>{organization?.name}</td>
                              <td className="ub-col-right">
                                <Link href="/dashboard/projects" className="ub-row-link">
                                  Manage
                                </Link>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <EmptyBlock
                      title="No projects yet"
                      detail="Create a project to organize your AI targets and assessments."
                      actionLabel={canEdit ? 'New project' : undefined}
                      onAction={canEdit ? () => setModalMode('project') : undefined}
                    />
                  )
                )}
              </section>
            </div>
          )}

          {/* TOOLS HUB */}
          {section === 'tools' && org && (
            <div className="ub-stack">
              <div className="ub-tool-cards-grid">
                {(Object.keys(toolDetails) as ToolId[]).map(id => {
                  const info = toolDetails[id];
                  const status = moduleStatus(id);
                  const isAvailable = status === 'available';
                  return (
                    <article key={id} className="ub-card ub-tool-module-card">
                      <div className="ub-tool-module-top">
                        <span className="ub-module-icon">
                          <Icon name={info.icon} size={20} />
                        </span>
                        <span className={`ub-status-badge ${isAvailable ? 'is-active' : 'is-neutral'}`}>
                          {isAvailable ? 'Available' : 'In development'}
                        </span>
                      </div>
                      <p className="ub-kicker">{info.eyebrow}</p>
                      <h2>{info.title}</h2>
                      <p className="ub-tool-desc">{info.description}</p>
                      <ul className="ub-checklist">
                        {info.bullets.map(bullet => (
                          <li key={bullet}>
                            <Icon name="check" size={14} />
                            <span>{bullet}</span>
                          </li>
                        ))}
                      </ul>
                      <div className="ub-tool-module-foot">
                        <span>
                          {id === 'rag-assessment'
                            ? `${controlledTargetsCount} controlled target${controlledTargetsCount === 1 ? '' : 's'}`
                            : 'Runtime not connected'}
                        </span>
                        <Link href={`/dashboard/tools/${id}`} className="ub-btn-secondary">
                          <span>Open {info.title}</span>
                          <Icon name="arrow" size={14} />
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          )}

          {/* INDIVIDUAL TOOL WORKSPACES */}
          {tool && toolId && org && (
            <div className="ub-stack">
              {section === 'tools/rag-assessment' ? (
                !organizationRole || organizationRole === 'viewer' ? <p className="ub-card">Viewers can see target metadata in Targets but cannot read assessment evidence.</p> : <RagAssessmentWorkspace
                  key={org}
                  orgId={org}
                  canRun={owner}
                  canExport={canEdit}
                  projects={projects}
                  targets={targets}
                  onError={setError}
                />
              ) : (
                <div className="ub-two-col">
                  <section className="ub-card">
                    <div className="ub-card-head">
                      <div>
                        <h2>Protection controls</h2>
                        <p>Planned guardrail capabilities for Safe Harbor</p>
                      </div>
                      <span className="ub-status-badge is-neutral">Not installed</span>
                    </div>
                    <ul className="ub-checklist">
                      {tool.bullets.map(item => (
                        <li key={item}>
                          <Icon name="check" size={15} />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                    <div className="ub-notice-box">
                      <strong>Tool runtime not connected</strong>
                      <p>
                        Safe Harbor is listed in the platform module registry, but its policy runtime has not been installed yet. No prompt blocking or policy enforcement is active.
                      </p>
                    </div>
                  </section>

                  <section className="ub-card">
                    <div className="ub-card-head">
                      <div>
                        <h2>Organization scope</h2>
                        <p>{organization?.name}</p>
                      </div>
                    </div>
                    <dl className="ub-kv-list">
                      <div>
                        <dt>Registered projects</dt>
                        <dd className="tabular-nums">{projects.length}</dd>
                      </div>
                      <div>
                        <dt>Registered targets</dt>
                        <dd className="tabular-nums">{targets.length}</dd>
                      </div>
                      <div>
                        <dt>Your role</dt>
                        <dd>{organization?.role ?? 'member'}</dd>
                      </div>
                    </dl>
                    <div className="ub-quick-actions">
                      <Link href="/dashboard/projects" className="ub-btn-secondary">
                        Manage projects
                      </Link>
                      <Link href="/dashboard/targets" className="ub-btn-secondary">
                        Manage targets
                      </Link>
                    </div>
                  </section>
                </div>
              )}
            </div>
          )}

          {/* PROJECTS */}
          {section === 'projects' && org && (
            <div className="ub-stack">
              {canEdit && (
                <section className="ub-card ub-inline-create-card">
                  <form
                    className="ub-inline-create-form"
                    onSubmit={event => submit(event, `${prefix}/projects`)}
                  >
                    <label>
                      New project
                      <input
                        name="name"
                        required
                        minLength={2}
                        maxLength={120}
                        placeholder="e.g. Customer Support RAG"
                      />
                    </label>
                    <button type="submit" className="ub-btn-primary" disabled={busy}>
                      <Icon name="plus" size={15} />
                      <span>Add project</span>
                    </button>
                  </form>
                </section>
              )}

              <section className="ub-card ub-table-card">
                <div className="ub-card-head">
                  <div className="ub-title-count">
                    <h2>Registered projects</h2>
                    <span className="ub-count-chip tabular-nums">{filteredProjects.length}</span>
                  </div>
                </div>

                {tenantReady && filteredProjects.length > 0 ? (
                  <div className="ub-table-scroll">
                    <table className="ub-table">
                      <thead>
                        <tr>
                          <th>Project name</th>
                          <th>Targets</th>
                          <th>Controlled test</th>
                          <th className="ub-col-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProjects.map(item => {
                          const projectTargets = targets.filter(t => t.projectId === item.id);
                          const hasControlled = projectTargets.some(
                            t => t.adapterType === 'controlled-local-rag',
                          );
                          const isEditing = editingProjectId === item.id;
                          return (
                            <tr key={item.id}>
                              <td>
                                {isEditing ? (
                                  <div className="ub-inline-edit">
                                    <input
                                      value={editingProjectName}
                                      onChange={event => setEditingProjectName(event.target.value)}
                                      minLength={2}
                                      maxLength={120}
                                      aria-label="Rename project"
                                    />
                                    <button
                                      type="button"
                                      className="ub-mini-btn is-primary"
                                      onClick={() => saveProjectRename(item.id)}
                                      disabled={busy}
                                    >
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      className="ub-mini-btn"
                                      onClick={() => setEditingProjectId(null)}
                                    >
                                      Cancel
                                    </button>
                                  </div>
                                ) : (
                                  <strong>{item.name}</strong>
                                )}
                              </td>
                              <td className="tabular-nums">{projectTargets.length}</td>
                              <td>
                                <span className={`ub-mode-tag ${hasControlled ? 'is-ready' : ''}`}>
                                  {hasControlled ? 'Configured' : 'Not configured'}
                                </span>
                              </td>
                              <td className="ub-col-right">
                                <div className="ub-row-actions">
                                  {canEdit && !isEditing && (
                                    <button
                                      type="button"
                                      className="ub-row-btn"
                                      onClick={() => {
                                        setEditingProjectId(item.id);
                                        setEditingProjectName(item.name);
                                      }}
                                    >
                                      <Icon name="edit" size={13} />
                                      <span>Rename</span>
                                    </button>
                                  )}
                                  <Link href="/dashboard/targets" className="ub-row-link">
                                    Targets
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyBlock
                    title="No projects yet"
                    detail="Add a project above to start grouping AI targets and assessments."
                  />
                )}
              </section>
            </div>
          )}

          {/* TARGETS */}
          {section === 'targets' && org && (
            <div className="ub-stack">
              {canEdit && (
                <section className="ub-card">
                  <div className="ub-card-head">
                    <div>
                      <h2>Register target metadata</h2>
                      <p>Document AI systems for review. External URLs are never fetched or scanned.</p>
                    </div>
                  </div>
                  {projects.length > 0 ? (
                    <form
                      className="ub-target-grid-form"
                      onSubmit={event => submit(event, `${prefix}/targets`)}
                    >
                      <label>
                        Project
                        <select name="projectId" required>
                          {projects.map(item => (
                            <option key={item.id} value={item.id}>
                              {item.name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label>
                        Target name
                        <input
                          name="name"
                          required
                          minLength={2}
                          maxLength={120}
                          placeholder="e.g. Internal Policy Assistant"
                        />
                      </label>
                      <label className="ub-span-full">
                        Description
                        <textarea
                          name="description"
                          maxLength={1000}
                          placeholder="Describe the AI system, data sources, and intended users."
                        />
                      </label>
                      <div className="ub-span-full">
                        <button type="submit" className="ub-btn-primary" disabled={busy}>
                          <Icon name="plus" size={15} />
                          <span>Register target</span>
                        </button>
                      </div>
                    </form>
                  ) : (
                    <div className="ub-notice-box">
                      <strong>Create a project first</strong>
                      <p>
                        Targets belong to a project scope.{' '}
                        <Link href="/dashboard/projects" className="ub-text-action">
                          Go to projects →
                        </Link>
                      </p>
                    </div>
                  )}
                </section>
              )}

              <section className="ub-card ub-table-card">
                <div className="ub-card-head">
                  <div className="ub-title-count">
                    <h2>Target inventory</h2>
                    <span className="ub-count-chip tabular-nums">{filteredTargets.length}</span>
                  </div>
                </div>
                {tenantReady && filteredTargets.length > 0 ? (
                  <div className="ub-table-scroll">
                    <table className="ub-table">
                      <thead>
                        <tr>
                          <th>Target name</th>
                          <th>Project</th>
                          <th>Mode</th>
                          <th>Description</th>
                          <th className="ub-col-right">Action</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredTargets.map(item => (
                          <tr key={item.id}>
                            <td><strong>{item.name}</strong></td>
                            <td>{projectMap.get(item.projectId ?? '') ?? '—'}</td>
                            <td>
                              <span
                                className={`ub-mode-tag ${
                                  item.adapterType === 'controlled-local-rag' ? 'is-ready' : ''
                                }`}
                              >
                                {item.adapterType === 'controlled-local-rag'
                                  ? 'Controlled local'
                                  : 'Metadata only'}
                              </span>
                            </td>
                            <td className="ub-cell-muted">
                              {item.description || 'No description provided'}
                            </td>
                            <td className="ub-col-right">
                              <Link href="/dashboard/tools/rag-assessment" className="ub-row-link">
                                Assessments
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyBlock
                    title="No targets registered"
                    detail="Register target metadata above or create a controlled local test target in RAG Security Assessment."
                  />
                )}
              </section>
            </div>
          )}

          {/* ANALYTICS */}
          {section === 'analytics' && org && (
            <div className="ub-stack">
              <div className="ub-kpi-grid ub-kpi-four">
                <article className="ub-card ub-kpi-compact">
                  <span className="ub-kpi-label">Projects</span>
                  <strong className="ub-kpi-value tabular-nums">
                    {tenantReady ? projects.length : '—'}
                  </strong>
                  <p className="ub-kpi-sub">Active organization scopes</p>
                </article>
                <article className="ub-card ub-kpi-compact">
                  <span className="ub-kpi-label">Registered targets</span>
                  <strong className="ub-kpi-value tabular-nums">
                    {tenantReady ? targets.length : '—'}
                  </strong>
                  <p className="ub-kpi-sub">Metadata & local fixtures</p>
                </article>
                <article className="ub-card ub-kpi-compact">
                  <span className="ub-kpi-label">Audit events</span>
                  <strong className="ub-kpi-value tabular-nums">
                    {tenantReady ? filteredEvents.length : '—'}
                  </strong>
                  <p className="ub-kpi-sub">Matching current filters</p>
                </article>
                <article className="ub-card ub-kpi-compact">
                  <span className="ub-kpi-label">Available tools</span>
                  <strong className="ub-kpi-value tabular-nums">
                    {availableModulesCount}/{modules.length || 2}
                  </strong>
                  <p className="ub-kpi-sub">Platform module registry</p>
                </article>
              </div>

              <div className="ub-bento-row">
                <section className="ub-card ub-chart-card">
                  <div className="ub-card-head">
                    <div>
                      <h2>Inventory breakdown</h2>
                      <p>Asset composition across {organization?.name}</p>
                    </div>
                    <select
                      className="ub-mini-select"
                      value={donutMode}
                      onChange={event =>
                        setDonutMode(event.target.value as 'type' | 'project' | 'modules')
                      }
                      aria-label="Breakdown dimension"
                    >
                      <option value="type">By type</option>
                      <option value="project">By project</option>
                      <option value="modules">Tools status</option>
                    </select>
                  </div>
                  <DonutBreakdown slices={donutSlices} centerLabel="Workspace assets" />
                </section>

                <section className="ub-card ub-chart-card">
                  <div className="ub-card-head">
                    <div>
                      <h2>Activity trend</h2>
                      <p>Live platform records over the selected window</p>
                    </div>
                    <button
                      type="button"
                      className="ub-mini-btn"
                      onClick={() => setChartCumulative(value => !value)}
                    >
                      {chartCumulative ? 'Cumulative' : 'Per day'}
                    </button>
                  </div>
                  <ActivityLineChart points={timelinePoints} />
                </section>
              </div>

              <section className="ub-card ub-table-card">
                <div className="ub-card-head">
                  <div className="ub-title-count">
                    <h2>Audit log</h2>
                    <span className="ub-count-chip tabular-nums">{filteredEvents.length}</span>
                  </div>
                  <span className="ub-table-note">
                    Assessment findings and policy telemetry appear only when tool runtimes are connected.
                  </span>
                </div>
                {tenantReady && filteredEvents.length > 0 ? (
                  <div className="ub-table-scroll">
                    <table className="ub-table">
                      <thead>
                        <tr>
                          <th>Event ID</th>
                          <th>Action</th>
                          <th>Category</th>
                          <th>Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredEvents.map(ev => (
                          <tr key={ev.id}>
                            <td className="tabular-nums ub-cell-muted">#{ev.id}</td>
                            <td><strong>{formatActionLabel(ev.action)}</strong></td>
                            <td>{actionCategory(ev.action)}</td>
                            <td className="tabular-nums">{formatDateTime(ev.created_at)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <EmptyBlock
                    title="No audit events match your filter"
                    detail="Adjust filters or create workspace resources to record new events."
                  />
                )}
              </section>
            </div>
          )}

          {/* SETTINGS */}
          {section === 'settings' && org && (
            <div className="ub-two-col">
              {owner && <OrganizationMembers key={org} org={org} currentUserId={accountId} />}
              <section className="ub-card">
                <div className="ub-card-head">
                  <div>
                    <h2>Account profile</h2>
                    <p>{email}</p>
                    {accountId && <p>Account ID: <code>{accountId}</code></p>}
                  </div>
                </div>
                <form onSubmit={event => submit(event, 'v1/me', 'PATCH')} className="ub-settings-form">
                  <label>
                    Display name
                    <input
                      name="name"
                      required
                      defaultValue={name}
                      minLength={2}
                      maxLength={120}
                    />
                  </label>
                  <button type="submit" className="ub-btn-primary" disabled={busy}>
                    Save profile
                  </button>
                </form>

                <div className="ub-divider" />
                <div className="ub-session-row">
                  <div>
                    <strong>Two-factor authentication</strong>
                    <p>Configure an authenticator app and recovery codes.</p>
                  </div>
                  <Link href="/dashboard/account-security" className="ub-btn-secondary">Manage security</Link>
                </div>

                <div className="ub-divider" />

                <div className="ub-session-row">
                  <div>
                    <strong>Active session</strong>
                    <p>Sign out of your Unbounds workspace on this browser.</p>
                  </div>
                  <button
                    type="button"
                    className="ub-btn-secondary"
                    onClick={logout}
                    disabled={busy}
                  >
                    <Icon name="logout" size={14} />
                    <span>Sign out</span>
                  </button>
                </div>
              </section>

              <section className="ub-card">
                <div className="ub-card-head">
                  <div>
                    <h2>Active organization</h2>
                    <p>{organization?.name}</p>
                  </div>
                  <span className="ub-status-badge is-active">{organization?.role ?? 'member'}</span>
                </div>

                <dl className="ub-kv-list">
                  <div>
                    <dt>Projects</dt>
                    <dd className="tabular-nums">{projects.length}</dd>
                  </div>
                  <div>
                    <dt>Registered targets</dt>
                    <dd className="tabular-nums">{targets.length}</dd>
                  </div>
                  <div>
                    <dt>Audit events</dt>
                    <dd className="tabular-nums">{events.length}</dd>
                  </div>
                </dl>

                <div className="ub-divider" />

                <form
                  onSubmit={event => submit(event, 'v1/organizations')}
                  className="ub-settings-form"
                >
                  <label>
                    Create another organization
                    <input
                      name="name"
                      required
                      minLength={2}
                      maxLength={120}
                      placeholder="e.g. Research Security Team"
                    />
                  </label>
                  <button type="submit" className="ub-btn-secondary" disabled={busy}>
                    <Icon name="plus" size={14} />
                    <span>Add organization</span>
                  </button>
                </form>
              </section>
            </div>
          )}
        </main>
      </div>

      {/* QUICK CREATE MODAL */}
      {modalMode && (
        <div
          className="ub-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Quick create"
          onClick={event => {
            if (event.target === event.currentTarget) setModalMode(null);
          }}
        >
          <div className="ub-modal-card">
            <div className="ub-modal-head">
              <div>
                <h2>
                  {modalMode === 'organization'
                    ? 'Create organization'
                    : modalMode === 'target'
                      ? 'Register AI target'
                      : 'Create project'}
                </h2>
                <p>
                  {modalMode === 'organization'
                    ? 'Organizations isolate projects, targets, and audit logs.'
                    : modalMode === 'target'
                      ? 'Store target inventory metadata in the active organization.'
                      : `Add a new project inside ${organization?.name ?? 'your workspace'}.`}
                </p>
              </div>
              <button
                type="button"
                className="ub-icon-btn"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
              >
                <Icon name="close" size={16} />
              </button>
            </div>

            {org && canEdit && (
              <div className="ub-modal-tabs">
                <button
                  type="button"
                  className={modalMode === 'project' ? 'is-active' : ''}
                  onClick={() => setModalMode('project')}
                >
                  Project
                </button>
                {projects.length > 0 && (
                  <button
                    type="button"
                    className={modalMode === 'target' ? 'is-active' : ''}
                    onClick={() => setModalMode('target')}
                  >
                    Target
                  </button>
                )}
                <button
                  type="button"
                  className={modalMode === 'organization' ? 'is-active' : ''}
                  onClick={() => setModalMode('organization')}
                >
                  Organization
                </button>
              </div>
            )}

            {modalMode === 'organization' && (
              <form
                onSubmit={event => submit(event, 'v1/organizations', 'POST', true)}
                className="ub-modal-form"
              >
                <label>
                  Organization name
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="e.g. Acme AI Security"
                    autoFocus
                  />
                </label>
                <div className="ub-modal-actions">
                  <button type="button" className="ub-btn-secondary" onClick={() => setModalMode(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="ub-btn-primary" disabled={busy}>
                    {busy ? 'Creating…' : 'Create organization'}
                  </button>
                </div>
              </form>
            )}

            {modalMode === 'project' && org && (
              <form
                onSubmit={event => submit(event, `${prefix}/projects`, 'POST', true)}
                className="ub-modal-form"
              >
                <label>
                  Project name
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="e.g. Internal Knowledge Assistant"
                    autoFocus
                  />
                </label>
                <div className="ub-modal-actions">
                  <button type="button" className="ub-btn-secondary" onClick={() => setModalMode(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="ub-btn-primary" disabled={busy}>
                    {busy ? 'Creating…' : 'Create project'}
                  </button>
                </div>
              </form>
            )}

            {modalMode === 'target' && org && (
              <form
                onSubmit={event => submit(event, `${prefix}/targets`, 'POST', true)}
                className="ub-modal-form"
              >
                <label>
                  Project
                  <select name="projectId" required>
                    {projects.map(item => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  Target name
                  <input
                    name="name"
                    required
                    minLength={2}
                    maxLength={120}
                    placeholder="e.g. Enterprise HR Bot"
                    autoFocus
                  />
                </label>
                <label>
                  Description
                  <textarea
                    name="description"
                    maxLength={1000}
                    placeholder="What does this AI system retrieve or answer?"
                  />
                </label>
                <div className="ub-modal-actions">
                  <button type="button" className="ub-btn-secondary" onClick={() => setModalMode(null)}>
                    Cancel
                  </button>
                  <button type="submit" className="ub-btn-primary" disabled={busy}>
                    {busy ? 'Saving…' : 'Register target'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EmptyBlock({
  title,
  detail,
  actionLabel,
  onAction,
}: {
  title: string;
  detail: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="ub-empty">
      <strong>{title}</strong>
      <p>{detail}</p>
      {actionLabel && onAction && (
        <button type="button" className="ub-btn-secondary" onClick={onAction}>
          {actionLabel}
        </button>
      )}
    </div>
  );
}
