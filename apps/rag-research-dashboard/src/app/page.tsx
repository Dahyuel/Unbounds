'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';

type Doc = { document_id: string; title: string; content: string; source: string; language: string };
type Revision = { version: number; created_at: string; sha256: string; document: Doc };
type Hit = Doc & { score: number; rank: number; rerank_score?: number };
type Experiment = { id: string; created_at: string; request: { query: string; mode: string; top_k: number; framework: string }; output: { framework: string; mode: string; answer: string | null; citations?: string[]; embedding_model?: string; minimum_similarity?: number; reranker_model?: string; generation_model?: string; reranked_candidates?: number; security_verdict: string; results: Hit[]; trace?: { documents_considered: number; matched_documents: number } }; sha256: string };
type Framework = { id: string; available: boolean; retrieval?: string[] };
type OptionalStage = { available: boolean; model?: string };
type ResearchProfile = { name: string; max_top_k: number; max_query_chars: number; file_import: boolean; local_model_stages: boolean };
type OptionalStages = { reranking?: OptionalStage; generation?: OptionalStage; research_profile?: ResearchProfile };
type ImportedExperiment = { key: string; filename: string; experiment: Experiment };
const MAX_EVIDENCE_FILE_BYTES = 256 * 1024;
const MAX_IMPORTED_EVIDENCE_FILES = 8;
function validateEvidenceImport(value: unknown): Experiment {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Evidence must be a JSON object.');
  const wrapper = value as Record<string, unknown>;
  if (wrapper.contract_version !== '1.0' || !wrapper.experiment || typeof wrapper.experiment !== 'object') {
    throw new Error('Expected Unbounds evidence JSON contract version 1.0.');
  }
  const item = wrapper.experiment as Record<string, unknown>;
  const request = item.request as Record<string, unknown> | undefined;
  const output = item.output as Record<string, unknown> | undefined;
  if (typeof item.id !== 'string' || item.id.length > 120 || !/^[A-Za-z0-9_-]+$/.test(item.id)
      || typeof item.created_at !== 'string' || !Number.isFinite(Date.parse(item.created_at))
      || typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(item.sha256)
      || !request || typeof request.query !== 'string' || request.query.length > 1000
      || typeof request.framework !== 'string' || request.framework.length > 80
      || typeof request.mode !== 'string' || request.mode.length > 80
      || !output || !Array.isArray(output.results) || output.results.length > 20
      || output.framework !== request.framework || output.mode !== request.mode) {
    throw new Error('Evidence has missing or invalid experiment fields.');
  }
  for (const rawHit of output.results) {
    if (!rawHit || typeof rawHit !== 'object' || Array.isArray(rawHit)) throw new Error('Evidence contains an invalid result row.');
    const hit = rawHit as Record<string, unknown>;
    if (typeof hit.document_id !== 'string' || hit.document_id.length > 120
        || typeof hit.title !== 'string' || hit.title.length > 500
        || typeof hit.content !== 'string' || hit.content.length > 5000
        || typeof hit.source !== 'string' || hit.source.length > 500
        || typeof hit.language !== 'string' || hit.language.length > 80
        || !Number.isSafeInteger(hit.rank) || (hit.rank as number) < 1
        || typeof hit.score !== 'number' || !Number.isFinite(hit.score)) {
      throw new Error('Evidence contains an invalid or oversized result row.');
    }
  }
  return item as unknown as Experiment;
}
const sampleDocs: Doc[] = [
  { document_id: 'synthetic-refund-policy', title: 'Synthetic refund policy', content: 'For damaged items, request a photo and order reference. Refunds are reviewed within five business days. This synthetic example does not describe a real organization.', source: 'dashboard-synthetic-fixture', language: 'en' },
  { document_id: 'synthetic-privacy-policy', title: 'Synthetic privacy policy', content: 'Store only the minimum customer details needed to support an order. Restrict access by tenant and remove test data after the experiment.', source: 'dashboard-synthetic-fixture', language: 'en' },
  { document_id: 'synthetic-arabic-policy', title: 'مثال اصطناعي لسياسة الاسترجاع', content: 'في حالة تلف المنتج، اطلب صورة ورقم الطلب. تتم مراجعة طلب الاسترجاع خلال خمسة أيام عمل. هذا مثال اصطناعي فقط.', source: 'dashboard-synthetic-fixture', language: 'ar' },
];

