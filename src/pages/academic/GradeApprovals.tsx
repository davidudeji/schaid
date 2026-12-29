import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, LoaderCircle, ShieldCheck } from 'lucide-react';
import { ApiClientError, apiFetch } from '../../lib/api';
import { useAuth } from '../../lib/auth';

interface GradeSheetItem {
  id: string;
  classId: string;
  workflowStatus: 'DRAFT' | 'SUBMITTED' | 'HOD_APPROVED' | 'SENATE_APPROVED';
  classOffering?: { section: string };
  course?: { code: string; title: string };
}

export default function GradeApprovals() {
  const { permissions } = useAuth();
  const [items, setItems] = useState<GradeSheetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [workingId, setWorkingId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const canApproveHod = permissions.includes('academic.manage');
  const canApproveSenate = permissions.includes('institution.settings');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await apiFetch<{ items: GradeSheetItem[] }>('/admin/grade-sheets');
      setItems(result.items);
    } catch (requestError) {
      setError(requestError instanceof ApiClientError ? requestError.message : 'Unable to load grade sheets.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function approve(item: GradeSheetItem, stage: 'hod' | 'senate') {
    setError('');
    setNotice('');
    setWorkingId(item.id);
    try {
      await apiFetch(`/admin/classes/${encodeURIComponent(item.classId)}/grades/${stage}-approve`, {
        method: 'POST',
        body: JSON.stringify({}),
      });
      setNotice(`${item.course?.code ?? 'Course'} ${stage === 'hod' ? 'HOD' : 'Senate / Board'} approval recorded.`);
      await load();
    } catch (requestError) {
      setError(requestError instanceof ApiClientError ? requestError.message : 'Unable to approve this grade sheet.');
    } finally {
      setWorkingId('');
    }
  }

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Academic administration</p>
          <h1>Results approval</h1>
          <p>Submitted grade sheets remain hidden from students until the configured approval stages are complete.</p>
        </div>
        <ShieldCheck size={22} />
      </header>
      {error && <div className="auth-notice" role="alert">{error}</div>}
      {notice && <div className="auth-notice" role="status">{notice}</div>}
      {loading && <div className="foundation-panel" role="status" style={{ padding: 20 }}><LoaderCircle size={16} /> Loading grade sheets…</div>}
      {!loading && items.length === 0 && <div className="foundation-panel" style={{ padding: 24, color: 'var(--text-muted)' }}>No grade sheets have been submitted.</div>}
      {!loading && items.map((item) => (
        <section className="foundation-panel" key={item.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, padding: 16, marginBottom: 10 }}>
          <div>
            <strong>{item.course?.code ?? item.classId} · {item.course?.title ?? 'Course'}</strong>
            <div style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 4 }}>
              Section {item.classOffering?.section ?? '—'} · {item.workflowStatus.replaceAll('_', ' ')}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            {item.workflowStatus === 'SUBMITTED' && canApproveHod && (
              <button type="button" className="foundation-primary" disabled={workingId === item.id} onClick={() => void approve(item, 'hod')}>
                <CheckCircle2 size={14} /> Approve as HOD
              </button>
            )}
            {item.workflowStatus === 'HOD_APPROVED' && canApproveSenate && (
              <button type="button" className="foundation-primary" disabled={workingId === item.id} onClick={() => void approve(item, 'senate')}>
                <CheckCircle2 size={14} /> Approve for Senate
              </button>
            )}
            {item.workflowStatus === 'SENATE_APPROVED' && <span className="status-badge status-active">Released</span>}
          </div>
        </section>
      ))}
    </main>
  );
}
