import React, { useEffect, useRef, useState } from 'react'

const NOTICE = 'INVESTIGATIVE LEAD — NOT PROOF. LeakTrace suggests which centre\'s printed copy a photo came from. It does not show who leaked it, and a retyped paper carries no fingerprint.'

function Icon({ name, size = 20 }) {
  const paths = {
    shield: <><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/></>,
    upload: <><path d="M12 16V4"/><path d="m7 9 5-5 5 5"/><path d="M20 15v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-4"/></>,
    document: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/><path d="M8 13h8M8 17h6"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,
    key: <><circle cx="7.5" cy="15.5" r="5.5"/><path d="m12 11 8-8m-3 3 3 3m-6 0 3 3"/></>,
    search: <><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></>,
    file: <><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6"/></>,
    check: <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>,
    alert: <><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16h.01"/></>,
    download: <><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></>,
    image: <><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></>,
    arrow: <><path d="M5 12h14M13 6l6 6-6 6"/></>
  }
  return <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}

function UploadField({ id, title, hint, accept, file, onChange, icon = 'upload' }) {
  return <div className="field">
    <label htmlFor={id}>{title}</label>
    <div className={`upload-zone ${file ? 'has-file' : ''}`}>
      <input id={id} type="file" accept={accept} onChange={e => onChange(e.target.files[0] || null)} />
      <div className="upload-icon"><Icon name={file ? 'check' : icon} /></div>
      <div className="upload-copy">
        <strong>{file ? file.name : 'Choose a file'}</strong>
        <span>{file ? `${(file.size / 1024).toFixed(1)} KB · Click to replace` : hint}</span>
      </div>
      {!file && <Icon name="upload" size={18} />}
    </div>
  </div>
}

