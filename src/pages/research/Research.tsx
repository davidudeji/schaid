import { useEffect, useState } from 'react';
import {
  AlertTriangle, CheckCircle2, FileText, FolderKanban, LockKeyhole,
  Milestone, Plus, Send, ShieldCheck, StickyNote, Upload, Users, X,
} from 'lucide-react';
import { apiFetch, ApiClientError, getStoredToken } from '../../lib/api';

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

interface ResearchProject {
  id: string;
  title: string;
  description?: string;
  status: 'DRAFT' | 'ACTIVE' | 'ON_HOLD' | 'COMPLETED' | 'ARCHIVED';
  members: Array<{ membershipId: string; role: 'OWNER' | 'CONTRIBUTOR' | 'VIEWER' }>;
  supervisors: Array<{ membershipId: string; startsAt: string; endsAt?: string }>;
  milestones: Array<{ id: string; title: string; dueDate: string; status: string; reviewComment?: string }>;
  tasks: Array<{ id: string; title: string; status: string }>;
  papers: Array<{ id: string; title: string; readingStatus: string }>;
  notes: Array<{ id: string; title: string; content: string; isPrivate: boolean; version: number; updatedAt: string }>;
  references: Array<{
    id: string;
    refType: string;
    title: string;
    authors: string[];
    year?: number | null;
    containerTitle?: string | null;
    doi?: string | null;
    verificationState: 'UNCONFIRMED' | 'CONFIRMED' | 'IMPORTED';
  }>;
}

