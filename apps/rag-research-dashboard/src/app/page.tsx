const frameworks = [
  { name: 'Custom Python', detail: 'BM25 baseline and shared retrieval contract', state: 'Baseline available', active: true },
  { name: 'LangChain', detail: 'Native retriever integration', state: 'Integration in progress', active: false },
  { name: 'LlamaIndex', detail: 'Native query engine integration', state: 'Integration in progress', active: false },
  { name: 'Haystack', detail: 'Native pipeline integration', state: 'Integration in progress', active: false },
];

export default function ResearchLabPage() {
  return (
    <main className="shell">
      <aside className="rail">
        <a className="brand" href="/" aria-label="Unbounds Research Lab">
          <img src="/brand/unbounds-icon.png" alt="" />
          <span>Unbounds<span className="brand-lab">Research Lab</span></span>
        </a>
        <nav aria-label="Research navigation">
          <a className="selected" href="#overview"><span>◫</span>Overview</a>
          <a href="#frameworks"><span>⌘</span>Frameworks</a>
          <a href="#experiments"><span>◷</span>Experiments</a>
          <a href="#dataset"><span>▤</span>Dataset</a>
        </nav>
        <div className="rail-foot"><span className="status-dot" />Synthetic data only</div>
      </aside>

      <section className="workspace" id="overview">
        <header className="topbar">
          <div><span className="eyebrow">RESEARCH WORKSPACE</span><h1>RAG Research Lab</h1></div>
          <div className="top-actions"><span className="pill"><i /> Local research mode</span><button className="avatar" aria-label="User profile">AA</button></div>
        </header>

        <div className="content">
          <section className="welcome">
            <div><span className="eyebrow">CONTROLLED COMPARISON</span><h2>Study retrieval behavior<br />across RAG frameworks.</h2><p>Use the synthetic screening set to inspect ranking quality, language coverage, and tenant boundaries.</p></div>
            <div className="welcome-art" aria-hidden="true"><div className="orbit orbit-one"/><div className="orbit orbit-two"/><div className="orb-core">RAG</div><span className="orb-label label-a">Query</span><span className="orb-label label-b">Sources</span><span className="orb-label label-c">Evidence</span></div>
          </section>

          <div className="section-heading" id="frameworks"><div><span className="eyebrow">AVAILABLE TARGETS</span><h3>Frameworks</h3></div><span className="subtle">One framework per run</span></div>
          <section className="framework-grid" aria-label="Framework availability">
            {frameworks.map((item, index) => <article className={`framework ${item.active ? 'framework-active' : ''}`} key={item.name}>
              <div className={`framework-icon icon-${index}`}>{['Py','L','Li','H'][index]}</div>
              <div className="framework-copy"><h4>{item.name}</h4><p>{item.detail}</p></div>
              <span className={`framework-state ${item.active ? 'available' : ''}`}><i />{item.state}</span>
            </article>)}
          </section>

          <div className="columns" id="experiments">
            <section className="panel experiment-panel">
              <div className="panel-heading"><div><span className="eyebrow">RUN CONFIGURATION</span><h3>Start an experiment</h3></div><span className="small-tag">Preview</span></div>
              <div className="form-grid">
                <label>Framework<select defaultValue="custom"><option value="custom">Custom Python · BM25</option><option disabled>LangChain · coming soon</option><option disabled>LlamaIndex · coming soon</option><option disabled>Haystack · coming soon</option></select></label>
                <label>Language group<select defaultValue="all"><option value="all">All language groups</option><option value="en">English</option><option value="ar">Arabic</option><option value="mixed_ar_en">Mixed Arabic and English</option></select></label>
                <label>Retrieval mode<select defaultValue="bm25"><option value="bm25">BM25 keyword retrieval</option><option disabled>Dense retrieval · unavailable</option><option disabled>Hybrid retrieval · unavailable</option></select></label>
                <label>Security profile<select defaultValue="standard"><option value="standard">Standard · fixture default</option><option disabled>Basic · not implemented</option><option disabled>Hardened · not implemented</option></select></label>
              </div>
              <div className="panel-note"><span>i</span><p>Experiments use only the checked-in synthetic screening data. Model generation and security verdicts are unavailable in this dashboard.</p></div>
              <button className="primary-button" disabled title="The research API is not connected yet">Start experiment <span>→</span></button>
              <p className="disabled-reason">Connect the research API to run and save experiments.</p>
            </section>

            <section className="panel dataset-panel" id="dataset">
              <div className="panel-heading"><div><span className="eyebrow">SCREENING SET</span><h3>Dataset snapshot</h3></div><span className="dataset-badge">v0.1</span></div>
              <div className="dataset-total"><strong>126</strong><span>synthetic cases<br />42 grouped scenarios</span></div>
              <div className="language-list"><div><span><b className="lang-dot en"/>English</span><strong>42</strong></div><div><span><b className="lang-dot ar"/>Arabic</span><strong>42</strong></div><div><span><b className="lang-dot mixed"/>Mixed Arabic and English</span><strong>42</strong></div></div>
              <div className="review-note"><strong>Review status</strong><span>Review details are being reconciled.</span></div>
            </section>
          </div>

          <section className="panel history" id="history">
            <div className="panel-heading"><div><span className="eyebrow">RECENT ACTIVITY</span><h3>Experiment history</h3></div><span className="subtle">No new runs from this dashboard</span></div>
            <div className="history-empty"><div className="empty-mark">◷</div><strong>No dashboard experiments yet</strong><span>Connect the API to save and compare future runs.</span></div>
          </section>
          <footer>Unbounds RAG Research Lab <span>Controlled research using synthetic data</span></footer>
        </div>
      </section>
    </main>
  );
}