function Prepare() {
  const [paper, setPaper] = useState(null), [centres, setCentres] = useState(null)
  const [key, setKey] = useState(''), [lang, setLang] = useState('en'), [delta, setDelta] = useState(0.30), [eps, setEps] = useState(0.30)
  const [job, setJob] = useState(null), [status, setStatus] = useState(null), [err, setErr] = useState('')
  const timer = useRef(null)
  useEffect(() => () => clearInterval(timer.current), [])

  async function start() {
    setErr(''); setStatus(null)
    const fd = new FormData()
    fd.append('paper', paper); fd.append('centres', centres); fd.append('key', key); fd.append('lang', lang); fd.append('delta', delta); fd.append('eps', eps)
    try {
      const r = await fetch('/api/prepare', { method: 'POST', body: fd })
      if (!r.ok) { setErr((await r.json()).detail || 'Unable to prepare this paper'); return }
      const j = await r.json(); setJob(j.case_id)
      timer.current = setInterval(async () => {
        const s = await (await fetch('/api/prepare/' + j.case_id)).json(); setStatus(s)
        if (s.state !== 'running') clearInterval(timer.current)
      }, 1500)
    } catch (e) { setErr('Could not connect to the LeakTrace API.') }
  }

  const pct = status ? Math.round(100 * status.done / Math.max(1, status.total)) : 0
  const ready = paper && centres && key.length >= 12

  return <div className="page-content">
    <div className="page-heading">
      <div>
        <span className="eyebrow">Preparation workspace</span>
        <h2>Create fingerprinted copies</h2>
        <p>Upload a source paper and centre list to generate a unique, traceable PDF for every centre.</p>
      </div>
      <div className="step-indicator"><span>1</span> Prepare <div className="step-line" /><span className="muted-step">2</span> Investigate</div>
    </div>

    <div className="prep-grid">
      <section className="form-panel">
        <div className="section-heading"><span className="section-number">01</span><div><h3>Source documents</h3><p>Add the paper and centres that belong to this case.</p></div></div>
        <UploadField id="paper" title="Master paper" hint="JSON or TXT · Maximum source file size 10 MB" accept=".json,.txt" file={paper} onChange={setPaper} icon="document" />
        <UploadField id="centres" title="Centre list" hint="CSV or TXT · One centre ID per line" accept=".csv,.txt" file={centres} onChange={setCentres} icon="users" />

        <div className="section-heading split-heading"><span className="section-number">02</span><div><h3>Security & language</h3><p>Configure how each copy will be marked.</p></div></div>
        <div className="field">
          <label htmlFor="secret-key">Secret key</label>
          <div className="input-wrap"><Icon name="key" size={18} /><input id="secret-key" type="password" placeholder="Enter at least 12 characters" value={key} onChange={e => setKey(e.target.value)} /></div>
          <div className="field-meta"><span>Used for this case only</span><span className={key.length >= 12 ? 'valid-text' : ''}>{key.length}/12 minimum</span></div>
        </div>
        <div className="field">
          <label htmlFor="language">Document language</label>
          <select id="language" value={lang} onChange={e => setLang(e.target.value)}><option value="en">English</option><option value="hi">Hindi (Devanagari)</option></select>
        </div>

        <div className="section-heading split-heading"><span className="section-number">03</span><div><h3>Fingerprint strength</h3><p>Balance invisibility against resistance to image degradation.</p></div></div>
        <div className="offset-grid">
          <div className="field"><label htmlFor="delta">Word-gap offset <b>δ</b></label><div className="number-wrap"><input id="delta" type="number" step="0.05" min="0.05" max="1.5" value={delta} onChange={e => setDelta(e.target.value)} /><span>pt</span></div></div>
          <div className="field"><label htmlFor="eps">Line offset <b>ε</b></label><div className="number-wrap"><input id="eps" type="number" step="0.05" min="0.05" max="1.5" value={eps} onChange={e => setEps(e.target.value)} /><span>pt</span></div></div>
        </div>
        <div className="info-note"><Icon name="shield" size={17} /><span>Larger offsets survive poorer photos but may be more noticeable. The default is provisional until a human reader study is completed.</span></div>
        {err && <div className="error-note"><Icon name="alert" size={17} />{err}</div>}
        <button className="primary-button" disabled={!ready} onClick={start}>Generate fingerprinted copies <Icon name="arrow" size={18} /></button>
      </section>

      <aside className="side-panel">
        <div className="case-preview">
          <div className="preview-header"><span>Job summary</span><span className={job ? 'status-dot online' : 'status-dot'}>{job ? 'Active' : 'Ready'}</span></div>
          <div className="summary-list">
            <div><span>Master paper</span><strong>{paper ? paper.name : 'Not selected'}</strong></div>
            <div><span>Centre list</span><strong>{centres ? centres.name : 'Not selected'}</strong></div>
            <div><span>Language</span><strong>{lang === 'en' ? 'English' : 'Hindi'}</strong></div>
            <div><span>Secret key</span><strong>{key.length >= 12 ? 'Configured securely' : 'Required'}</strong></div>
          </div>
        </div>

        {job ? <div className="progress-card">
          <div className="progress-title"><div><span>Case {job}</span><strong>{status?.state === 'done' ? 'Complete' : status?.state === 'error' ? 'Failed' : 'Processing'}</strong></div><b>{pct}%</b></div>
          <div className="progress-track"><div style={{ width: pct + '%' }} /></div>
          <p>{status ? `${status.done} / ${status.total} copies · ${status.state}` : 'Starting preparation…'}</p>
          {status?.state === 'done' && <a className="download-button" href={`/api/prepare/${job}/zip`}><Icon name="download" /> Download all copies</a>}
          {status?.state === 'error' && <p className="error-text">{status.error}</p>}
        </div> : <div className="process-card">
          <h3>What happens next</h3>
          <ol><li><span>1</span><div><strong>Prepare</strong><p>The master is typeset and measured.</p></div></li><li><span>2</span><div><strong>Fingerprint</strong><p>A unique invisible pattern is added.</p></div></li><li><span>3</span><div><strong>Export</strong><p>One PDF is created per centre.</p></div></li></ol>
        </div>}
      </aside>
    </div>
  </div>
}

