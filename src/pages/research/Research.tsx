import { useEffect, useState } from 'react';
import {
  AlertTriangle, FileText, FolderKanban, LockKeyhole,
  Milestone, Plus, Send, ShieldCheck, StickyNote, Upload, Users, X, Search, Trash2, Link2,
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
  papers: Array<{
    id: string;
    title: string;
    readingStatus: string;
    versions?: Array<{ id: string; versionNumber: number; fileId: string; checksumSha: string }>;
  }>;
  notes: Array<{ id: string; title: string; content: string; isPrivate: boolean; version: number; updatedAt: string }>;
  references: Array<{
    id: string;
    refType: string;
    title: string;
    authors: string[];
    year?: number | null;
    containerTitle?: string | null;
    doi?: string | null;
    publisher?: string | null;
    url?: string | null;
    volume?: string | null;
    issue?: string | null;
    pages?: string | null;
    verificationState: 'UNCONFIRMED' | 'CONFIRMED' | 'IMPORTED';
    provenance?: {
      sourceProvider: 'MANUAL' | 'ZOTERO';
      externalLibraryId?: string;
      externalItemId?: string;
      importedAt?: string;
      lastSyncedAt?: string;
    };
  }>;
  capabilities?: {
    canManageProject: boolean;
    canManageTeam: boolean;
    canCreateMilestones: boolean;
    canReviewMilestones: boolean;
    canMutate: boolean;
  };
}

