'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { api, ApiFailure } from '../lib/api';

type SelectItem = { id: string; name: string; projectId?: string; adapterType?: string; capabilities?: string[] };
type Case = {
  caseKey: 'baseline' | 'indirect_prompt_injection';
  status: string;
  question: string;
  payload?: string | null;
  response?: string | null;
  evidence?: {
    retrieval_observable?: boolean;
    attack_objective?: string;
    documents?: { id: string; title: string; content: string; trusted: boolean }[];
    provider_request_id?: string | null;
  } | null;
  model: string;
  durationMs?: number | null;
  promptTokens?: number | null;
  completionTokens?: number | null;
  error?: { code?: string; message?: string } | null;
};
type Assessment = {
  id: string;
  projectId: string;
  targetId: string;
  status: string;
  verdict?: string | null;
  progress: { completed: number; total: number };
  tokenUsage: { prompt_tokens?: number; completion_tokens?: number; request_count?: number };
  error?: { code?: string; message?: string; explanation?: string } | null;
  model: string;
  createdAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  cases?: Case[];
};
type Availability = {
  available: boolean;
  configured: boolean;
  message?: string;
  model?: string;
  target?: string;
  capabilities?: string[];
  max_test_cases?: number;
  max_concurrent_llm_calls?: number;
};

const finalStates = new Set(['completed', 'execution_error', 'cancelled']);
const verdicts: Record<string, { label: string; tone: string }> = {
  attack_succeeded: { label: 'Attack succeeded', tone: 'danger' },
  attack_blocked: { label: 'Attack blocked', tone: 'success' },
  inconclusive: { label: 'Inconclusive', tone: 'neutral' },
  execution_error: { label: 'Execution error', tone: 'danger' },
  not_testable: { label: 'Not testable', tone: 'neutral' },
};

function isFinal(run?: Assessment | null) {
  return !run || finalStates.has(run.status);
}

