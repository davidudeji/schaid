import { useCallback, useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  Archive,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileText,
  Filter,
  LayoutDashboard,
  Plus,
  Printer,
  RefreshCw,
  Upload,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth';

type ManualTab = 'overview' | 'templates' | 'generate' | 'upload' | 'review' | 'history';
type Status = 'PRESENT' | 'ABSENT' | 'LATE' | 'EXCUSED' | 'UNMARKED';

interface Template {
  id: string;
  name: string;
  description?: string;
  category: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  version: number;
  title: string;
  orientation: 'PORTRAIT' | 'LANDSCAPE';
  updatedAt: string;
}

interface Sheet {
  id: string;
  attendanceSessionId: string;
  referenceCode: string;
  generatedAt: string;
  rosterSnapshot: Array<{ membershipId: string; studentNumber: string; name: string }>;
}

interface ImportRow {
  id: string;
  rowNumber: number;
  extractedStudentIdentifier: string;
  matchedMembershipId?: string;
  provisionalStatus: Status;
  finalStatus: Status | null;
  confidence: number;
  validationFlags: string[];
  isExcluded: boolean;
  reviewReason?: string;
  originalStatus?: Status;
  conflictResolution?: 'KEEP_EXISTING' | 'REPLACE_EXISTING';
}

interface ImportBatch {
  id: string;
  attendanceSessionId: string;
  sheetInstanceId?: string;
  status: string;
  originalFileName: string;
  createdAt: string;
  pageCount: number;
  rows: ImportRow[];
  rejectionReason?: string;
  approvedById?: string;
  importedAt?: string;
}

interface MetaResponse {
  templates: Template[];
  classes: Array<{ id: string; courseCode: string; courseTitle: string; section: string; semesterName: string }>;
  sessions: Array<{ id: string; name: string }>;
  semesters: Array<{ id: string; name: string }>;
}

export default function ManualAttendance() {
  const { permissions, roleKeys } = useAuth();
  const canManage = permissions.includes('attendance.manage') || permissions.includes('academic.manage') || roleKeys.includes('school_admin');
  const canApprove = permissions.includes('attendance.approve') || roleKeys.includes('school_admin');
  const [tab, setTab] = useState<ManualTab>('overview');
  const [meta, setMeta] = useState<MetaResponse | null>(null);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [sheets, setSheets] = useState<Sheet[]>([]);
  const [batches, setBatches] = useState<ImportBatch[]>([]);
  const [selectedBatch, setSelectedBatch] = useState<ImportBatch | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [templateForm, setTemplateForm] = useState({ name: '', title: 'LECTURE ATTENDANCE REGISTER', category: 'LECTURE', orientation: 'PORTRAIT' });
  const [sheetForm, setSheetForm] = useState({ templateId: '', classId: '', attendanceDate: new Date().toISOString().slice(0, 10) });
  const [generatedSheet, setGeneratedSheet] = useState<Sheet | null>(null);
  const [uploadForm, setUploadForm] = useState({ sheetInstanceId: '', fileName: '', mimeType: 'application/pdf', fileSize: 0, fileSha256: '' });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [metaResponse, templateResponse, sheetResponse, importResponse] = await Promise.all([
        apiFetch<MetaResponse>('/attendance/manual/meta'),
        apiFetch<{ items: Template[] }>('/attendance/manual/templates'),
        apiFetch<{ items: Sheet[] }>('/attendance/manual/sheets'),
        apiFetch<{ items: ImportBatch[] }>('/attendance/manual/imports'),
      ]);
      setMeta(metaResponse);
      setTemplates(templateResponse.items);
      setSheets(sheetResponse.items);
      setBatches(importResponse.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load manual attendance.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (meta?.templates.find((item) => item.status === 'PUBLISHED') && !sheetForm.templateId) {
      const template = meta.templates.find((item) => item.status === 'PUBLISHED');
      const firstClass = meta.classes[0];
      setSheetForm((current) => ({
        ...current,
        templateId: template?.id ?? '',
        classId: firstClass?.id ?? '',
      }));
    }
  }, [meta, sheetForm.templateId]);

  const totals = useMemo(() => ({
    templates: templates.length,
    sheets: sheets.length,
    review: batches.filter((batch) => ['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION', 'SUBMITTED'].includes(batch.status)).length,
    imported: batches.filter((batch) => batch.status === 'IMPORTED').length,
  }), [templates, sheets, batches]);

  async function createTemplate(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      await apiFetch<{ template: Template }>('/attendance/manual/templates', {
        method: 'POST',
        body: JSON.stringify(templateForm),
      });
      setTemplateForm({ name: '', title: 'LECTURE ATTENDANCE REGISTER', category: 'LECTURE', orientation: 'PORTRAIT' });
      setSuccess('Template draft created.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create template.');
    }
  }

  async function setTemplateState(templateId: string, action: 'preview' | 'publish' | 'archive') {
    setError('');
    setSuccess('');
    try {
      await apiFetch(`/attendance/manual/templates/${templateId}/${action}`, { method: 'POST', body: '{}' });
      setSuccess(action === 'publish' ? 'Template published.' : action === 'archive' ? 'Template archived.' : 'Template preview generated and OCR readiness confirmed.');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Template action failed.');
    }
  }

  async function generateSheet(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      const response = await apiFetch<{ sheet: Sheet; roster: Sheet['rosterSnapshot'] }>('/attendance/manual/sheets/generate', {
        method: 'POST',
        body: JSON.stringify(sheetForm),
      });
      setGeneratedSheet(response.sheet);
      setUploadForm((current) => ({ ...current, sheetInstanceId: response.sheet.id }));
      setSuccess(`Sheet ${response.sheet.referenceCode} generated with ${response.roster.length} students.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate sheet.');
    }
  }

  function csvForSheet(sheet: Sheet) {
    const safeCell = (value: string) => /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
    const header = ['sheet_reference', 'attendance_session_id', 'student_id', 'student_name', 'status'];
    const rows = sheet.rosterSnapshot.map((student) => [
      safeCell(sheet.referenceCode),
      safeCell(sheet.attendanceSessionId),
      safeCell(student.studentNumber),
      safeCell(student.name),
      '',
    ]);
    return [header, ...rows].map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(',')).join('\n');
  }

  function downloadText(sheet: Sheet, format: 'csv' | 'xlsx') {
    const blob = new Blob([csvForSheet(sheet)], { type: format === 'csv' ? 'text/csv;charset=utf-8' : 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${sheet.referenceCode}.${format === 'xlsx' ? 'xls' : 'csv'}`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  function printSheet(sheet: Sheet) {
    const studentRows = sheet.rosterSnapshot.map((student, index) =>
      `<tr><td>${index + 1}</td><td>${student.studentNumber}</td><td>${student.name}</td><td>□</td><td>□</td><td>□</td><td>□</td></tr>`).join('');
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) return;
    win.document.write(`<!doctype html><html><head><title>${sheet.referenceCode}</title><style>@page{size:A4 portrait;margin:12mm}body{font-family:Arial;color:#111}h1{text-align:center;font-size:18px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #111;padding:7px;font-size:11px}th{text-align:left}.meta{display:flex;justify-content:space-between;margin:12px 0}.ref{font-family:monospace}</style></head><body><h1>ATTENDANCE REGISTER</h1><div class="meta"><span>Sheet reference: <b class="ref">${sheet.referenceCode}</b></span><span>Session: ${sheet.attendanceSessionId}</span></div><p>Mark exactly one box per student with a dark pen. Leave the status blank only if it is unresolved.</p><table><thead><tr><th>No.</th><th>Student ID</th><th>Student name</th><th>Present</th><th>Absent</th><th>Late</th><th>Excused</th></tr></thead><tbody>${studentRows}</tbody></table></body></html>`);
    win.document.close();
    win.focus();
    win.print();
  }

  async function uploadImport(event: FormEvent) {
    event.preventDefault();
    setError('');
    setSuccess('');
    try {
      const response = await apiFetch<{ batch: ImportBatch }>('/attendance/manual/imports', {
        method: 'POST',
        body: JSON.stringify(uploadForm),
      });
      const processed = await apiFetch<{ batch: ImportBatch }>(`/attendance/manual/imports/${response.batch.id}/process`, { method: 'POST', body: '{}' });
      setSelectedBatch(processed.batch);
      setSuccess('Upload processed. Human review is required before attendance can be imported.');
      await load();
      setTab('review');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload the completed sheet.');
    }
  }

  async function refreshBatch(batchId: string) {
    try {
      const response = await apiFetch<{ batch: ImportBatch }>(`/attendance/manual/imports/${batchId}`);
      setSelectedBatch(response.batch);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to refresh the batch.');
    }
  }

  async function updateRow(rowId: string, finalStatus: Status, isExcluded = false, conflictResolution?: 'KEEP_EXISTING' | 'REPLACE_EXISTING') {
    if (!selectedBatch) return;
    setError('');
    try {
      await apiFetch(`/attendance/manual/imports/${selectedBatch.id}/rows/${rowId}`, {
        method: 'PATCH',
        body: JSON.stringify({ finalStatus, isExcluded, conflictResolution }),
      });
      await refreshBatch(selectedBatch.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save the row.');
    }
  }

  async function batchAction(action: 'submit' | 'approve' | 'reject' | 'return') {
    if (!selectedBatch) return;
    setError('');
    setSuccess('');
    try {
      const body = action === 'reject' || action === 'return'
        ? JSON.stringify({ reason: action === 'reject' ? 'Rejected after review.' : 'Please correct the unresolved rows.' })
        : '{}';
      await apiFetch<{ batch: ImportBatch }>(`/attendance/manual/imports/${selectedBatch.id}/${action}`, {
        method: 'POST',
        body,
      });
      setSuccess(action === 'approve' ? 'Batch approved and imported.' : `Batch ${action === 'submit' ? 'submitted' : action === 'return' ? 'returned for correction' : 'rejected'}.`);
      await refreshBatch(selectedBatch.id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch action failed.');
    }
  }

  const unresolvedCount = selectedBatch?.rows.filter((row) => !row.isExcluded && (!row.finalStatus || row.finalStatus === 'UNMARKED')).length ?? 0;

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Attendance Management · Manual Attendance</p>
          <h1>Manual Attendance</h1>
        </div>
        <button type="button" className="foundation-secondary" onClick={() => void load()} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </header>

      <nav className="course-tabs" aria-label="Manual attendance sections">
        {([
          ['overview', 'Overview', <LayoutDashboard size={14} />],
          ['templates', 'Templates', <FileText size={14} />],
          ['generate', 'Generate Sheets', <Printer size={14} />],
          ['upload', 'Upload & Import', <Upload size={14} />],
          ['review', 'Review Queue', <ClipboardCheck size={14} />],
          ['history', 'Import History', <Filter size={14} />],
        ] as Array<[ManualTab, string, ReactNode]>).map(([id, label, icon]) => (
          <button key={id} type="button" className={`course-tab ${tab === id ? 'course-tab-active' : ''}`} onClick={() => setTab(id)}>
            {icon} {label}
          </button>
        ))}
      </nav>

      {error && <div className="auth-notice" style={{ marginBottom: 14, borderColor: 'var(--rose-500)', color: 'var(--rose-400)' }}><XCircle size={15} /> {error}</div>}
      {success && <div className="auth-notice" style={{ marginBottom: 14 }}><CheckCircle2 size={15} /> {success}</div>}

      {tab === 'overview' && (
        <div style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
            {[
              ['Templates', totals.templates],
              ['Generated sheets', totals.sheets],
              ['Needs attention', totals.review],
              ['Imported batches', totals.imported],
            ].map(([label, value]) => (
              <section className="foundation-panel" key={String(label)} style={{ padding: 16 }}>
                <p className="foundation-muted">{label}</p>
                <strong style={{ fontSize: 24 }}>{value}</strong>
              </section>
            ))}
          </div>
          <section className="foundation-panel" style={{ overflowX: 'auto' }}>
            <div className="overview-panel-heading"><h2>Recent imports</h2></div>
            <table className="foundation-table">
              <thead><tr><th>File</th><th>Status</th><th>Created</th><th>Rows</th></tr></thead>
              <tbody>
                {batches.slice(0, 8).map((batch) => (
                  <tr key={batch.id}>
                    <td>{batch.originalFileName}</td>
                    <td><span className="foundation-status">{batch.status.replace(/_/g, ' ')}</span></td>
                    <td>{new Date(batch.createdAt).toLocaleString()}</td>
                    <td>{batch.rows.length}</td>
                  </tr>
                ))}
                {!batches.length && <tr><td colSpan={4} className="foundation-muted">No manual imports yet.</td></tr>}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {tab === 'templates' && (
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(260px, 360px) 1fr' }}>
          {canManage && (
            <section className="foundation-panel" style={{ padding: 16 }}>
              <h2>Create template</h2>
              <form onSubmit={createTemplate} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
                <input className="foundation-input" value={templateForm.name} onChange={(event) => setTemplateForm({ ...templateForm, name: event.target.value })} placeholder="Template name" required />
                <input className="foundation-input" value={templateForm.title} onChange={(event) => setTemplateForm({ ...templateForm, title: event.target.value })} placeholder="Main title" required />
                <select className="foundation-input" value={templateForm.category} onChange={(event) => setTemplateForm({ ...templateForm, category: event.target.value })}>
                  <option value="LECTURE">Lecture / course</option>
                  <option value="DAILY">Daily / class</option>
                  <option value="EXAMINATION">Examination</option>
                  <option value="EVENT">Institutional event</option>
                </select>
                <select className="foundation-input" value={templateForm.orientation} onChange={(event) => setTemplateForm({ ...templateForm, orientation: event.target.value })}>
                  <option value="PORTRAIT">A4 portrait</option>
                  <option value="LANDSCAPE">A4 landscape</option>
                </select>
                <button type="submit" className="foundation-primary"><Plus size={14} /> Create draft</button>
              </form>
            </section>
          )}
          <section className="foundation-panel" style={{ overflowX: 'auto' }}>
            <div className="overview-panel-heading"><h2>Template library</h2></div>
            <table className="foundation-table">
              <thead><tr><th>Name</th><th>Category</th><th>Version</th><th>Status</th>{canManage && <th>Actions</th>}</tr></thead>
              <tbody>
                {templates.map((template) => (
                  <tr key={template.id}>
                    <td><strong>{template.name}</strong><div className="foundation-muted">{template.title}</div></td>
                    <td>{template.category}</td>
                    <td>v{template.version}</td>
                    <td><span className="foundation-status">{template.status}</span></td>
                    {canManage && (
                      <td style={{ display: 'flex', gap: 6 }}>
                        {template.status === 'DRAFT' && (
                          <>
                            <button type="button" className="foundation-secondary" onClick={() => void setTemplateState(template.id, 'preview')}>Preview</button>
                            <button type="button" className="foundation-primary" onClick={() => void setTemplateState(template.id, 'publish')}>Publish</button>
                          </>
                        )}
                        {template.status === 'PUBLISHED' && <button type="button" className="foundation-secondary" onClick={() => void setTemplateState(template.id, 'archive')}><Archive size={13} /> Archive</button>}
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      )}

      {tab === 'generate' && (
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(260px, 380px) 1fr' }}>
          <section className="foundation-panel" style={{ padding: 16 }}>
            <h2>Generate sheet</h2>
            <form onSubmit={generateSheet} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
              <select className="foundation-input" value={sheetForm.templateId} onChange={(event) => setSheetForm({ ...sheetForm, templateId: event.target.value })} required>
                <option value="">Select template</option>
                {templates.filter((template) => template.status === 'PUBLISHED').map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
              </select>
              <select className="foundation-input" value={sheetForm.classId} onChange={(event) => setSheetForm({ ...sheetForm, classId: event.target.value })} required>
                <option value="">Select class / group</option>
                {meta?.classes.map((item) => <option key={item.id} value={item.id}>{item.courseCode} · {item.courseTitle} · Section {item.section}</option>)}
              </select>
              <label className="foundation-muted">Attendance date
                <input className="foundation-input" type="date" value={sheetForm.attendanceDate} onChange={(event) => setSheetForm({ ...sheetForm, attendanceDate: event.target.value })} required />
              </label>
              <button type="submit" className="foundation-primary"><Printer size={14} /> Generate</button>
            </form>
          </section>
          <section className="foundation-panel" style={{ padding: 16 }}>
            <h2>Generated output</h2>
            {!generatedSheet && <p className="foundation-muted" style={{ marginTop: 10 }}>Generate a sheet to preview and download it.</p>}
            {generatedSheet && (
              <div style={{ display: 'grid', gap: 12, marginTop: 12 }}>
                <div className="auth-notice"><strong>{generatedSheet.referenceCode}</strong><div className="foundation-muted">{generatedSheet.rosterSnapshot.length} students</div></div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <button type="button" className="foundation-primary" onClick={() => printSheet(generatedSheet)}><Printer size={14} /> Print / PDF</button>
                  <button type="button" className="foundation-secondary" onClick={() => downloadText(generatedSheet, 'csv')}><Download size={14} /> Download CSV</button>
                  <button type="button" className="foundation-secondary" onClick={() => downloadText(generatedSheet, 'xlsx')}><Download size={14} /> Download XLS</button>
                </div>
                <div style={{ overflowX: 'auto' }}>
                  <table className="foundation-table">
                    <thead><tr><th>No.</th><th>Student ID</th><th>Student name</th><th>Present</th><th>Absent</th><th>Late</th><th>Excused</th></tr></thead>
                    <tbody>{generatedSheet.rosterSnapshot.map((student, index) => (
                      <tr key={student.membershipId}><td>{index + 1}</td><td>{student.studentNumber}</td><td>{student.name}</td><td>□</td><td>□</td><td>□</td><td>□</td></tr>
                    ))}</tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'upload' && (
        <section className="foundation-panel" style={{ maxWidth: 620, padding: 16 }}>
          <h2>Upload completed sheet</h2>
          <form onSubmit={uploadImport} style={{ display: 'grid', gap: 10, marginTop: 12 }}>
            <select className="foundation-input" value={uploadForm.sheetInstanceId} onChange={(event) => setUploadForm({ ...uploadForm, sheetInstanceId: event.target.value })} required>
              <option value="">Select generated sheet</option>
              {sheets.map((sheet) => <option key={sheet.id} value={sheet.id}>{sheet.referenceCode}</option>)}
            </select>
            <input className="foundation-input" type="file" accept=".pdf,.jpg,.jpeg,.png" onChange={async (event) => {
              const file = event.target.files?.[0];
              if (file) {
                const mimeType = file.type === 'image/jpg' ? 'image/jpeg' : file.type;
                const bytes = new Uint8Array(await file.arrayBuffer());
                const digest = await crypto.subtle.digest('SHA-256', bytes);
                const fileSha256 = Array.from(new Uint8Array(digest)).map((byte) => byte.toString(16).padStart(2, '0')).join('');
                setUploadForm({
                  ...uploadForm,
                  fileName: file.name,
                  mimeType: ['application/pdf', 'image/jpeg', 'image/png'].includes(mimeType) ? mimeType : 'application/pdf',
                  fileSize: file.size,
                  fileSha256,
                });
              }
            }} required />
            <button type="submit" className="foundation-primary"><Upload size={14} /> Upload for review</button>
            <p className="foundation-muted">OCR/OMR extraction remains assistive. The batch will not affect official attendance until a reviewer submits it and a separate approver approves it.</p>
          </form>
        </section>
      )}

      {tab === 'review' && (
        <div style={{ display: 'grid', gap: 16, gridTemplateColumns: '280px 1fr' }}>
          <section className="foundation-panel" style={{ padding: 12 }}>
            <h2>Review queue</h2>
            <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
              {batches.filter((batch) => !['CANCELLED', 'REJECTED', 'IMPORTED'].includes(batch.status)).map((batch) => (
                <button key={batch.id} type="button" className="foundation-secondary" style={{ justifyContent: 'space-between', textAlign: 'left' }} onClick={() => void refreshBatch(batch.id)}>
                  <span>{batch.originalFileName}</span><strong>{batch.status.replace(/_/g, ' ')}</strong>
                </button>
              ))}
              {!batches.some((batch) => !['CANCELLED', 'REJECTED', 'IMPORTED'].includes(batch.status)) && <p className="foundation-muted">No batches require review.</p>}
            </div>
          </section>
          <section className="foundation-panel" style={{ overflowX: 'auto' }}>
            {!selectedBatch && <div style={{ padding: 16 }}><p className="foundation-muted">Select a batch to review its rows.</p></div>}
            {selectedBatch && (
              <>
                <div className="overview-panel-heading" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                  <div><h2>{selectedBatch.originalFileName}</h2><p className="foundation-muted">{selectedBatch.status.replace(/_/g, ' ')} · {selectedBatch.rows.length} rows · {unresolvedCount} unresolved</p></div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(selectedBatch.status) && (
                      <button type="button" className="foundation-primary" onClick={() => void batchAction('submit')}>Submit for approval</button>
                    )}
                    {selectedBatch.status === 'SUBMITTED' && canApprove && (
                      <>
                        <button type="button" className="foundation-primary" onClick={() => void batchAction('approve')}><CheckCircle2 size={14} /> Approve & import</button>
                        <button type="button" className="foundation-secondary" onClick={() => void batchAction('return')}>Return</button>
                        <button type="button" className="foundation-danger" onClick={() => void batchAction('reject')}>Reject</button>
                      </>
                    )}
                  </div>
                </div>
                {unresolvedCount > 0 && <div className="auth-notice" style={{ margin: 12, borderColor: 'var(--amber-500)' }}><AlertTriangle size={15} /> Resolve or exclude {unresolvedCount} remaining row(s) before submission.</div>}
                <table className="foundation-table">
                  <thead><tr><th>Row</th><th>Student ID</th><th>Detected status</th><th>Final status</th><th>Conflict</th><th>Flags</th><th>Action</th></tr></thead>
                  <tbody>
                    {selectedBatch.rows.map((row) => (
                      <tr key={row.id}>
                        <td>{row.rowNumber}</td>
                        <td>{row.extractedStudentIdentifier}</td>
                        <td>{row.provisionalStatus}</td>
                        <td>
                          <select className="foundation-input" value={row.finalStatus ?? 'UNMARKED'} disabled={!['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(selectedBatch.status)} onChange={(event) => void updateRow(row.id, event.target.value as Status, row.isExcluded, row.conflictResolution)}>
                            <option value="UNMARKED">Unmarked</option>
                            {['PRESENT', 'ABSENT', 'LATE', 'EXCUSED'].map((status) => <option key={status} value={status}>{status}</option>)}
                          </select>
                        </td>
                        <td>
                          <select className="foundation-input" value={row.conflictResolution ?? ''} disabled={!['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(selectedBatch.status)} onChange={(event) => void updateRow(row.id, row.finalStatus ?? 'UNMARKED', row.isExcluded, event.target.value as 'KEEP_EXISTING' | 'REPLACE_EXISTING')}>
                            <option value="">Resolve if conflict</option>
                            <option value="KEEP_EXISTING">Keep existing</option>
                            <option value="REPLACE_EXISTING">Replace existing</option>
                          </select>
                        </td>
                        <td>{row.validationFlags.join(', ') || '—'}</td>
                        <td>
                          {['REVIEW_REQUIRED', 'RETURNED_FOR_CORRECTION'].includes(selectedBatch.status) && (
                            <button type="button" className="foundation-secondary" onClick={() => void updateRow(row.id, 'UNMARKED', !row.isExcluded)}>
                              {row.isExcluded ? 'Include' : 'Exclude'}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </>
            )}
          </section>
        </div>
      )}

      {tab === 'history' && (
        <section className="foundation-panel" style={{ overflowX: 'auto' }}>
          <div className="overview-panel-heading"><h2>Import history</h2></div>
          <table className="foundation-table">
            <thead><tr><th>Reference</th><th>File</th><th>Status</th><th>Uploaded</th><th>Result</th></tr></thead>
            <tbody>
              {batches.map((batch) => (
                <tr key={batch.id}>
                  <td>{batch.sheetInstanceId ?? '—'}</td>
                  <td>{batch.originalFileName}</td>
                  <td><span className="foundation-status">{batch.status.replace(/_/g, ' ')}</span></td>
                  <td>{new Date(batch.createdAt).toLocaleString()}</td>
                  <td>{batch.importedAt ? `Imported ${new Date(batch.importedAt).toLocaleString()}` : batch.rejectionReason ?? '—'}</td>
                </tr>
              ))}
              {!batches.length && <tr><td colSpan={5} className="foundation-muted">No import history.</td></tr>}
            </tbody>
          </table>
        </section>
      )}
    </main>
  );
}