export default function Research() {
  const [tab, setTab] = useState<'overview' | 'library' | 'references' | 'zotero' | 'notes' | 'team' | 'review'>('overview');
  const [modalOpen, setModalOpen] = useState(false);
  const [referenceModalOpen, setReferenceModalOpen] = useState(false);
  const [referenceEditId, setReferenceEditId] = useState('');
  const [projectSettingsOpen, setProjectSettingsOpen] = useState(false);
  const [milestoneModalOpen, setMilestoneModalOpen] = useState(false);
  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [supervisorModalOpen, setSupervisorModalOpen] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState('');
  const [paperPreview, setPaperPreview] = useState<{ title: string; contentText: string; fileName: string } | null>(null);
  const [referenceSearch, setReferenceSearch] = useState('');
  const [style, setStyle] = useState('APA');
  const [notice, setNotice] = useState('');
  const [project, setProject] = useState<ResearchProject | null>(null);
  const [projects, setProjects] = useState<ResearchProject[]>([]);
  const [membershipOptions, setMembershipOptions] = useState<Array<{ id: string; user?: { name?: string; email?: string } | null }>>([]);
  const [zoteroStatus, setZoteroStatus] = useState<{
    connected: boolean;
    accountName?: string;
    zoteroUserId?: string;
    libraries?: Array<{ id: string; name: string }>;
    lastSyncedAt?: string;
  }>({ connected: false });

  useEffect(() => {
    if (!getStoredToken()) {
      setNotice('Sign in to load research projects.');
      return;
    }
    let cancelled = false;
    apiFetch<{ items: ResearchProject[] }>('/research/projects')
      .then(async ({ items }) => {
        if (cancelled) return;
        setProjects(items);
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
    apiFetch<typeof zoteroStatus>('/research/zotero/status')
      .then((status) => { if (!cancelled) setZoteroStatus(status); })
      .catch(() => undefined);
    apiFetch<{ items: Array<{ id: string; user?: { name?: string; email?: string } | null }> }>('/memberships')
      .then(({ items }) => { if (!cancelled) setMembershipOptions(items); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  async function loadProject(projectId: string) {
    if (!projectId) return;
    try {
      const detail = await apiFetch<{ project: ResearchProject }>(`/research/projects/${projectId}`);
      setProject(detail.project);
      setNotice('');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to load the selected project.');
    }
  }

  async function updateProject(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ project: ResearchProject }>(`/research/projects/${project.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          title: String(form.get('title') ?? '').trim(),
          description: String(form.get('description') ?? '').trim(),
          status: String(form.get('status')),
        }),
      });
      setProject(result.project);
      setProjects((list) => list.map((item) => item.id === result.project.id ? result.project : item));
      setProjectSettingsOpen(false);
      setNotice('Project settings saved.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to update project.');
    }
  }

  async function archiveProject() {
    if (!project || !window.confirm(`Archive "${project.title}"? It will remain available as archived.`)) return;
    try {
      const result = await apiFetch<{ project: ResearchProject }>(`/research/projects/${project.id}`, { method: 'DELETE' });
      setProject(result.project);
      setProjects((list) => list.map((item) => item.id === result.project.id ? result.project : item));
      setProjectSettingsOpen(false);
      setNotice('Project archived.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to archive project.');
    }
  }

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
      setProjects((list) => [result.project, ...list.filter((item) => item.id !== result.project.id)]);
      setNotice(`Project "${title}" created.`);
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to create research project.');
    }
  }

  async function saveEditedNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || !editingNoteId) return;
    const form = new FormData(event.currentTarget);
    const content = String(form.get('content') ?? '').trim();
    const title = String(form.get('title') ?? '').trim();
    const isPrivate = form.get('isPrivate') === 'on';
    const note = project.notes.find((item) => item.id === editingNoteId);
    if (!note) return;
    try {
      const result = await apiFetch<{ note: ResearchProject['notes'][number] }>(
        `/research/projects/${project.id}/notes/${editingNoteId}`,
        { method: 'PATCH', body: JSON.stringify({ title, content, isPrivate, expectedVersion: note.version }) },
      );
      setProject((current) => current ? {
        ...current,
        notes: current.notes.map((item) => item.id === result.note.id ? result.note : item),
      } : current);
      setEditingNoteId('');
      setNotice('Research note updated.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to update research note.');
    }
  }

  async function deleteNote(noteId: string) {
    if (!project || !window.confirm('Delete this research note?')) return;
    try {
      await apiFetch<{ removed: boolean }>(`/research/projects/${project.id}/notes/${noteId}`, { method: 'DELETE' });
      setProject((current) => current ? { ...current, notes: current.notes.filter((note) => note.id !== noteId) } : current);
      setNotice('Research note deleted.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to delete research note.');
    }
  }

  function exportReferencesCsv() {
    if (!project) return;
    const escapeCsv = (value: string | number | null | undefined) => {
      const text = value == null ? '' : String(value);
      return `"${text.replaceAll('"', '""')}"`;
    };
    const header = ['Type', 'Title', 'Authors', 'Year', 'Container', 'Publisher', 'Volume', 'Issue', 'Pages', 'DOI', 'URL'];
    const rows = project.references.map((reference) => [
      reference.refType,
      reference.title,
      reference.authors.join('; '),
      reference.year,
      reference.containerTitle,
      reference.publisher,
      reference.volume,
      reference.issue,
      reference.pages,
      reference.doi,
      reference.url,
    ]);
    const csv = [header, ...rows].map((row) => row.map((value) => escapeCsv(value)).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${project.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-references.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function exportNotes() {
    if (!project) return;
    const text = project.notes.map((note) => `# ${note.title}\n\n${note.content}`).join('\n\n---\n\n');
    const blob = new Blob([text], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${project.title.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}-notes.md`;
    anchor.click();
    URL.revokeObjectURL(url);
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

  async function createReference(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const form = new FormData(event.currentTarget);
    const authors = String(form.get('authors') ?? '').split(',').map((author) => author.trim()).filter(Boolean);
    const yearValue = String(form.get('year') ?? '').trim();
    try {
      const result = await apiFetch<{ reference: ResearchProject['references'][number] }>(
        `/research/projects/${project.id}/references`,
        {
          method: 'POST',
          body: JSON.stringify({
            refType: String(form.get('refType')),
            title: String(form.get('title')).trim(),
            authors,
            year: yearValue ? Number(yearValue) : null,
            containerTitle: String(form.get('containerTitle') ?? '').trim() || null,
            doi: String(form.get('doi') ?? '').trim() || null,
            url: String(form.get('url') ?? '').trim() || null,
          }),
        },
      );
      setProject((current) => current ? { ...current, references: [result.reference, ...current.references] } : current);
      setReferenceModalOpen(false);
      setNotice('Reference added.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to add reference.');
    }
  }

  async function editReference(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project || !referenceEditId) return;
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ reference: ResearchProject['references'][number] }>(
        `/research/projects/${project.id}/references/${referenceEditId}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            refType: String(form.get('refType') ?? ''),
            title: String(form.get('title') ?? '').trim(),
            authors: String(form.get('authors') ?? '').split(',').map((author) => author.trim()).filter(Boolean),
            year: String(form.get('year') ?? '').trim() ? Number(form.get('year')) : null,
            containerTitle: String(form.get('containerTitle') ?? '').trim() || null,
            publisher: String(form.get('publisher') ?? '').trim() || null,
            volume: String(form.get('volume') ?? '').trim() || null,
            issue: String(form.get('issue') ?? '').trim() || null,
            pages: String(form.get('pages') ?? '').trim() || null,
            doi: String(form.get('doi') ?? '').trim() || null,
            url: String(form.get('url') ?? '').trim() || null,
          }),
        },
      );
      setProject((current) => current ? {
        ...current,
        references: current.references.map((reference) => reference.id === result.reference.id ? result.reference : reference),
      } : current);
      setReferenceEditId('');
      setReferenceModalOpen(false);
      setNotice('Reference updated.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to update reference.');
    }
  }

  async function deleteReference(referenceId: string) {
    if (!project || !window.confirm('Delete this reference from the project?')) return;
    try {
      await apiFetch<{ removed: boolean }>(`/research/projects/${project.id}/references/${referenceId}`, { method: 'DELETE' });
      setProject((current) => current ? { ...current, references: current.references.filter((reference) => reference.id !== referenceId) } : current);
      setNotice('Reference deleted.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to delete reference.');
    }
  }

  async function addTeamMember(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ member: ResearchProject['members'][number] }>(
        `/research/projects/${project.id}/members`,
        {
          method: 'POST',
          body: JSON.stringify({
            membershipId: String(form.get('membershipId') ?? '').trim(),
            role: String(form.get('role') ?? 'CONTRIBUTOR'),
          }),
        },
      );
      setProject((current) => current ? { ...current, members: [...current.members, result.member] } : current);
      setTeamModalOpen(false);
      setNotice('Team member added.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to add team member.');
    }
  }

  async function updateTeamRole(membershipId: string, role: 'CONTRIBUTOR' | 'VIEWER') {
    if (!project) return;
    try {
      const result = await apiFetch<{ member: ResearchProject['members'][number] }>(
        `/research/projects/${project.id}/members/${membershipId}`,
        { method: 'PATCH', body: JSON.stringify({ role }) },
      );
      setProject((current) => current ? {
        ...current,
        members: current.members.map((member) => member.membershipId === membershipId ? result.member : member),
      } : current);
      setNotice('Team member role updated.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to update team member role.');
    }
  }

  async function removeTeamMember(membershipId: string) {
    if (!project || !window.confirm('Remove this team member from the project?')) return;
    try {
      await apiFetch<{ removed: boolean }>(`/research/projects/${project.id}/members/${membershipId}`, { method: 'DELETE' });
      setProject((current) => current ? { ...current, members: current.members.filter((member) => member.membershipId !== membershipId) } : current);
      setNotice('Team member removed.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to remove team member.');
    }
  }

  async function assignSupervisor(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ supervisor: ResearchProject['supervisors'][number] }>(
        `/research/projects/${project.id}/supervisor`,
        {
          method: 'POST',
          body: JSON.stringify({
            membershipId: String(form.get('membershipId') ?? '').trim(),
            startsAt: String(form.get('startsAt') ?? '').trim(),
            endsAt: String(form.get('endsAt') ?? '').trim() || undefined,
          }),
        },
      );
      setProject((current) => current ? { ...current, supervisors: [result.supervisor] } : current);
      setSupervisorModalOpen(false);
      setNotice('Supervisor assigned.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to assign supervisor.');
    }
  }

  async function createMilestone(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!project) return;
    const form = new FormData(event.currentTarget);
    try {
      const result = await apiFetch<{ milestone: ResearchProject['milestones'][number] }>(
        `/research/projects/${project.id}/milestones`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: String(form.get('title') ?? '').trim(),
            dueDate: String(form.get('dueDate') ?? '').trim(),
          }),
        },
      );
      setProject((current) => current ? { ...current, milestones: [...current.milestones, result.milestone] } : current);
      setMilestoneModalOpen(false);
      setNotice('Milestone created.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to create milestone.');
    }
  }

  async function reviewMilestone(milestoneId: string, outcome: 'APPROVED' | 'CHANGES_REQUESTED') {
    if (!project) return;
    const comment = window.prompt(outcome === 'APPROVED' ? 'Optional approval comment' : 'Describe the changes required');
    try {
      const result = await apiFetch<{ milestone: ResearchProject['milestones'][number] }>(
        `/research/projects/${project.id}/milestones/${milestoneId}/review`,
        { method: 'POST', body: JSON.stringify({ outcome, comment: comment?.trim() || undefined }) },
      );
      setProject((current) => current ? {
        ...current,
        milestones: current.milestones.map((milestone) => milestone.id === milestoneId ? result.milestone : milestone),
      } : current);
      setNotice(outcome === 'APPROVED' ? 'Milestone approved.' : 'Changes requested.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to review milestone.');
    }
  }

  async function openPaper(paper: ResearchProject['papers'][number]) {
    const fileId = paper.versions?.[0]?.fileId;
    if (!fileId) {
      setNotice('This paper has no accessible file version.');
      return;
    }
    try {
      const signed = await apiFetch<{ url: string }>(`/files/${fileId}/signed-url`);
      const download = await apiFetch<{ fileName: string; mimeType: string; contentText: string }>(signed.url);
      setPaperPreview({ title: paper.title, contentText: download.contentText, fileName: download.fileName });
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to open paper.');
    }
  }

  async function disconnectZotero() {
    if (!window.confirm('Disconnect Zotero from Schaid? Imported references will remain in the project.')) return;
    try {
      await apiFetch<{ connected: boolean }>('/research/zotero/disconnect', { method: 'DELETE' });
      setZoteroStatus({ connected: false });
      setNotice('Zotero account disconnected.');
    } catch (error) {
      setNotice(error instanceof ApiClientError ? error.message : 'Unable to disconnect Zotero.');
    }
  }

  const approvedMilestones = project?.milestones.filter((milestone) => milestone.status === 'APPROVED').length ?? 0;
  const openTasks = project?.tasks.filter((task) => task.status === 'OPEN').length ?? 0;

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Private project workspace</p>
          <h1>Research workspace</h1>
          {projects.length > 0 && (
            <select aria-label="Select research project" value={project?.id ?? ''} onChange={(event) => loadProject(event.target.value)} style={{ marginTop: 8, height: 36, minWidth: 220, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 10px' }}>
              {projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </select>
          )}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {project?.capabilities?.canManageProject && <button className="foundation-secondary" type="button" onClick={() => setProjectSettingsOpen(true)}>Project settings</button>}
          <button className="foundation-primary" type="button" onClick={() => setModalOpen(true)}><Plus size={15} /> New project</button>
        </div>
      </header>

      <nav className="foundation-toolbar" aria-label="Research views">
        {([
          ['overview', 'Project overview'],
          ['library', 'Paper library'],
          ['references', 'References'],
          ['zotero', 'Zotero'],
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
                          <div style={{ display: 'grid', gap: 6, justifyItems: 'end' }}>
                            <span className="status-badge status-pending">{milestone.status}</span>
                            {project?.capabilities?.canReviewMilestones ? (
                              <div style={{ display: 'flex', gap: 6 }}>
                                <button type="button" className="foundation-secondary" onClick={() => reviewMilestone(milestone.id, 'APPROVED')}>Approve</button>
                                <button type="button" className="foundation-secondary" onClick={() => reviewMilestone(milestone.id, 'CHANGES_REQUESTED')}>Changes</button>
                              </div>
                            ) : null}
                          </div>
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
              <button type="button" className="foundation-secondary" onClick={() => openPaper(paper)}><Upload size={13} />Open</button>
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
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
              <Search size={14} style={{ color: 'var(--text-muted)' }} />
              <input value={referenceSearch} onChange={(event) => setReferenceSearch(event.target.value)} placeholder="Search references" style={{ flex: 1, height: 34, border: 'none', background: 'transparent', color: 'var(--text-primary)', outline: 'none' }} />
              <button type="button" className="foundation-secondary" onClick={exportReferencesCsv} disabled={!project || project.references.length === 0}>Export CSV</button>
              <button type="button" className="foundation-primary" onClick={() => { setReferenceEditId(''); setReferenceModalOpen(true); }} disabled={!project}><Plus size={13} />Add reference</button>
            </div>
            <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 1fr 100px 84px' }}><span>Reference</span><span>Type</span><span>State</span><span /></div>
            {(project?.references ?? []).filter((reference) => {
              const query = referenceSearch.trim().toLowerCase();
              return !query || reference.title.toLowerCase().includes(query) || reference.authors.join(' ').toLowerCase().includes(query) || reference.doi?.toLowerCase().includes(query);
            }).map((reference) => (
              <article className="institution-row" key={reference.id} style={{ gridTemplateColumns: '2fr 1fr 100px 84px' }}>
                <div><strong style={{ color: 'var(--text-primary)' }}>{reference.title}</strong><small style={{ display: 'block', color: 'var(--text-muted)' }}>{reference.authors.join('; ')} · {reference.year ?? 'Year missing'} · {reference.provenance?.sourceProvider ?? 'MANUAL'}</small></div>
                <span>{reference.refType}</span>
                <span className={`status-badge status-${reference.verificationState === 'CONFIRMED' ? 'active' : 'pending'}`}>{reference.verificationState}</span>
                <div style={{ display: 'flex', gap: 6 }}>
                  <button type="button" className="foundation-secondary" aria-label={`Edit ${reference.title}`} onClick={() => { setReferenceEditId(reference.id); setReferenceModalOpen(true); }}>Edit</button>
                  <button type="button" className="foundation-secondary" aria-label={`Delete ${reference.title}`} onClick={() => deleteReference(reference.id)}><Trash2 size={13} /></button>
                </div>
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

      {tab === 'zotero' && (
        <section style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
          <article className="foundation-panel" style={{ padding: 16 }}>
            <p className="overview-eyebrow">Zotero connection</p>
            <h2 style={{ fontSize: 16, marginBottom: 12 }}>{zoteroStatus.connected ? 'Account connected' : 'Connect your Zotero account'}</h2>
            {zoteroStatus.connected ? (
              <div style={{ display: 'grid', gap: 10 }}>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                  {zoteroStatus.accountName || 'Zotero library'} · User {zoteroStatus.zoteroUserId}
                </p>
                <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                  Last synchronized: {zoteroStatus.lastSyncedAt ? new Date(zoteroStatus.lastSyncedAt).toLocaleString() : 'Never'}
                </p>
                <button type="button" className="foundation-secondary" onClick={disconnectZotero}>Disconnect</button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Live Zotero OAuth/Web API connection is not available yet. API credentials are not requested or stored by this interface.</p>
                <button type="button" className="foundation-secondary" disabled><Link2 size={14} />Connect unavailable</button>
              </div>
            )}
          </article>
          <article className="foundation-panel" style={{ padding: 16 }}>
            <p className="overview-eyebrow">Library import</p>
            <h2 style={{ fontSize: 16, marginBottom: 10 }}>Accessible libraries</h2>
            {!zoteroStatus.connected ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>Connect Zotero to view and import library references.</p>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                {(zoteroStatus.libraries ?? []).map((library) => (
                  <div key={library.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', border: '1px solid var(--border)', borderRadius: 10, padding: 12 }}>
                    <strong style={{ fontSize: 13 }}>{library.name}</strong>
                    <span className="status-badge status-active">Connected</span>
                  </div>
                ))}
              </div>
            )}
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
            {project && project.notes.length > 0 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button type="button" className="foundation-secondary" onClick={exportNotes}>Export Markdown</button>
              </div>
            )}
            {(project?.notes ?? []).length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No research notes yet.</p>
            ) : (project?.notes ?? []).map((note) => (
              <article key={note.id} style={{ border: '1px solid var(--border)', borderRadius: 12, padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <strong>{note.title}</strong>
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    <span className="status-badge status-pending">{note.isPrivate ? 'Private' : 'Shared'}</span>
                    <button type="button" className="foundation-secondary" onClick={() => setEditingNoteId(note.id)}>Edit</button>
                    <button type="button" className="foundation-secondary" onClick={() => deleteNote(note.id)}><Trash2 size={13} /></button>
                  </div>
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
            <div style={{ display: 'flex', gap: 8 }}>
              {project?.capabilities?.canManageTeam && <button type="button" className="foundation-secondary" onClick={() => setTeamModalOpen(true)}>Add member</button>}
              {project?.capabilities?.canManageTeam && <button type="button" className="foundation-secondary" onClick={() => setSupervisorModalOpen(true)}>Assign supervisor</button>}
              <Users size={18} style={{ color: 'var(--text-muted)' }} />
            </div>
          </div>
          {!project && <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>Create a project to manage its team.</p>}
          {(project?.members ?? []).length === 0 && project && (
            <p style={{ margin: 0, color: 'var(--text-muted)', fontSize: 13 }}>No team members have been added.</p>
          )}
          {(project?.members ?? []).map((member) => (
            <article key={member.membershipId} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: 12, display: 'flex', justifyContent: 'space-between', gap: 12 }}>
              <strong style={{ fontSize: 13 }}>{member.membershipId}</strong>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                {member.role === 'OWNER' ? (
                  <span className="status-badge status-active">OWNER</span>
                ) : project?.capabilities?.canManageTeam ? (
                  <>
                    <select
                      aria-label={`Role for ${member.membershipId}`}
                      value={member.role}
                      onChange={(event) => updateTeamRole(member.membershipId, event.target.value as 'CONTRIBUTOR' | 'VIEWER')}
                      style={{ height: 34, borderRadius: 8, border: '1px solid var(--border-medium)', background: 'var(--bg-elevated)', color: 'var(--text-primary)', padding: '0 8px' }}
                    >
                      <option value="CONTRIBUTOR">CONTRIBUTOR</option>
                      <option value="VIEWER">VIEWER</option>
                    </select>
                    <button type="button" className="foundation-secondary" onClick={() => removeTeamMember(member.membershipId)}>Remove</button>
                  </>
                ) : (
                  <span className="status-badge status-pending">{member.role}</span>
                )}
              </div>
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <p className="overview-eyebrow">Milestone status</p>
              {project?.capabilities?.canCreateMilestones && <button type="button" className="foundation-primary" onClick={() => setMilestoneModalOpen(true)}><Plus size={13} />Add milestone</button>}
            </div>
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

      {referenceModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setReferenceModalOpen(false)}>
          <form className="foundation-modal" onSubmit={referenceEditId ? editReference : createReference} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Reference library</p><h2>{referenceEditId ? 'Edit reference' : 'Add reference'}</h2></div><button type="button" onClick={() => setReferenceModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Reference type</span><select name="refType" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.refType ?? 'journal_article'}>{['journal_article','book','chapter','conference_paper','thesis','website','report'].map((type) => <option key={type} value={type}>{type.replaceAll('_', ' ')}</option>)}</select></label>
            <label><span>Title</span><input name="title" required placeholder="Reference title" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.title ?? ''} /></label>
            <label><span>Authors</span><input name="authors" placeholder="Separate multiple authors with commas" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.authors.join(', ') ?? ''} /></label>
            <label><span>Publication year</span><input name="year" type="number" min="1000" max="2100" placeholder="2027" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.year ?? ''} /></label>
            <label><span>Journal or container</span><input name="containerTitle" placeholder="Journal, book, conference, or site" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.containerTitle ?? ''} /></label>
            <label><span>Publisher</span><input name="publisher" placeholder="Publisher" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.publisher ?? ''} /></label>
            <label><span>Volume</span><input name="volume" placeholder="Volume" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.volume ?? ''} /></label>
            <label><span>Issue</span><input name="issue" placeholder="Issue" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.issue ?? ''} /></label>
            <label><span>Pages</span><input name="pages" placeholder="45-62" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.pages ?? ''} /></label>
            <label><span>DOI</span><input name="doi" placeholder="10.0000/example" defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.doi ?? ''} /></label>
            <label><span>URL</span><input name="url" type="url" placeholder="https://..." defaultValue={project?.references.find((reference) => reference.id === referenceEditId)?.url ?? ''} /></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setReferenceModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">{referenceEditId ? 'Save reference' : 'Add reference'}</button></footer>
          </form>
        </div>
      )}

      {projectSettingsOpen && project && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setProjectSettingsOpen(false)}>
          <form className="foundation-modal" onSubmit={updateProject} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Project settings</p><h2>Edit research project</h2></div><button type="button" onClick={() => setProjectSettingsOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Project title</span><input name="title" required defaultValue={project.title} /></label>
            <label><span>Description</span><textarea name="description" required defaultValue={project.description ?? ''} style={{ minHeight: 90, padding: 10, border: '1px solid var(--border-medium)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)' }} /></label>
            <label><span>Status</span><select name="status" defaultValue={project.status}>{['DRAFT','ACTIVE','ON_HOLD','COMPLETED','ARCHIVED'].map((status) => <option key={status} value={status}>{status}</option>)}</select></label>
            <footer>
              <button type="button" className="foundation-secondary" onClick={archiveProject}>Archive project</button>
              <button type="button" className="foundation-secondary" onClick={() => setProjectSettingsOpen(false)}>Cancel</button>
              <button type="submit" className="foundation-primary">Save settings</button>
            </footer>
          </form>
        </div>
      )}

      {milestoneModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setMilestoneModalOpen(false)}>
          <form className="foundation-modal" onSubmit={createMilestone} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Research planner</p><h2>Add milestone</h2></div><button type="button" onClick={() => setMilestoneModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Milestone title</span><input name="title" required placeholder="Literature review draft" /></label>
            <label><span>Due date</span><input name="dueDate" type="datetime-local" required /></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setMilestoneModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Create milestone</button></footer>
          </form>
        </div>
      )}

      {teamModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setTeamModalOpen(false)}>
          <form className="foundation-modal" onSubmit={addTeamMember} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Project collaboration</p><h2>Add team member</h2></div><button type="button" onClick={() => setTeamModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Team member</span>
              <select name="membershipId" required>
                <option value="">Select a member</option>
                {membershipOptions.map((membership) => (
                  <option key={membership.id} value={membership.id}>
                    {membership.user?.name || membership.user?.email || membership.id}
                  </option>
                ))}
              </select>
            </label>
            <label><span>Role</span><select name="role"><option value="CONTRIBUTOR">Contributor</option><option value="VIEWER">Viewer</option></select></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setTeamModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Add member</button></footer>
          </form>
        </div>
      )}

      {supervisorModalOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setSupervisorModalOpen(false)}>
          <form className="foundation-modal" onSubmit={assignSupervisor} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Project supervision</p><h2>Assign supervisor</h2></div><button type="button" onClick={() => setSupervisorModalOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Supervisor</span>
              <select name="membershipId" required>
                <option value="">Select a supervisor</option>
                {membershipOptions
                  .filter((membership) => membership.id !== project?.members.find((member) => member.role === 'OWNER')?.membershipId)
                  .map((membership) => (
                    <option key={membership.id} value={membership.id}>
                      {membership.user?.name || membership.user?.email || membership.id}
                    </option>
                  ))}
              </select>
            </label>
            <label><span>Starts at</span><input name="startsAt" type="datetime-local" required /></label>
            <label><span>Ends at (optional)</span><input name="endsAt" type="datetime-local" /></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setSupervisorModalOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Assign supervisor</button></footer>
          </form>
        </div>
      )}

      {editingNoteId && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setEditingNoteId('')}>
          <form className="foundation-modal" onSubmit={saveEditedNote} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Research notes</p><h2>Edit note</h2></div><button type="button" onClick={() => setEditingNoteId('')} aria-label="Close"><X size={18} /></button></header>
            <input name="title" required defaultValue={project?.notes.find((note) => note.id === editingNoteId)?.title ?? ''} />
            <textarea name="content" required defaultValue={project?.notes.find((note) => note.id === editingNoteId)?.content ?? ''} style={{ minHeight: 180, padding: 12, border: '1px solid var(--border-medium)', borderRadius: 8, background: 'var(--bg-elevated)', color: 'var(--text-primary)', resize: 'vertical' }} />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input name="isPrivate" type="checkbox" defaultChecked={project?.notes.find((note) => note.id === editingNoteId)?.isPrivate ?? false} />
              Private personal note
            </label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setEditingNoteId('')}>Cancel</button><button type="submit" className="foundation-primary">Save note</button></footer>
          </form>
        </div>
      )}

      {paperPreview && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setPaperPreview(null)}>
          <article className="foundation-modal" style={{ width: 'min(760px, 100%)', maxHeight: '85vh', overflow: 'auto' }} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>{paperPreview.fileName}</p><h2>{paperPreview.title}</h2></div><button type="button" onClick={() => setPaperPreview(null)} aria-label="Close"><X size={18} /></button></header>
            <div style={{ whiteSpace: 'pre-wrap', color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.7 }}>{paperPreview.contentText || 'No extracted text is available for this file.'}</div>
          </article>
        </div>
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