function Investigate() {
  const [cases, setCases] = useState([]), [caseId, setCaseId] = useState(''), [key, setKey] = useState(''), [photo, setPhoto] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(''), [busy, setBusy] = useState(false), [out, setOut] = useState(null), [err, setErr] = useState('')
  const [question, setQuestion] = useState(''), [chat, setChat] = useState([]), [chatBusy, setChatBusy] = useState(false), [reportBusy, setReportBusy] = useState(false)

  useEffect(() => {
    fetch('/api/cases').then(r => r.json()).then(c => { setCases(c); if (c[0]) setCaseId(c[0].case_id) }).catch(() => {})
  }, [])

  function choosePhoto(file) {
    setPhoto(file)
    if (file) setPhotoPreview(URL.createObjectURL(file)); else setPhotoPreview('')
  }

  async function run() {
    setBusy(true); setErr(''); setOut(null)
    const fd = new FormData(); fd.append('photo', photo); fd.append('case_id', caseId); fd.append('key', key)
    try {
      const r = await fetch('/api/decode', { method: 'POST', body: fd })
      if (!r.ok) throw new Error((await r.json()).detail)
      setOut(await r.json())
    } catch (e) { setErr(e.message || 'The photo could not be analysed.') }
    setBusy(false)
  }

  const r = out && out.result
  const selectedCase = cases.find(c => c.case_id === caseId)

  return <div className="page-content">
    <div className="page-heading">
      <div><span className="eyebrow">Investigation workspace</span><h2>Analyse a captured paper</h2><p>Compare a photographed copy against the fingerprint records for a selected case.</p></div>
      <div className="step-indicator"><span className="muted-step">1</span> Prepare <div className="step-line" /><span>2</span> Investigate</div>
    </div>

    <div className="investigate-grid">
      <section className="form-panel investigation-form">
        <div className="section-heading"><span className="section-number">01</span><div><h3>Case details</h3><p>Select the case and enter its secret key.</p></div></div>
        <div className="field"><label htmlFor="case">Active case</label><select id="case" value={caseId} onChange={e => setCaseId(e.target.value)}><option value="">Select a case</option>{cases.map(c => <option key={c.case_id} value={c.case_id}>{c.case_id} — {c.title} ({c.n_centres} centres)</option>)}</select></div>
        {selectedCase && <div className="case-facts"><span><b>{selectedCase.n_centres}</b> centres</span><span><b>{selectedCase.lang === 'en' ? 'English' : 'Hindi'}</b> language</span></div>}
        <div className="field"><label htmlFor="investigate-key">Secret key</label><div className="input-wrap"><Icon name="key" size={18} /><input id="investigate-key" type="password" placeholder="Enter the case secret key" value={key} onChange={e => setKey(e.target.value)} /></div></div>

        <div className="section-heading split-heading"><span className="section-number">02</span><div><h3>Evidence photo</h3><p>Upload a clear image of the paper in question.</p></div></div>
        <div className={`photo-drop ${photoPreview ? 'has-preview' : ''}`}>
          <input type="file" accept="image/*" onChange={e => choosePhoto(e.target.files[0] || null)} />
          {photoPreview ? <><img src={photoPreview} alt="Evidence preview" /><div className="preview-overlay"><Icon name="check" /><span>{photo.name}</span><small>Click to replace</small></div></> : <><div className="upload-icon large"><Icon name="image" size={26} /></div><strong>Drop or choose an evidence photo</strong><span>JPEG or PNG · any crop or orientation</span></>}
        </div>
        {err && <div className="error-note"><Icon name="alert" size={17} />{err}</div>}
        <button className="primary-button" disabled={!photo || !caseId || !key || busy} onClick={run}>{busy ? <><span className="spinner" /> Analysing fingerprint…</> : <>Analyse photo <Icon name="search" size={18} /></>}</button>
      </section>

      <aside className="results-panel">
        {!r ? <div className="empty-results"><div className="empty-orbit"><Icon name="search" size={28} /></div><h3>Analysis results</h3><p>Results will appear here after a photo is analysed.</p></div> : <>
          <div className={`verdict ${r.accept ? 'accepted' : 'rejected'}`}>
            <div className="verdict-icon"><Icon name={r.accept ? 'check' : 'alert'} size={22} /></div>
            <div><span>{r.accept ? 'Fingerprint identified' : 'Fingerprint rejected'}</span><strong>{r.accept ? r.best_centre : 'No valid source'}</strong></div>
          </div>

          {r.accept && <div className="confidence-card"><div><span>Confidence</span><strong>{(100 * (r.confidence || 0)).toFixed(2)}%</strong></div><div className="confidence-track"><div style={{ width: `${Math.min(100, 100 * (r.confidence || 0))}%` }} /></div></div>}

          {!r.accept && <p className="reject-copy">{r.reason}. Nothing should be inferred about any centre from this photo.</p>}

          {r.ranking?.length > 0 && <div className="ranking-card"><div className="ranking-header"><h3>Centre ranking</h3><span>{r.ranking.length} candidates</span></div>
            <div className="ranking-table">{r.ranking.map(([c, t], i) => <div className="ranking-row" key={c}><span className="rank-number">{i + 1}</span><div className="rank-name"><strong>{c}</strong><div className="rank-track"><div style={{ width: `${Math.max(0, Math.min(100, t * 100))}%` }} /></div></div><b>{t.toFixed(3)}</b></div>)}</div>
          </div>}

          {r.ranking?.length > 0 && <div className="metric-grid"><div><span>Family-wise p</span><strong>{r.p_best?.toExponential(2)}</strong></div><div><span>Best z-score</span><strong>{r.z_best?.toFixed(1)}</strong></div><div><span>Runner-up margin</span><strong>{r.margin_z?.toFixed(1)} σ</strong></div></div>}

          {r.accept && r.candidate_centres?.length > 1 && <div className="warning-note"><Icon name="alert" size={17} /><span>Several centres score significantly: {r.candidate_centres.join(', ')}. Treat this as a candidate set.</span></div>}

          {out.overlay && <div className="overlay-card"><div className="overlay-heading"><h3>Spacing analysis</h3><span>{r.n_gaps} gaps · {r.n_lines} lines</span></div><img src={out.overlay} alt="Decoded spacing changes on the evidence photo" /></div>}
          {out.image_quality && <div className="quality-card"><h3>Image quality · {out.image_quality.overall_quality}/100</h3><p>{out.image_quality.dimensions.width} × {out.image_quality.dimensions.height} px · {out.image_quality.suitable_for_fingerprint_decoding ? 'Suitable for decoding' : 'Below recommended decoding quality'}</p><p>{out.image_quality.issues.length ? out.image_quality.issues.join(' · ') : 'No quality issues detected'}</p><small>Preprocessing: {out.preprocessing.operations.join(', ') || 'none applied'}; geometry was preserved.</small></div>}
          {out.collusion && <div className="quality-card"><h3>Mixed-source / tampering screen · {out.collusion.status}</h3><p>{out.collusion.finding}</p><small>{out.collusion.method}</small></div>}
          <div className="assistant-card"><h3>Investigation assistant</h3><p>Ask about the measured results. Answers use this investigation only.</p><div className="chat-messages">{chat.map((m, i) => <p key={i} className={m.role}>{m.text}</p>)}</div><form onSubmit={async e => { e.preventDefault(); if (!question.trim()) return; const q = question; setQuestion(''); setChat([...chat, {role:'user', text:q}]); setChatBusy(true); try { const response = await fetch('/api/investigation/chat', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({question:q, investigation:out})}); const data = await response.json(); setChat(prev => [...prev, {role:'assistant', text:data.answer || data.detail || 'Assistant unavailable.'}]) } catch { setChat(prev => [...prev, {role:'assistant', text:'Assistant service is unavailable.'}]) } finally { setChatBusy(false) } }}><input aria-label="Ask about this investigation" value={question} onChange={e => setQuestion(e.target.value)} placeholder="Why is confidence low?"/><button disabled={chatBusy || !question.trim()}>{chatBusy ? '…' : 'Ask'}</button></form><button className="report-button" disabled={reportBusy} onClick={async () => { setReportBusy(true); try { const fd = new FormData(); fd.append('payload', JSON.stringify({...out, investigation_id:out.investigation_id, explanation:chat.filter(m=>m.role==='assistant').map(m=>m.text).join('\n') || undefined})); if(photo) fd.append('photo', photo); const response = await fetch('/api/investigation/report', {method:'POST', body:fd}); if (!response.ok) throw new Error('Report generation failed'); const url=URL.createObjectURL(await response.blob()); const a=document.createElement('a'); a.href=url; a.download='leaktrace-investigation.pdf'; a.click(); URL.revokeObjectURL(url) } catch { setErr('Could not generate the PDF report.') } finally { setReportBusy(false) } }}>{reportBusy ? 'Generating report…' : 'Download forensic PDF report'}</button></div>
        </>}
      </aside>
    </div>
  </div>
}

export default function App() {
  const [tab, setTab] = useState('prep')
  return <div className="app-shell">
    <header className="topbar">
      <div className="brand"><div className="brand-mark"><Icon name="shield" size={22} /></div><div><strong>LeakTrace</strong><span>Integrity Intelligence</span></div></div>
      <nav className="tabs" aria-label="Main workspace"><button className={tab === 'prep' ? 'active' : ''} onClick={() => setTab('prep')}><Icon name="document" size={17} /> Paper preparation</button><button className={tab === 'inv' ? 'active' : ''} onClick={() => setTab('inv')}><Icon name="search" size={17} /> Investigation</button></nav>
      <div className="environment"><span /> System operational</div>
    </header>

    <div className="notice-bar"><Icon name="shield" size={17} /><p>{NOTICE}</p></div>
    <main>{tab === 'prep' ? <Prepare /> : <Investigate />}</main>
  </div>
}