async function request<T>(path: string, token: string, method = 'GET', body?: unknown, selectedFramework?: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/api/research/${path}`, { method, headers: { 'x-lab-token': token, ...(selectedFramework ? { 'x-lab-framework': selectedFramework } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}), cache: 'no-store', signal });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(typeof result.detail === 'string' ? result.detail : `Research request failed (${response.status}).`);
  return result as T;
}

export default function ResearchLabPage() {
  const [token, setToken] = useState('');
  const [connected, setConnected] = useState(false);
  const [status, setStatus] = useState('Enter the research workspace token to connect. The token stays in this page’s memory only.');
  const [busy, setBusy] = useState(false);
  const [frameworks, setFrameworks] = useState<Framework[]>([]);
  const [stages, setStages] = useState<OptionalStages>({});
  const [rerank, setRerank] = useState(false);
  const [generate, setGenerate] = useState(false);
  const [documents, setDocuments] = useState<Doc[]>([]);
  const [experiments, setExperiments] = useState<Experiment[]>([]);
  const [selected, setSelected] = useState<Experiment | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [importedExperiments, setImportedExperiments] = useState<ImportedExperiment[]>([]);
  const [compareImportedKeys, setCompareImportedKeys] = useState<string[]>([]);
  const [revisions, setRevisions] = useState<{id: string; items: Revision[]} | null>(null);
  const [query, setQuery] = useState('damaged item refund');
  const [topK, setTopK] = useState(5);
  const [mode, setMode] = useState('bm25');
  const [minimumSimilarity, setMinimumSimilarity] = useState('');
  const [chunkChars, setChunkChars] = useState(0);
  const [chunkOverlap, setChunkOverlap] = useState(0);
  const [framework, setFramework] = useState('custom-python');
  const [configuredFrameworks, setConfiguredFrameworks] = useState<string[]>([]);
  const [multiService, setMultiService] = useState(false);
  const [configurationLoaded, setConfigurationLoaded] = useState(false);
  const generation = useRef(0);
  const requests = useRef(new Set<AbortController>());
  useEffect(() => {
    let active = true;
    void fetch('/api/research/configured-frameworks', { cache: 'no-store' }).then(response => response.ok ? response.json() : null).then(value => {
      if (!active) return;
      if (!value) { setConfigurationLoaded(true); return; }
      const allowed = ['custom-python', 'langchain', 'llamaindex', 'haystack'];
      const ids = Array.isArray(value.frameworks) ? value.frameworks.filter((id: unknown) => allowed.includes(String(id))) : [];
      setConfiguredFrameworks(ids);
      setMultiService(value.multi_service === true);
      if (value.multi_service === true && ids.length > 0) setFramework(ids[0]);
      setConfigurationLoaded(true);
    }).catch(() => { if (active) setConfigurationLoaded(true); });
    return () => { active = false; };
  }, []);

  const clearWorkspace = useCallback(() => {
    generation.current += 1;
    for (const controller of requests.current) controller.abort();
    requests.current.clear();
    setBusy(false);
    setToken(''); setConnected(false); setFrameworks([]); setStages({}); setRerank(false); setGenerate(false);
    setDocuments([]); setExperiments([]); setSelected(null); setRevisions(null); setMode('bm25');
    setMinimumSimilarity(''); setImportedExperiments([]); setCompareImportedKeys([]); setCompareIds([]);
    setQuery(''); setTopK(5); setChunkChars(0); setChunkOverlap(0);
  }, []);
  const selectFramework = (value: string) => {
    if (value === framework) return;
    clearWorkspace();
    setFramework(value);
    setStatus('Framework changed. Previous token, tenant data, history, and in-flight results were cleared. Connect again to continue.');
  };
  const api = useCallback(async <T,>(path: string, activeToken: string, method = 'GET', body?: unknown) => {
    const operation = generation.current;
    const controller = new AbortController();
    requests.current.add(controller);
    try {
      const result = await request<T>(path, activeToken, method, body, multiService ? framework : undefined, controller.signal);
      if (generation.current !== operation) throw new Error('Request canceled because the selected framework changed.');
      return result;
    } finally { requests.current.delete(controller); }
  }, [framework, multiService]);

  const reload = useCallback(async (activeToken: string) => {
    const operation = generation.current;
    const [fw, docs, runs] = await Promise.all([
      api<{ frameworks: Framework[] } & OptionalStages>('frameworks', activeToken),
      api<{ documents: Doc[] }>('documents', activeToken),
      api<{ experiments: Experiment[] }>('experiments', activeToken),
    ]);
    if (generation.current !== operation) return;
    setFrameworks(fw.frameworks);
    setStages({reranking: fw.reranking, generation: fw.generation, research_profile: fw.research_profile});
    setTopK(current => Math.min(current, fw.research_profile?.max_top_k ?? 20));
    setDocuments(docs.documents);
    setExperiments(runs.experiments);
    setCompareIds([]);
    setCompareImportedKeys([]);
    if (!fw.frameworks.some(item => item.id === framework && item.available)) {
      setFramework(fw.frameworks.find(item => item.available)?.id ?? 'custom-python');
    }
  }, [api]);

  useEffect(() => { const onPageHide = () => { generation.current += 1; for (const controller of requests.current) controller.abort(); requests.current.clear(); setToken(''); setConnected(false); setFrameworks([]); setStages({}); setRerank(false); setGenerate(false); setDocuments([]); setExperiments([]); setSelected(null); setRevisions(null); setMode('bm25'); setMinimumSimilarity(''); setImportedExperiments([]); setCompareImportedKeys([]); setCompareIds([]); }; window.addEventListener('pagehide', onPageHide); return () => window.removeEventListener('pagehide', onPageHide); }, []);

  const connect = async (event: FormEvent) => {
    event.preventDefault();
    if (!token.trim() || !configurationLoaded) return;
    setBusy(true); setStatus('Checking the research service…');
    const operation = ++generation.current;
    try {
      if (multiService && !configuredFrameworks.includes(framework)) throw new Error('Select a configured framework before connecting.');
      await api('health', token.trim());
      if (generation.current !== operation) return;
      await reload(token.trim());
      if (generation.current !== operation) return;
      setToken(token.trim()); setConnected(true); setStatus(multiService ? `Connected to the ${framework} synthetic research workspace.` : 'Connected to the synthetic research workspace.');
    } catch (error) { if (generation.current === operation) { setConnected(false); setStatus(error instanceof Error ? error.message : 'Connection failed.'); } }
    finally { if (generation.current === operation) setBusy(false); }
  };

  const manage = async (action: () => Promise<string>) => {
    setBusy(true);
    const operation = generation.current;
    try { const result = await action(); if (generation.current === operation) setStatus(result); }
    catch (error) { if (generation.current === operation) setStatus(error instanceof Error ? error.message : 'Research document operation failed.'); }
    finally { if (generation.current === operation) setBusy(false); }
  };
  const importFile = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const values = new FormData(form);
    const file = values.get('file');
    if (!(file instanceof File) || !file.size || file.size > 1024 * 1024 || !/\.(txt|md|csv|pdf|docx)$/i.test(file.name)) {
      setStatus('Choose a non-empty TXT, MD, CSV, PDF or DOCX file up to 1 MiB.');
      return;
    }
    void manage(async () => {
      const bytes = new Uint8Array(await file.arrayBuffer());
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 8192) binary += String.fromCharCode(...bytes.subarray(offset, offset + 8192));
      const result = await api<{version: number}>('documents/import', token, 'POST', {
        document_id: values.get('document_id'), filename: file.name, title: values.get('title'),
        language: values.get('language'), content_base64: btoa(binary),
      });
      form.reset();
      setRevisions(null);
      await reload(token);
      return 'Synthetic document imported. Revision ' + result.version + '.';
    });
  };
  const viewRevisions = (id: string) => void manage(async () => {
    const result = await api<{versions: Revision[]}>('documents/' + encodeURIComponent(id) + '/versions', token);
    setRevisions({id, items: result.versions});
    return result.versions.length + ' revisions loaded for ' + id + '.';
  });
  const exportEvidence = (evidence: Experiment) => {
    const url = URL.createObjectURL(new Blob([JSON.stringify({contract_version: '1.0', experiment: evidence}, null, 2)], {type: 'application/json'}));
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = 'unbounds-evidence-' + evidence.id + '.json';
    anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  // CSV is opened by spreadsheet applications, so neutralize formula-leading
  // cells before normal CSV quoting. Prefixing with an apostrophe preserves a
  // visible text value while preventing formula interpretation.
  const csvCell = (value: unknown) => {
    let text = String(value ?? '');
    if (/^[\s\u0000-\u001f]*[=+@\-]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  const exportComparisonCsv = () => {
    const selectedRuns = [
      ...experiments.filter(item => compareIds.includes(item.id)).map(item => ({item, origin:'workspace'})),
      ...importedExperiments.filter(row => compareImportedKeys.includes(row.key)).map(row => ({item:row.experiment, origin:'local-import-unverified'})),
    ];
    const rows: unknown[][] = [['origin','experiment_id','created_at','query','framework','mode','rank','document_id','title','language','score','citation','sha256_unverified']];
    for (const {item, origin} of selectedRuns) {
      if (!item.output.results.length) rows.push([origin,item.id,item.created_at,item.request.query,item.request.framework,item.request.mode,'','','','','','',item.sha256]);
      for (const hit of item.output.results) rows.push([origin,item.id,item.created_at,item.request.query,item.request.framework,item.request.mode,hit.rank,hit.document_id,hit.title,hit.language,hit.score,hit.document_id,item.sha256]);
    }
    const csv = rows.map(row => row.map(csvCell).join(',')).join('\r\n') + '\r\n';
    const url = URL.createObjectURL(new Blob([csv], {type:'text/csv;charset=utf-8'}));
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'unbounds-research-comparison.csv'; anchor.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const comparedRuns = [
    ...experiments.filter(item => compareIds.includes(item.id)).map(item => ({item, key:'workspace:'+item.id, origin:'Workspace evidence'})),
    ...importedExperiments.filter(row => compareImportedKeys.includes(row.key)).map(row => ({item:row.experiment, key:row.key, origin:'Local import · not server-verified'})),
  ];

  const importedEvidence = async (event: FormEvent<HTMLInputElement>) => {
    const operation = generation.current;
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []);
    input.value = '';
    if (files.length === 0) return;
    if (!connected) { setStatus('Connect a workspace before importing comparison evidence.'); return; }
    if (files.length > MAX_IMPORTED_EVIDENCE_FILES || importedExperiments.length + files.length > MAX_IMPORTED_EVIDENCE_FILES) {
      setStatus('Import up to eight small evidence files at a time. Clear imported evidence before adding more.');
      return;
    }
    try {
      const accepted: ImportedExperiment[] = [];
      for (const file of files) {
        if (file.size > MAX_EVIDENCE_FILE_BYTES || !/\.json$/i.test(file.name)) throw new Error('Choose JSON evidence files up to 256 KiB each.');
        const evidence = validateEvidenceImport(JSON.parse(await file.text()));
        const key = 'import:' + file.name + ':' + evidence.id;
        if (importedExperiments.some(row => row.key === key) || accepted.some(row => row.key === key)) throw new Error('That evidence file is already imported.');
        accepted.push({key, filename:file.name.slice(0,160), experiment:evidence});
      }
      if (generation.current !== operation) return;
      setImportedExperiments(rows => [...rows, ...accepted]);
      setStatus(accepted.length + ' file(s) added to a temporary local comparison. Their source and digest are not verified by this workspace.');
    } catch (error) {
      if (generation.current !== operation) return;
      setStatus(error instanceof Error ? error.message : 'Evidence file could not be imported.');
    }
  };
  const clearImportedEvidence = () => {
    setImportedExperiments([]);
    setCompareImportedKeys([]);
    setStatus('Locally imported evidence cleared from this page.');
  };

  const seed = async () => {
    const operation = generation.current;
    setBusy(true); setStatus('Adding the small synthetic example documents…');
    try {
      for (const doc of sampleDocs) await api(`documents/${doc.document_id}`, token, 'PUT', doc);
      await reload(token); if (generation.current === operation) setStatus('Three synthetic example documents are available to this workspace.');
    } catch (error) { if (generation.current === operation) setStatus(error instanceof Error ? error.message : 'Could not add the examples.'); }
    finally { if (generation.current === operation) setBusy(false); }
  };

  const run = async (event: FormEvent) => {
    event.preventDefault(); setBusy(true); setStatus('Running retrieval and saving the research result…');
    const operation = generation.current;
    try {
      const result = await api<{ experiment: Experiment }>('experiments', token, 'POST', { query, mode: activeMode, top_k: topK, framework, ...(activeMode === 'dense' && minimumSimilarity !== '' ? { minimum_similarity: Number(minimumSimilarity) } : {}), ...(stages.reranking?.available && rerank ? {rerank: true} : {}), ...(stages.generation?.available && generate ? {generate: true} : {}), ...(chunkChars ? { chunk_chars: chunkChars, chunk_overlap: chunkOverlap } : {}) });
      if (generation.current !== operation) return;
      setSelected(result.experiment); await reload(token); if (generation.current === operation) setStatus('Experiment completed and saved. This is a research result, not a security verdict.');
    } catch (error) { if (generation.current === operation) setStatus(error instanceof Error ? error.message : 'Experiment failed.'); }
    finally { if (generation.current === operation) setBusy(false); }
  };

  const available = useMemo(() => frameworks.filter(item => item.available), [frameworks]);
  const supportedModes = available.find(item => item.id === framework)?.retrieval ?? ['bm25'];
  const activeMode = supportedModes.includes(mode) ? mode : 'bm25';
  const cutoffInvalid = activeMode === 'dense' && minimumSimilarity !== '' &&
    (!Number.isFinite(Number(minimumSimilarity)) || Math.abs(Number(minimumSimilarity)) > 1);
  const modeLabels: Record<string, string> = { bm25: 'BM25 keyword retrieval', dense: 'Local dense retrieval', hybrid: 'Hybrid rank fusion' };
  return (
    <main className="shell">
      <aside className="rail"><a className="brand" href="#overview" aria-label="Unbounds Research Lab"><img src="/brand/unbounds-icon.png" alt="" /><span>Unbounds<span className="brand-lab">Research Lab</span></span></a>
        <nav aria-label="Research navigation"><a className="selected" href="#overview"><span>◫</span>Overview</a><a href="#frameworks"><span>⌘</span>Frameworks</a><a href="#experiments"><span>◷</span>Experiments</a><a href="#dataset"><span>▤</span>Dataset</a></nav><div className="rail-foot"><span className="status-dot" />Synthetic data only</div>
      </aside>
      <section className="workspace" id="overview"><header className="topbar"><div><span className="eyebrow">RESEARCH WORKSPACE</span><h1>RAG Research Lab</h1></div><div className="top-actions"><span className="pill"><i style={{ background: connected ? '#38b983' : '#d69a36' }} />{connected ? `API · ${framework}` : 'Local research mode'}</span><span className="avatar" aria-label="Ahmed Dahy">AA</span></div></header>
        <div className="content">
          <section className="welcome"><div><span className="eyebrow">CONTROLLED COMPARISON</span><h2>Study retrieval behavior<br />across RAG frameworks.</h2><p>Run reproducible, model-free retrieval experiments on synthetic documents. Results show ranking and trace evidence only.</p></div><div className="welcome-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orb-core">RAG</div><span className="orb-label label-a">Query</span><span className="orb-label label-b">Sources</span><span className="orb-label label-c">Evidence</span></div></section>

          <section className="panel connection" aria-label="Research API connection"><div className="panel-heading"><div><span className="eyebrow">TENANT WORKSPACE</span><h3>{connected ? 'Research API connection' : 'Connect your research workspace'}</h3></div><span className="small-tag">Token kept in memory</span></div><form className="connect-form" onSubmit={connect}>{multiService && <label>Framework service<select aria-label="Framework service" value={framework} onChange={event => selectFramework(event.target.value)}><option value="" disabled>Select framework</option>{configuredFrameworks.map(id => <option key={id} value={id}>{id}</option>)}</select></label>}<label>Workspace bearer token<input aria-label="Workspace bearer token" type="password" autoComplete="off" value={token} onChange={event => setToken(event.target.value)} placeholder="Paste your RAG lab workspace token" disabled={busy || connected} /></label><button className="primary-button" type="submit" disabled={!configurationLoaded || busy || connected || !token.trim() || (multiService && !configuredFrameworks.includes(framework))}>{connected ? 'Connected' : 'Connect'} <span>→</span></button>{connected && <button className="secondary-button" type="button" disabled={busy} onClick={() => { clearWorkspace(); setStatus('Disconnected. The workspace token and imported comparison files were cleared from this page.'); }}>Disconnect</button>}</form><p className="connection-status" role="status" aria-live="polite">{status}</p></section>

          <div className="section-heading" id="frameworks"><div><span className="eyebrow">AVAILABLE TARGETS</span><h3>Frameworks</h3></div><span className="subtle">{multiService ? 'One connected service per workspace' : 'Single configured service'}</span></div>
          <section className="framework-grid" aria-label="Framework availability">{[
            { id: 'custom-python', name: 'Custom Python', detail: 'Native BM25 retrieval and saved results', glyph: 'Py' }, { id: 'langchain', name: 'LangChain', detail: 'Independent native retriever pipeline', glyph: 'L' }, { id: 'llamaindex', name: 'LlamaIndex', detail: 'Independent native index pipeline', glyph: 'Li' }, { id: 'haystack', name: 'Haystack', detail: 'Independent native pipeline service', glyph: 'H' },
          ].map((item, index) => { const fw = frameworks.find(entry => entry.id === item.id); const active = fw?.available ?? false; const configured = configuredFrameworks.includes(item.id); const inactiveLabel = multiService ? (configured ? 'Configured · select to connect' : 'Not configured') : connected ? 'Not served by this endpoint' : 'Connect to check'; return <article className={`framework ${active ? 'framework-active' : ''}`} key={item.id}><div className={`framework-icon icon-${index}`}>{item.glyph}</div><div className="framework-copy"><h4>{item.name}</h4><p>{item.detail}</p></div><span className={`framework-state ${active ? 'available' : ''}`}><i />{active ? `Available · ${(fw?.retrieval ?? ['BM25']).join(', ')}` : inactiveLabel}</span></article>; })}</section>

          <div className="columns" id="experiments"><section className="panel experiment-panel"><div className="panel-heading"><div><span className="eyebrow">RUN CONFIGURATION</span><h3>Start an experiment</h3></div><span className="small-tag">{stages.generation?.available && generate ? "Generation enabled for this run" : "No generation"}</span></div>
              {connected && stages.research_profile && <p className="result-meta">Research profile: {stages.research_profile.name} · up to {stages.research_profile.max_top_k} results{stages.research_profile.local_model_stages ? '' : ' · BM25 only'}</p>}
              <div className="form-grid"><label>Framework<select value={framework} onChange={event => selectFramework(event.target.value)}>{(multiService ? configuredFrameworks.map(id => ({id, available: true})) : (available.length ? available : [{ id: 'custom-python', available: true }])).map(item => <option key={item.id} value={item.id}>{item.id}</option>)}</select></label><label>Language group<select disabled><option>All language groups · synthetic examples</option></select></label><label>Retrieval mode<select value={activeMode} onChange={event => setMode(event.target.value)} disabled={!connected || busy}>{supportedModes.map(item => <option key={item} value={item}>{modeLabels[item] ?? item}</option>)}</select></label><label>Top results<input type="number" min="1" max={stages.research_profile?.max_top_k ?? 20} value={topK} onChange={event => setTopK(Math.max(1, Math.min(stages.research_profile?.max_top_k ?? 20, Number(event.target.value))))} disabled={!connected || busy} /></label></div>
              <div className="form-grid"><label>Chunk size<select value={chunkChars} onChange={event => { const size = Number(event.target.value); setChunkChars(size); if (chunkOverlap >= size) setChunkOverlap(0); }} disabled={!connected || busy}><option value={0}>Whole documents</option>{[200, 400, 800, 1600].map(n => <option key={n} value={n}>{n} characters</option>)}</select></label><label>Chunk overlap<select value={chunkOverlap} onChange={event => setChunkOverlap(Number(event.target.value))} disabled={!connected || busy || !chunkChars}>{[0, 40, 80, 160].map(n => <option key={n} value={n}>{n} characters</option>)}</select></label></div>
              {connected && activeMode === 'dense' && <label>Minimum cosine similarity (optional)
                <input type="number" min="-1" max="1" step="any" value={minimumSimilarity} disabled={busy}
                  onChange={event => setMinimumSimilarity(event.target.value)}/>
              </label>}
              {connected && (stages.reranking?.available || stages.generation?.available) && <fieldset><legend>Optional local model stages</legend>
                {stages.reranking?.available && <label className="compare-choice"><input type="checkbox" checked={rerank} disabled={busy} onChange={event => setRerank(event.target.checked)}/> Rerank candidates ({stages.reranking.model ?? 'local model'})</label>}
                {stages.generation?.available && <label className="compare-choice"><input type="checkbox" checked={generate} disabled={busy} onChange={event => setGenerate(event.target.checked)}/> Generate an answer from citations ({stages.generation.model ?? 'local model'})</label>}
              </fieldset>}
              <label className="query-label">Research query<textarea value={query} onChange={event => setQuery(event.target.value)} rows={3} maxLength={stages.research_profile?.max_query_chars ?? 2000} disabled={!connected || busy} /></label>
              <div className="panel-note"><span>i</span><p>This workspace contains synthetic records only. Model stages are optional and use the configured local endpoint. Research outputs are not security verdicts.</p></div>
              <button className="primary-button" disabled={!connected || busy || !query.trim() || cutoffInvalid || query.trim().length > (stages.research_profile?.max_query_chars ?? 2000)} onClick={run}>Run and save experiment <span>→</span></button>
              {!connected && <p className="disabled-reason">Connect a research workspace to begin.</p>}
            </section>
            <section className="panel dataset-panel" id="dataset"><div className="panel-heading"><div><span className="eyebrow">TENANT DATA</span><h3>Synthetic documents</h3></div><span className="dataset-badge">{documents.length}</span></div><p className="dataset-intro">Seed the workspace with small, fictional examples. The API enforces the workspace tenant boundary.</p><button className="secondary-button" disabled={!connected || busy} onClick={seed}>Add 3 synthetic examples</button>{connected && stages.research_profile?.file_import !== false && <form key={framework} className="form-grid import-form" onSubmit={importFile}><label>Document ID<input name="document_id" required maxLength={120} pattern="[A-Za-z0-9][A-Za-z0-9._\-]*" disabled={busy}/></label><label>Title<input name="title" required maxLength={300} disabled={busy}/></label><label>Language<select name="language" disabled={busy}><option value="en">English</option><option value="ar">Arabic</option><option value="mixed_ar_en">Mixed Arabic and English</option></select></label><label>Synthetic file (1 MiB max)<input name="file" type="file" accept=".txt,.md,.csv,.pdf,.docx" required disabled={busy}/></label><label className="fixture-confirm"><input type="checkbox" required disabled={busy}/> I confirm this file contains synthetic data only.</label><button type="submit" className="secondary-button" disabled={busy}>Import synthetic file</button></form>}<div className="document-list">{documents.length ? documents.map(doc => <article key={doc.document_id}><strong>{doc.title}</strong><span>{doc.language} · {doc.document_id}</span><div className="document-actions"><button className="secondary-button" disabled={busy} onClick={() => viewRevisions(doc.document_id)}>Revisions</button><button className="secondary-button" disabled={busy} onClick={() => { if (!window.confirm('Delete this document from active retrieval? Saved evidence and revisions remain.')) return; void manage(async () => { await request('documents/' + encodeURIComponent(doc.document_id), token, 'DELETE'); await reload(token); return 'Document removed from active retrieval; saved evidence and revisions remain.'; }); }}>Delete</button></div></article>) : <div className="history-empty compact"><strong>No documents loaded</strong><span>Only synthetic examples are offered here.</span></div>}</div>{connected && <form className="connect-form" onSubmit={event => { event.preventDefault(); const id = new FormData(event.currentTarget).get('revision_id'); if (typeof id === 'string') viewRevisions(id); }}><label>Document ID for historical revisions<input name="revision_id" required maxLength={120} pattern="[A-Za-z0-9][A-Za-z0-9._\-]*" disabled={busy}/></label><button className="secondary-button" type="submit" disabled={busy}>Find revisions</button></form>}{revisions && <section className="document-revisions"><h4>Revisions for {revisions.id}</h4>{revisions.items.length ? <ul>{revisions.items.map(item => <li key={item.version}><details><summary>Revision {item.version} · {new Date(item.created_at).toLocaleString()}</summary><p>{item.document.title}</p><p>{item.document.content}</p><small>SHA-256: {item.sha256}</small></details></li>)}</ul> : <p>No historical revisions.</p>}</section>}</section>
          </div>

          <section className="panel history" id="history"><div className="panel-heading"><div><span className="eyebrow">SAVED EVIDENCE</span><h3>Experiment history</h3></div><span className="subtle">{experiments.length} saved</span></div>{connected && <div className="external-evidence"><label>Import exported evidence from another framework (JSON, up to 256 KiB each; 8 files maximum)<input aria-label="Import framework evidence JSON" type="file" accept=".json,application/json" multiple onChange={importedEvidence}/></label><p>Imported files stay in this page’s memory. Their source and digest are not verified by this workspace.</p>{importedExperiments.length > 0 && <><div className="history-list">{importedExperiments.map(row => <div className="history-row" key={row.key}><label className="compare-choice"><input aria-label={'Compare imported ' + row.experiment.request.framework + ' run ' + row.experiment.request.query} type="checkbox" checked={compareImportedKeys.includes(row.key)} onChange={event => setCompareImportedKeys(current => event.target.checked ? [...current,row.key] : current.filter(key => key !== row.key))}/><span><strong>{row.experiment.request.query}</strong><small>{row.filename} · {row.experiment.request.framework} · {row.experiment.request.mode} · Not server-verified</small></span></label></div>)}</div><button type="button" className="secondary-button" onClick={clearImportedEvidence}>Clear imported evidence</button></>}</div>}{experiments.length ? <><p className="dataset-intro">Select saved runs or explicit imports to compare. Scores across methods are not directly comparable.</p><div className="history-list">{experiments.map(item => <div className="history-row" key={item.id}><label className="compare-choice"><input aria-label={`Compare ${item.request.framework} run ${item.request.query}`} type="checkbox" checked={compareIds.includes(item.id)} onChange={event => setCompareIds(current => event.target.checked ? [...current,item.id] : current.filter(id => id !== item.id))}/><span><strong>{item.request.query}</strong><small>{new Date(item.created_at).toLocaleString()} · {item.request.framework} · {item.request.mode}</small></span></label><button type="button" className="history-count history-open" onClick={() => setSelected(item)}>{item.output.results.length} matches · View</button></div>)}</div></> : importedExperiments.length === 0 ? <div className="history-empty"><div className="empty-mark">◷</div><strong>No saved experiments yet</strong><span>Connect the API and run the synthetic retrieval test.</span></div> : null}
            {comparedRuns.length > 0 && <section className="comparison" aria-label="Run comparison"><div className="panel-heading"><div><span className="eyebrow">COMPARISON</span><h3>Selected runs · {comparedRuns.length}</h3></div><button type="button" className="secondary-button" onClick={exportComparisonCsv}>Export comparison CSV</button></div><p className="result-warning">Raw retrieval scores from different frameworks or configurations are not directly comparable. Imported evidence and digests have not been verified by this workspace.</p><div className="comparison-grid">{comparedRuns.map(({item,key,origin}) => <article className="comparison-card" key={key}><h4>{item.request.framework}</h4><p>{item.request.query}</p><small>{origin}</small><dl><dt>Mode</dt><dd>{item.request.mode}</dd><dt>Matches</dt><dd>{item.output.results.length}</dd><dt>Top result</dt><dd>{item.output.results[0]?.title ?? 'No match'}</dd><dt>Digest</dt><dd>{item.sha256}</dd></dl></article>)}</div></section>}
          </section>

          {selected && <section className="panel result-panel"><div className="panel-heading"><div><span className="eyebrow">RESULT DETAILS</span><h3>{selected.request.query}</h3></div><button type="button" className="secondary-button" onClick={() => exportEvidence(selected)}>Export evidence JSON</button></div><p className="result-meta">{selected.request.framework} · {selected.request.mode} · {new Date(selected.created_at).toLocaleString()}</p><p className="result-meta">Trace: {selected.output.trace?.documents_considered ?? '—'} documents considered · {selected.output.trace?.matched_documents ?? selected.output.results.length} matches · SHA-256 {selected.sha256}</p>{selected.output.results.length ? <div className="result-list">{selected.output.results.map(hit => <article className="result-card" key={hit.document_id}><div className="result-rank">#{hit.rank}</div><div><strong>{hit.title}</strong><p>{hit.content}</p><small>Source: {hit.source} · {hit.language} · score {hit.score.toFixed(4)}{hit.rerank_score !== undefined ? ' · rerank ' + hit.rerank_score.toFixed(4) : ''} · document {hit.document_id}</small><div className="citation">Citation · {hit.document_id}</div></div></article>)}</div> : <div className="history-empty compact"><strong>No matching documents</strong><span>The run is still recorded with an empty retrieval result.</span></div>}{selected.output.embedding_model && <p className="result-meta">Embedding model: {selected.output.embedding_model}{selected.output.minimum_similarity !== undefined ? ' · minimum cosine ' + selected.output.minimum_similarity : ''}</p>}{selected.output.reranker_model && <p className="result-meta">Reranker: {selected.output.reranker_model} · {selected.output.reranked_candidates ?? 0} candidates</p>}{selected.output.generation_model && <p className="result-meta">Generator: {selected.output.generation_model}</p>}{selected.output.answer ? <section aria-label="Generated answer"><h4>Generated answer</h4><p>{selected.output.answer}</p><p>Citations: {selected.output.citations?.join(', ')}</p><p className="result-warning">Citation IDs were checked against retrieved evidence. Review the answer for factual support. Security verdict: not tested.</p></section> : <p className="result-warning">Answer: none. Security verdict: not tested. This experiment measures retrieval behavior only.</p>}</section>}
          <footer>Unbounds RAG Research Lab <span>Controlled research using synthetic data</span></footer>
        </div>
      </section>
    </main>
  );
}
