import { useState } from 'react';
import {
  AlertTriangle, CheckCircle2, FileText, FolderKanban, LockKeyhole,
  Milestone, Plus, Send, ShieldCheck, Upload, X,
} from 'lucide-react';

const references = [
  {
    id: 'r1',
    title: 'A Framework for Verifiable Institutional Data',
    type: 'Journal article',
    authors: 'K. Mensah; A. Osei',
    year: '2025',
    journal: 'Journal of Institutional Systems',
    doi: '10.0000/schaid.2025.1',
    state: 'Confirmed',
  },
  {
    id: 'r2',
    title: 'Academic Scheduling under Resource Constraints',
    type: 'Conference paper',
    authors: 'E. Darko',
    year: '',
    journal: '',
    doi: '',
    state: 'Unconfirmed',
  },
];

export default function Research() {
  const [tab, setTab] = useState<'overview' | 'library' | 'references' | 'review'>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [style, setStyle] = useState('APA');
  const [notice, setNotice] = useState('');

  function generateBibliography() {
    const missing = references.filter((reference) => !reference.year).length;
    setNotice(missing
      ? 'Generation blocked: “Academic Scheduling under Resource Constraints” is missing required field: year.'
      : 'Bibliography generated from stored values only.');
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Private project workspace</p><h1>Research workspace</h1></div>
        <button className="foundation-primary" type="button" onClick={() => setModalOpen(true)}><Plus size={15} /> New project</button>
      </header>

      <nav className="foundation-toolbar" aria-label="Research views">
        {([
          ['overview', 'Project overview'],
          ['library', 'Paper library'],
          ['references', 'References'],
          ['review', 'Supervisor review'],
        ] as const).map(([id, label]) => (
          <button key={id} type="button" className={tab === id ? 'foundation-primary' : 'foundation-secondary'} onClick={() => setTab(id)}>{label}</button>
        ))}
      </nav>

      {tab === 'overview' && (
        <>
          <section className="overview-metrics" aria-label="Project progress">
            {[
              ['Approved milestones', '2 of 5', '40% complete', <Milestone size={17} />],
              ['Open tasks', '8', '3 due this week', <FolderKanban size={17} />],
              ['Papers', '6', '1 waiting for scan', <FileText size={17} />],
              ['Team access', 'Owner', 'Project members only', <ShieldCheck size={17} />],
            ].map(([label, value, detail, icon]) => (
              <article className="overview-metric" key={label as string}>
                <div className="overview-metric-heading"><span>{label as string}</span><span className="overview-metric-icon">{icon}</span></div>
                <strong className="overview-metric-value">{value as string}</strong>
                <div className="overview-metric-detail"><span>{detail as string}</span></div>
              </article>
            ))}
          </section>
          <section style={{ display: 'grid', gridTemplateColumns: '1.4fr 1fr', gap: 16, marginTop: 16 }}>
            <article className="foundation-panel">
              <div className="overview-panel-heading"><div><p className="overview-eyebrow">Project milestone</p><h2>Literature verification</h2></div><span className="status-badge status-active">On track</span></div>
              <div style={{ display: 'grid', gap: 10, padding: 16 }}>
                {[
                  ['Literature search', 'Approved'],
                  ['Reference verification', 'In review'],
                  ['Methodology draft', 'Open'],
                ].map(([title, status]) => (
                  <div key={title} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                    <strong style={{ color: 'var(--text-primary)', fontSize: 12 }}>{title}</strong>
                    <span className={`status-badge status-${status === 'Approved' ? 'active' : 'pending'}`}>{status}</span>
                  </div>
                ))}
              </div>
            </article>
            <article className="foundation-panel">
              <div className="overview-panel-heading"><div><p className="overview-eyebrow">Privacy boundary</p><h2>Project access</h2></div><LockKeyhole size={16} /></div>
              <div style={{ display: 'grid', gap: 12, padding: 16, color: 'var(--text-secondary)', fontSize: 12 }}>
                <p><strong style={{ color: 'var(--text-primary)' }}>Members:</strong> Zara Ibrahim, Efua Darko</p>
                <p><strong style={{ color: 'var(--text-primary)' }}>Supervision:</strong> Prof. Kweku Mensah · active until 30 Jun 2027</p>
                <p><strong style={{ color: 'var(--text-primary)' }}>Restricted:</strong> private notes, files, and references</p>
              </div>
            </article>
          </section>
        </>
      )}

      {tab === 'library' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1fr 120px 100px' }}><span>Paper</span><span>Version</span><span>Scan state</span><span /></div>
          {[
            ['Institutional verification model.pdf', 'Version 3', 'Available'],
            ['Resource scheduling survey.pdf', 'Version 2', 'In review'],
            ['Research methodology.pdf', 'Version 1', 'Quarantined'],
          ].map(([name, version, state]) => (
            <article className="institution-row" key={name} style={{ gridTemplateColumns: '2fr 1fr 120px 100px' }}>
              <div className="institution-name"><span><FileText size={16} /></span><div><strong>{name}</strong><small>Added to project library</small></div></div>
              <span>{version}</span><span className={`status-badge status-${state === 'Available' ? 'active' : state === 'In review' ? 'pending' : 'suspended'}`}>{state}</span>
              <button type="button" className="foundation-secondary" disabled={state !== 'Available'}><Upload size={13} />Open</button>
            </article>
          ))}
        </section>
      )}

      {tab === 'references' && (
        <section style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 16 }}>
          <article className="foundation-panel" style={{ overflow: 'hidden' }}>
            <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1fr 100px' }}><span>Reference</span><span>Type</span><span>State</span></div>
            {references.map((reference) => (
              <article className="institution-row" key={reference.id} style={{ gridTemplateColumns: '2fr 1fr 100px' }}>
                <div><strong style={{ color: 'var(--text-primary)' }}>{reference.title}</strong><small style={{ display: 'block', color: 'var(--text-muted)' }}>{reference.authors || 'Authors missing'} · {reference.year || 'Year missing'}</small></div>
                <span>{reference.type}</span>
                <span className={`status-badge status-${reference.state === 'Confirmed' ? 'active' : 'pending'}`}>{reference.state}</span>
              </article>
            ))}
          </article>
          <article className="foundation-panel" style={{ padding: 16 }}>
            <p className="overview-eyebrow">Stored-data citation</p>
            <h2 style={{ color: 'var(--text-primary)', fontSize: 16 }}>Bibliography preview</h2>
            <label style={{ display: 'grid', gap: 7, margin: '14px 0' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Citation style</span>
              <select value={style} onChange={(event) => setStyle(event.target.value)} style={{ height: 40, border: '1px solid var(--border-medium)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px' }}>
                {['APA', 'MLA', 'Chicago', 'Harvard', 'IEEE'].map((option) => <option key={option}>{option}</option>)}
              </select>
            </label>
            {notice && (
              <div className="auth-notice" role="alert" style={{ borderColor: 'rgba(245,158,11,.25)', background: 'var(--amber-glow)', color: 'var(--amber-400)' }}>
                <AlertTriangle size={15} />{notice}
              </div>
            )}
            <button type="button" className="foundation-primary" onClick={generateBibliography}><Send size={14} />Generate {style} bibliography</button>
          </article>
        </section>
      )}

      {tab === 'review' && (
        <section className="foundation-panel" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, padding: 16 }}>
          <article style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
            <p className="overview-eyebrow">Version 2 review</p>
            <h2 style={{ color: 'var(--text-primary)', fontSize: 16 }}>Resource scheduling survey.pdf</h2>
            <p style={{ margin: '10px 0', color: 'var(--text-secondary)', fontSize: 12 }}>Review feedback is attached to this exact paper version.</p>
            <textarea defaultValue="Clarify the institution's conflict threshold and cite the scheduling dataset." style={{ width: '100%', minHeight: 100, resize: 'vertical', padding: 10, border: '1px solid var(--border-medium)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }} />
            <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
              <button type="button" className="foundation-primary"><CheckCircle2 size={14} />Approve</button>
              <button type="button" className="foundation-secondary"><AlertTriangle size={14} />Request changes</button>
            </div>
          </article>
          <article style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
            <p className="overview-eyebrow">Review history</p>
            {[
              ['Version 2', 'Changes requested', 'Prof. Mensah · 14 Dec'],
              ['Version 1', 'Revisions completed', 'Zara Ibrahim · 08 Dec'],
            ].map(([version, outcome, actor]) => (
              <div key={version} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                <div><strong style={{ display: 'block', color: 'var(--text-primary)', fontSize: 12 }}>{version}</strong><small style={{ color: 'var(--text-muted)' }}>{actor}</small></div>
                <span className="status-badge status-pending">{outcome}</span>
              </div>
            ))}
          </article>
        </section>
      )}

      {modalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModalOpen(false)}>
          <form className="foundation-modal" onSubmit={(event) => { event.preventDefault(); setModalOpen(false); }} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Project workspace</p><h2>Create research project</h2></div><button type="button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Project title</span><input required placeholder="Project title" /></label>
            <label><span>Description</span><textarea required style={{ minHeight: 90, resize: 'vertical', padding: 10, border: '1px solid var(--border-medium)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }} /></label>
            <label><span>Initial supervisor</span><select><option>Prof. Kweku Mensah</option></select></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Create project</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