export default function Research() {
  const [tab, setTab] = useState<'overview' | 'library' | 'references' | 'notes' | 'team' | 'review'>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [style, setStyle] = useState('APA');
  const [notice, setNotice] = useState('');
  const [project, setProject] = useState<ResearchProject | null>(null);

  useEffect(() => {
    if (!getStoredToken()) return;
    let cancelled = false;
    apiFetch<{ items: ResearchProject[] }>('/research/projects')
      .then(async ({ items }) => {
        if (cancelled) return;
        if (items.length > 0) {
          const detail = await apiFetch<{ project: ResearchProject }>(`/research/projects/${items[0].id}`);
          if (!cancelled) setProject(detail.project);
        }
      })
      .catch((error) => {
        if (!cancelled && error instanceof ApiClientError) setNotice(error.message);
      });
    return () => { cancelled = true; };
  }, []);

  async function generateBibliography() {
    if (!project || !getStoredToken()) {
      const missing = references.filter((reference) => !reference.year).length;
      setNotice(missing
        ? 'Generation blocked: “Academic Scheduling under Resource Constraints” is missing required field: year.'
        : 'Bibliography generated from stored values only.');
      return;
    }
    try {
      const result = await apiFetch<{ entries: Array<{ text: string }> }>(
        `/research/projects/${project.id}/bibliography`,
        { method: 'POST', body: JSON.stringify({ style }) },
      );
      setNotice(result.entries.map((entry) => entry.text).join('\n'));
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
  }

  async function createProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const description = String(form.get('description') ?? '').trim();
    if (!title) return;
    if (!getStoredToken()) {
      setNotice('Sign in to create a research project.');
      return;
    }
    try {
      const result = await apiFetch<{ project: ResearchProject }>('/research/projects', {
        method: 'POST',
        body: JSON.stringify({ title, description }),
      });
      setProject(result.project);
      setModalOpen(false);
      setNotice(`Project "${title}" created.`);
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
  }

  async function createNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const form = new FormData(event.currentTarget);
    const title = String(form.get('title') ?? '').trim();
    const content = String(form.get('content') ?? '').trim();
    const isPrivate = form.get('isPrivate') === 'on';
    try {
      const result = await apiFetch<{ note: ResearchProject['notes'][number] }>(
        `/research/projects/${project.id}/notes`,
        { method: 'POST', body: JSON.stringify({ title, content, isPrivate }) },
      );
      setProject((current) => current ? { ...current, notes: [result.note, ...current.notes] } : current);
      setNotice('Research note saved.');
      event.currentTarget.reset();
    } catch (error) {
      if (error instanceof ApiClientError) setNotice(error.message);
    }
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
          ['notes', 'Research notes'],
          ['team', 'Team & supervisor'],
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
            {(project?.references ?? references).map((reference) => (
              <article className="institution-row" key={reference.id} style={{ gridTemplateColumns: '2fr 1fr 100px' }}>
                <div><strong style={{ color: 'var(--text-primary)' }}>{reference.title}</strong><small style={{ display: 'block', color: 'var(--text-muted)' }}>{Array.isArray(reference.authors) ? reference.authors.join('; ') : (reference.authors || 'Authors missing')} · {reference.year || 'Year missing'}</small></div>
                <span>{'refType' in reference ? reference.refType : reference.type}</span>
                <span className={`status-badge status-${('verificationState' in reference ? reference.verificationState === 'CONFIRMED' : reference.state === 'Confirmed') ? 'active' : 'pending'}`}>
                  {'verificationState' in reference ? reference.verificationState : reference.state}
                </span>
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

      {tab === 'notes' && (
        <section style={{ display: 'grid', gridTemplateColumns: 'minmax(280px, 0.8fr) minmax(320px, 1.2fr)', gap: 16 }}>
          <form className="foundation-panel" onSubmit={createNote} style={{ padding: 16, display: 'grid', gap: 10, alignContent: 'start' }}>
            <h2 style={{ margin: 0, fontSize: 15 }}><StickyNote size={15} style={{ verticalAlign: 'middle', marginRight: 6 }} />Add research note</h2>
            <input name="title" required placeholder="Note title" style={{ height: 38, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 12px' }} />
            <textarea name="content" required placeholder="Capture findings, excerpts, or next actions..." style={{ minHeight: 150, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: 12, resize: 'vertical' }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13 }}>
              <input name="isPrivate" type="checkbox" defaultChecked /> Private personal note
            </label>
            <button type="submit" className="foundation-primary"><StickyNote size={14} />Save note</button>
          </form>
          <div className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 10 }}>
            {(project?.notes ?? []).length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No research notes yet.</p>
            ) : (project?.notes ?? []).map((note) => (
              <article key={note.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{note.title}</strong>
                  <span className="status-badge status-pending">{note.isPrivate ? 'Private' : 'Shared'}</span>
                </div>
                <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', whiteSpace: 'pre-wrap', fontSize: 13 }}>{note.content}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {tab === 'team' && (
        <section className="foundation-panel" style={{ padding: 16, display: 'grid', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center' }}>
            <div>
              <p className="overview-eyebrow">Project access</p>
              <h2 style={{ margin: 0, fontSize: 16 }}>{project?.title ?? 'Research project'}</h2>
            </div>
            <Users size={18} style={{ color: 'var(--text-muted)' }} />
          </div>
          {(project?.members ?? []).map((member) => (
            <article key={member.membershipId} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <strong style={{ fontSize: 13 }}>{member.membershipId}</strong>
              <span className={`status-badge status-${member.role === 'OWNER' ? 'active' : 'pending'}`}>{member.role}</span>
            </article>
          ))}
          <article style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
            <strong style={{ display: 'block', fontSize: 13, marginBottom: 8 }}>Active supervisors</strong>
            {(project?.supervisors ?? []).length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No supervisor assigned.</p>
            ) : (project?.supervisors ?? []).map((supervisor) => (
              <p key={supervisor.membershipId} style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 13 }}>{supervisor.membershipId} · active since {new Date(supervisor.startsAt).toLocaleDateString()}</p>
            ))}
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
          <form className="foundation-modal" onSubmit={createProject} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Project workspace</p><h2>Create research project</h2></div><button type="button" onClick={() => setModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Project title</span><input name="title" required placeholder="Project title" /></label>
            <label><span>Description</span><textarea name="description" required style={{ minHeight: 90, resize: 'vertical', padding: 10, border: '1px solid var(--border-medium)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }} /></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Create project</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