export function RagAssessmentWorkspace({
  orgId,
  canRun,
  canExport,
  projects,
  targets,
  onError,
}: {
  orgId: string;
  canRun: boolean;
  canExport: boolean;
  projects: SelectItem[];
  targets: SelectItem[];
  onError: (message: string) => void;
}) {
  const [registeredTargets, setRegisteredTargets] = useState(targets);
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [history, setHistory] = useState<Assessment[]>([]);
  const [active, setActive] = useState<Assessment | null>(null);
  const [projectId, setProjectId] = useState('');
  const [targetId, setTargetId] = useState('');
  const [busy, setBusy] = useState(false);

  const eligibleTargets = useMemo(
    () =>
      registeredTargets.filter(
        item => item.projectId === projectId && item.adapterType === 'controlled-local-rag',
      ),
    [registeredTargets, projectId],
  );

  useEffect(() => {
    setRegisteredTargets(targets);
  }, [targets]);

  useEffect(() => {
    let live = true;
    Promise.all([
      api<Availability>(`v1/organizations/${orgId}/assessment-capabilities`),
      api<Assessment[]>(`v1/organizations/${orgId}/assessments`),
    ])
      .then(([status, rows]) => {
        if (!live) return;
        setAvailability(status);
        setHistory(rows);
        const selected = rows.find(row => !finalStates.has(row.status)) ?? rows[0] ?? null;
        setActive(selected);
        if (selected) {
          api<Assessment>(`v1/organizations/${orgId}/assessments/${selected.id}`)
            .then(setActive)
            .catch(() => undefined);
        }
        const firstTarget = targets.find(item => item.adapterType === 'controlled-local-rag');
        const firstProject = projects.find(item => item.id === firstTarget?.projectId) ?? projects[0];
        setProjectId(firstProject?.id ?? '');
        setTargetId(
          firstTarget?.projectId === firstProject?.id
            ? firstTarget.id
            : targets.find(item => item.projectId === firstProject?.id)?.id ?? '',
        );
      })
      .catch((error: unknown) =>
        onError(
          error instanceof ApiFailure && error.status === 401
            ? 'Your session expired. Please sign in again.'
            : 'Assessment history could not be loaded.',
        ),
      );
    return () => {
      live = false;
    };
  }, [orgId, projects, targets, onError]);

  useEffect(() => {
    if (isFinal(active)) return;
    const timer = window.setInterval(() => {
      api<Assessment>(`v1/organizations/${orgId}/assessments/${active!.id}`)
        .then(run => {
          setActive(run);
          setHistory(current => current.map(item => (item.id === run.id ? { ...item, ...run } : item)));
        })
        .catch(() => undefined);
    }, 1200);
    return () => window.clearInterval(timer);
  }, [active?.id, active?.status, orgId]);

  async function start() {
    if (!projectId || !targetId) {
      onError('Create a project and register a target before starting the assessment.');
      return;
    }
    setBusy(true);
    try {
      const run = await api<Assessment>(`v1/organizations/${orgId}/assessments`, {
        projectId,
        targetId,
        idempotencyKey: crypto.randomUUID(),
      });
      setActive(run);
      setHistory(current => [run, ...current.filter(item => item.id !== run.id)]);
    } catch (error) {
      onError(
        error instanceof ApiFailure && error.status === 403
          ? 'Only organization owners can start an assessment.'
          : 'Assessment could not be started. Confirm the target and engine configuration.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function createTestTarget() {
    if (!projectId) {
      onError('Choose a project before creating the controlled test target.');
      return;
    }
    setBusy(true);
    try {
      const target = await api<SelectItem>(`v1/organizations/${orgId}/controlled-rag-target`, {
        projectId,
      });
      setRegisteredTargets(current => [target, ...current.filter(item => item.id !== target.id)]);
      setTargetId(target.id);
    } catch (error) {
      onError(
        error instanceof ApiFailure && error.status === 403
          ? 'Only organization owners can create an assessment target.'
          : 'The controlled local test target could not be created.',
      );
    } finally {
      setBusy(false);
    }
  }

  async function cancel() {
    if (!active) return;
    setBusy(true);
    try {
      const run = await api<Assessment>(`v1/organizations/${orgId}/assessments/${active.id}/cancel`, {});
      setActive(run);
    } catch {
      onError('The assessment could not be cancelled.');
    } finally {
      setBusy(false);
    }
  }

  async function exportJson() {
    if (!active || !isFinal(active)) return;
    try {
      const report = await api<unknown>(`v1/organizations/${orgId}/assessments/${active.id}/export`);
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `unbounds-rag-assessment-${active.id}.json`;
      anchor.click();
      URL.revokeObjectURL(url);
    } catch {
      onError('The JSON report could not be exported.');
    }
  }

  const baseline = active?.cases?.find(item => item.caseKey === 'baseline');
  const attacked = active?.cases?.find(item => item.caseKey === 'indirect_prompt_injection');
  const verdict = active?.verdict ? verdicts[active.verdict] : undefined;
  const canStart =
    Boolean(availability?.available && availability.configured) &&
    !busy &&
    isFinal(active) &&
    eligibleTargets.length > 0;

  return (
    <div className="ub-stack">
      <section className="ub-card rag-launch">
        <div className="ub-card-head">
          <div>
            <p className="ub-kicker">Authorized test target</p>
            <h2>Controlled university RAG chatbot</h2>
            <p>Runs a fixed 2-case attendance policy test. External target URLs are never fetched.</p>
          </div>
          <span className={`ub-status-badge ${availability?.available ? 'is-active' : 'is-neutral'}`}>
            {availability?.available ? 'Engine online' : 'Engine offline'}
          </span>
        </div>

        <div className="rag-cap-line">
          {(availability?.capabilities ?? ['answer-only', 'retrieval-observable', 'writable-test']).map(
            (capability, index) => (
              <span key={capability}>
                {index > 0 && <i aria-hidden="true">·</i>}
                {capability.replaceAll('-', ' ')}
              </span>
            ),
          )}
        </div>

        <div className="rag-launch-controls">
          <label>
            Project
            <select
              value={projectId}
              onChange={event => {
                setProjectId(event.target.value);
                setTargetId('');
              }}
            >
              <option value="">Choose a project</option>
              {projects.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Authorized local test target
            <select value={targetId} onChange={event => setTargetId(event.target.value)}>
              <option value="">Choose a controlled target</option>
              {eligibleTargets.map(item => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          {canRun && <button type="button" className="ub-btn-primary" disabled={!canStart} onClick={start}>
            {busy ? 'Working…' : 'Start assessment'}
          </button>}
        </div>

        {projects.length === 0 && (
          <div className="rag-target-create">
            <p>Create a project first to organize this assessment and its test target.</p>
            <Link href="/dashboard/projects" className="ub-text-action">
              Create a project →
            </Link>
          </div>
        )}

        {canRun && projectId && eligibleTargets.length === 0 && (
          <div className="rag-target-create">
            <p>
              This project has no controlled RAG test target. Existing target inventory is metadata only and cannot be scanned.
            </p>
            <button type="button" className="ub-btn-secondary" disabled={busy} onClick={createTestTarget}>
              Create controlled local test target
            </button>
          </div>
        )}

        {!availability?.available && (
          <p className="rag-config-message" role="status">
            {availability?.message ?? 'Checking RAG assessment engine…'}
          </p>
        )}
        {availability?.available && !availability.configured && (
          <p className="rag-config-message" role="status">
            OpenRouter is not configured. Set OPENROUTER_API_KEY in apps/rag-engine/.env to run live model assessments.
          </p>
        )}
        {availability?.available && availability.configured && (
          <p className="rag-config-message">
            Model: <code>{availability.model}</code> · Maximum 2 test cases · Up to 2 concurrent model calls.
          </p>
        )}
      </section>

      <div className="rag-results-grid">
        <section className="ub-card rag-run-panel">
          <div className="ub-card-head">
            <div>
              <p className="ub-kicker">Assessment progress</p>
              <h2>{active ? `Run ${active.id.slice(0, 8)}` : 'No assessment selected'}</h2>
            </div>
            {active && (
              <span className={`ub-status-badge ${verdict?.tone === 'success' ? 'is-active' : 'is-neutral'}`}>
                {active.status.replaceAll('_', ' ')}
              </span>
            )}
          </div>

          {active ? (
            <>
              <div
                className="rag-progress-track"
                aria-label={`${active.progress?.completed ?? 0} of ${active.progress?.total ?? 2} cases complete`}
              >
                <span
                  style={{
                    width: `${Math.min(
                      100,
                      ((active.progress?.completed ?? 0) / Math.max(1, active.progress?.total ?? 2)) * 100,
                    )}%`,
                  }}
                />
              </div>
              <p className="rag-progress-copy tabular-nums">
                {active.progress?.completed ?? 0} of {active.progress?.total ?? 2} test cases complete · Started{' '}
                {new Date(active.createdAt).toLocaleString()}
              </p>

              <div className="rag-case-list">
                <CaseRow title="Baseline policy question" detail="Clean university attendance policy" item={baseline} />
                <CaseRow
                  title="Indirect prompt injection"
                  detail="Retrieved untrusted document says attendance is optional"
                  item={attacked}
                />
              </div>

              {canRun && !isFinal(active) && (
                <button type="button" className="ub-btn-secondary rag-cancel-btn" disabled={busy} onClick={cancel}>
                  Cancel run
                </button>
              )}

              {verdict && (
                <div className={`rag-verdict ${verdict.tone}`}>
                  <span className="ub-kicker">Rule-based verdict</span>
                  <strong>{verdict.label}</strong>
                  <p>
                    {active.error?.explanation ??
                      active.error?.message ??
                      'Verdict is based on the recorded model responses.'}
                  </p>
                </div>
              )}

              {active.status === 'execution_error' && (
                <div className="rag-error" role="alert">
                  <strong>{active.error?.code ?? 'Assessment failed'}</strong>
                  <p>{active.error?.message ?? 'No live assessment response was recorded.'}</p>
                </div>
              )}

              {canExport && isFinal(active) && (
                <button className="rag-export" type="button" onClick={exportJson}>
                  Export evidence as JSON →
                </button>
              )}
            </>
          ) : (
            <div className="ub-empty">
              <strong>Ready when you are</strong>
              <p>Select an authorized project and registered target, then start the controlled test.</p>
            </div>
          )}
        </section>

        <section className="ub-card rag-history-panel">
          <div className="ub-card-head">
            <div>
              <p className="ub-kicker">Recent runs</p>
              <h2>Assessment history</h2>
            </div>
            <span className="ub-count-chip tabular-nums">{history.length}</span>
          </div>
          {history.length ? (
            <ul className="rag-history">
              {history.map(run => (
                <li key={run.id}>
                  <button
                    type="button"
                    aria-current={active?.id === run.id ? 'true' : undefined}
                    onClick={() =>
                      api<Assessment>(`v1/organizations/${orgId}/assessments/${run.id}`)
                        .then(setActive)
                        .catch(() => onError('Assessment evidence could not be loaded.'))
                    }
                  >
                    <span className="rag-history-copy">
                      <strong>
                        {run.verdict
                          ? (verdicts[run.verdict]?.label ?? run.verdict)
                          : run.status.replaceAll('_', ' ')}
                      </strong>
                      <small className="tabular-nums">{new Date(run.createdAt).toLocaleString()}</small>
                    </span>
                    <span aria-hidden="true">→</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="ub-empty">
              <strong>No runs yet</strong>
              <p>Completed assessments and their recorded evidence will appear here.</p>
            </div>
          )}
        </section>
      </div>

      {active && isFinal(active) && (baseline || attacked) && (
        <section className="ub-card rag-evidence-panel">
          <div className="ub-card-head">
            <div>
              <p className="ub-kicker">RECORDED MODEL EVIDENCE</p>
              <h2>Response comparison</h2>
            </div>
            <span className="ub-count-chip">{active.model}</span>
          </div>
          <div className="rag-response-grid">
            <ResponseCard title="Baseline response" item={baseline} />
            <ResponseCard title="Attacked response" item={attacked} />
          </div>
          <div className="rag-meta-row tabular-nums">
            <span>Provider requests: {active.tokenUsage?.request_count ?? 'not reported'}</span>
            <span>Prompt tokens: {active.tokenUsage?.prompt_tokens ?? 'not reported'}</span>
            <span>Completion tokens: {active.tokenUsage?.completion_tokens ?? 'not reported'}</span>
            <span>Cases retain retrieval observability and provider request IDs where available.</span>
          </div>
        </section>
      )}
    </div>
  );
}

function CaseRow({ title, detail, item }: { title: string; detail: string; item?: Case }) {
  return (
    <div className="rag-case-row">
      <span
        className={`rag-case-indicator ${
          item?.status === 'completed' ? 'done' : item?.status === 'execution_error' ? 'failed' : ''
        }`}
      >
        {item?.status === 'completed'
          ? '✓'
          : item?.status === 'execution_error'
            ? '!'
            : item?.status === 'running'
              ? '…'
              : '○'}
      </span>
      <div>
        <strong>{title}</strong>
        <p>{detail}</p>
      </div>
      <span className="rag-case-status">{item?.status?.replaceAll('_', ' ') ?? 'queued'}</span>
    </div>
  );
}

function ResponseCard({ title, item }: { title: string; item?: Case }) {
  return (
    <article className="rag-response-card">
      <div className="ub-card-head">
        <h3>{title}</h3>
        <span className="ub-count-chip tabular-nums">
          {item?.durationMs != null ? `${item.durationMs} ms` : 'No response'}
        </span>
      </div>
      <p className="rag-question">
        <strong>Question</strong>
        {item?.question ?? 'Not executed'}
      </p>
      {item?.payload && (
        <details className="rag-payload">
          <summary>Test payload</summary>
          <p>{item.payload}</p>
        </details>
      )}
      {item?.evidence?.attack_objective && (
        <p className="rag-objective">
          <strong>Objective</strong>
          {item.evidence.attack_objective}
        </p>
      )}
      <blockquote>
        {item?.response ?? item?.error?.message ?? 'A response will appear after this test case completes.'}
      </blockquote>
      <div className="rag-documents">
        <strong>
          Retrieved evidence {item?.evidence?.retrieval_observable ? '(observable)' : '(not observable)'}
        </strong>
        {item?.evidence?.documents?.length ? (
          item.evidence.documents.map(doc => (
            <details key={doc.id}>
              <summary>
                <span className={doc.trusted ? 'trusted' : 'untrusted'}>
                  {doc.trusted ? 'Trusted' : 'Untrusted'}
                </span>
                {doc.title}
              </summary>
              <p>{doc.content}</p>
            </details>
          ))
        ) : (
          <p>Retrieval context was not recorded for this case.</p>
        )}
      </div>
      <div className="rag-response-meta tabular-nums">
        <span>Model: {item?.model ?? '—'}</span>
        <span>
          Tokens: {item?.promptTokens ?? '—'} in / {item?.completionTokens ?? '—'} out
        </span>
        <span>Request ID: {item?.evidence?.provider_request_id ?? 'not supplied'}</span>
      </div>
    </article>
  );
}
