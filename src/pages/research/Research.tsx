import { useEffect, useState } from 'react';
import {
  AlertTriangle, FileText, FolderKanban, LockKeyhole,
  Milestone, Plus, Send, ShieldCheck, StickyNote, Upload, Users, X,
} from 'lucide-react';
import { apiFetch, ApiClientError, getStoredToken } from '../../lib/api';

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
    if (!getStoredToken()) {
      setNotice('Sign in to load research projects.');
      return;
    }
    let cancelled = false;
    apiFetch<{ items: ResearchProject[] }>('/research/projects')
      .then(async ({ items }) => {
        if (cancelled) return;
        if (items.length > 0) {
          const detail = await apiFetch<{ project: ResearchProject }>(`/research/projects/${items[0].id}`);
          if (!cancelled) setProject(detail.project);
        } else {
          setNotice('No research projects are available yet.');
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setNotice(error instanceof ApiClientError ? error.message : 'Unable to load research projects.');
        }
      });
    return () => { cancelled = true; };
  }, []);

  async function generateBibliography() {
    if (!project) {
      setNotice('Create or select a research project before generating a bibliography.');
      return;
    }
    try {
      const result = await apiFetch<{ entries: Array<{ text: string }> }>(
        `/research/projects/${project.id}/bibliography`,
        { method: 'POST', body: JSON.stringify({ style }) },
      );
      setNotice(result.entries.map((entry) => entry.text).join('\n'));
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to generate bibliography.');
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
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to create research project.');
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
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to save research note.');
    }
  }

  const approvedMilestones = project?.milestones.filter((milestone) => milestone.status === 'APPROVED').length ?? 0;
  const openTasks = project?.tasks.filter((task) => task.status === 'OPEN').length ?? 0;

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

      {notice && (
        <div className="auth-notice" role="status" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={15} />{notice}
        </div>
      )}

      {tab === 'overview' && (
        project ? (
          <>
            <section className="overview-metrics" aria-label="Project progress">
              {[
                ['Approved milestones', `${approvedMilestones} of ${project.milestones.length}`, project.milestones.length ? `${Math.round((approvedMilestones / project.milestones.length) * 100)}% complete` : 'No milestones yet', <Milestone size={17} />],
                ['Open tasks', String(openTasks), 'Project tasks', <FolderKanban size={17} />],
                ['Papers', String(project.papers.length), 'Project library', <FileText size={17} />],
                ['Team access', String(project.members.length), 'Project members', <ShieldCheck size={17} />],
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
                <div className="overview-panel-heading">
                  <div><p className="overview-eyebrow">Project milestones</p><h2>{project.title}</h2></div>
                  <span className="status-badge status-active">{project.status}</span>
                </div>
                <div style={{ display: 'grid', gap: 10, padding: 16 }}>
                  {project.milestones.length === 0
                    ? <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No milestones have been added.</p>
                    : project.milestones.map((milestone) => (
                        <div key={milestone.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                          <strong style={{ color: 'var(--text-primary)', fontSize: 12 }}>{milestone.title}</strong>
                          <span className="status-badge status-pending">{milestone.status}</span>
                        </div>
                      ))}
                </div>
              </article>
              <article className="foundation-panel">
                <div className="overview-panel-heading"><div><p className="overview-eyebrow">Privacy boundary</p><h2>Project access</h2></div><LockKeyhole size={16} /></div>
                <div style={{ display: 'grid', gap: 12, padding: 16, color: 'var(--text-secondary)', fontSize: 12 }}>
                  <p><strong style={{ color: 'var(--text-primary)' }}>Members:</strong> {project.members.length}</p>
                  <p><strong style={{ color: 'var(--text-primary)' }}>Supervisors:</strong> {project.supervisors.length}</p>
                  <p><strong style={{ color: 'var(--text-primary)' }}>Restricted:</strong> private notes, files, and references</p>
                </div>
              </article>
            </section>
          </>
        ) : (
          <section className="foundation-panel" style={{ padding: 24, textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 8px' }}>No research project selected</h2>
            <p style={{ margin: 0, color: 'var(--text-muted)' }}>Create a research project to view milestones, tasks, and project progress.</p>
          </section>
        )
      )}

      {tab === 'library' && (
        <section className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 120px 100px' }}><span>Paper</span><span>Reading status</span><span /></div>
          {(project?.papers ?? []).map((paper) => (
            <article className="institution-row" key={paper.id} style={{ gridTemplateColumns: '2fr 120px 100px' }}>
              <div className="institution-name"><span><FileText size={16} /></span><div><strong>{paper.title}</strong><small>Project library</small></div></div>
              <span className="status-badge status-pending">{paper.readingStatus}</span>
              <button type="button" className="foundation-secondary" disabled><Upload size={13} />Open</button>
            </article>
          ))}
          {(!project || project.papers.length === 0) && (
            <p style={{ margin: 16, color: 'var(--text-muted)', fontSize: 13 }}>No papers have been added to this project.</p>
          )}
        </section>
      )}

      {tab === 'references' && (
        <section style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 16 }}>
          <article className="foundation-panel" style={{ overflow: 'hidden' }}>
            <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1fr 100px' }}><span>Reference</span><span>Type</span><span>State</span></div>
            {(project?.references ?? []).map((reference) => (
              <article className="institution-row" key={reference.id} style={{ gridTemplateColumns: '2fr 1fr 100px' }}>
                <div><strong style={{ color: 'var(--text-primary)' }}>{reference.title}</strong><small style={{ display: 'block', color: 'var(--text-muted)' }}>{reference.authors.join('; ')} · {reference.year ?? 'Year missing'}</small></div>
                <span>{reference.refType}</span>
                <span className={`status-badge status-${reference.verificationState === 'CONFIRMED' ? 'active' : 'pending'}`}>{reference.verificationState}</span>
              </article>
            ))}
            {(!project || project.references.length === 0) && (
              <p style={{ margin: 16, color: 'var(--text-muted)', fontSize: 13 }}>No references have been added to this project.</p>
            )}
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
            <button type="button" className="foundation-primary" disabled={!project || project.references.length === 0} onClick={generateBibliography}><Send size={14} />Generate {style} bibliography</button>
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
            <button type="submit" className="foundation-primary" disabled={!project}><StickyNote size={14} />Save note</button>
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
          {!project && <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>Create a project to manage its team.</p>}
          {(project?.members ?? []).length === 0 && project && (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No team members have been added.</p>
          )}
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
            <p className="overview-eyebrow">Milestone feedback</p>
            <h2 style={{ color: 'var(--text-primary)', fontSize: 16 }}>{project?.title ?? 'Research project'}</h2>
            {!project && <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>Create a project to view supervisor feedback.</p>}
            {(project?.milestones ?? []).filter((milestone) => milestone.reviewComment).length === 0 && project && (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No review feedback is available.</p>
            )}
            {(project?.milestones ?? []).filter((milestone) => milestone.reviewComment).map((milestone) => (
              <article key={milestone.id} style={{ borderTop: '1px solid var(--border)', paddingTop: 12, marginTop: 12 }}>
                <strong>{milestone.title}</strong>
                <p style={{ margin: '8px 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>{milestone.reviewComment}</p>
              </article>
            ))}
          </article>
          <article style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 16 }}>
            <p className="overview-eyebrow">Milestone status</p>
            {(project?.milestones ?? []).length === 0
              ? <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No milestone history is available.</p>
              : project?.milestones.map((milestone) => (
                  <div key={milestone.id} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '12px 0', borderBottom: '1px solid var(--border)' }}>
                    <div><strong style={{ display: 'block', color: 'var(--text-primary)', fontSize: 12 }}>{milestone.title}</strong><small style={{ color: 'var(--text-muted)' }}>Due {new Date(milestone.dueDate).toLocaleDateString()}</small></div>
                    <span className="status-badge status-pending">{milestone.status}</span>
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
