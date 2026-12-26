import { useEffect, useState } from 'react';
import { CheckCircle2, Clock3, Filter, MapPin, Search, UserRound, XCircle, X } from 'lucide-react';
import { apiFetch } from '../../lib/api';

type HrStatus = 'PRESENT' | 'ABSENT' | 'LATE' | 'ON_LEAVE';

interface AttendanceRow {
  membershipId: string;
  employeeId: string;
  name: string;
  department: string;
  branch: string;
  firstClockIn: string | null;
  lastClockOut: string | null;
  status: HrStatus;
  durationMinutes: number;
  firstLocation: string | null;
  firstLocationVerification: 'VERIFIED' | 'UNVERIFIED' | 'UNAVAILABLE';
  events: Array<{ id: string; eventType: string; occurredAt: string; address?: string; verificationStatus: string }>;
}

interface DailyResponse {
  date: string;
  items: AttendanceRow[];
  kpis: { present: number; absent: number; late: number; onLeave: number; pendingCorrections: number };
  pagination: { page: number; pageSize: number; total: number; totalPages: number };
}

interface Correction {
  id: string;
  employeeId: string;
  employeeName: string;
  requestDate: string;
  correctionType: string;
  reason: string;
  originalValue: string;
  requestedValue: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export default function HrAttendance({ mode = 'overview' }: { mode?: 'overview' | 'history' | 'approvals' | 'reports' | 'settings' }) {
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [daily, setDaily] = useState<DailyResponse | null>(null);
  const [corrections, setCorrections] = useState<Correction[]>([]);
  const [selected, setSelected] = useState<AttendanceRow | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function load() {
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ date, page: String(page), pageSize: '20' });
      if (search) params.set('search', search);
      if (status) params.set('status', status);
      setDaily(await apiFetch<DailyResponse>(`/hr/attendance/daily?${params}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load attendance.');
    } finally {
      setLoading(false);
    }
  }

  async function loadCorrections() {
    try {
      const result = await apiFetch<{ items: Correction[] }>('/hr/attendance/corrections/pending');
      setCorrections(result.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load approvals.');
    }
  }

  useEffect(() => {
    if (mode === 'approvals') loadCorrections();
    else if (mode === 'overview' || mode === 'history') load();
  }, [date, search, status, page, mode]);

  async function decide(id: string, decision: 'approve' | 'reject') {
    const reason = window.prompt(decision === 'approve' ? 'Approval note (optional)' : 'Please provide a rejection reason');
    if (decision === 'reject' && !reason?.trim()) return;
    try {
      await apiFetch(`/hr/attendance/corrections/${id}/${decision}`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason?.trim() || undefined }),
      });
      await loadCorrections();
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process correction.');
    }
  }

  const title = mode === 'overview' ? 'Daily attendance overview'
    : mode === 'history' ? 'Attendance history'
      : mode === 'approvals' ? 'Attendance approvals'
        : mode === 'reports' ? 'Attendance reports'
          : 'Attendance settings';

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Human Resources · Attendance</p><h1>{title}</h1></div>
      </header>

      {error && <div className="auth-notice" style={{ marginBottom: 16 }}>{error}</div>}

      {(mode === 'overview' || mode === 'history') && (
        <>
          {daily && (
            <section className="overview-metrics" aria-label="Attendance summary">
              {[
                ['Present', daily.kpis.present, 'emerald'],
                ['Absent', daily.kpis.absent, 'rose'],
                ['Late', daily.kpis.late, 'amber'],
                ['On leave', daily.kpis.onLeave, 'violet'],
                ['Pending corrections', daily.kpis.pendingCorrections, 'sky'],
              ].map(([label, value, tone]) => (
                <article className="overview-metric" key={String(label)}>
                  <div className="overview-metric-heading"><span>{label}</span><UserRound size={17} /></div>
                  <strong className="overview-metric-value">{String(value)}</strong>
                  <div className={`overview-metric-detail ${tone}`}><span>Current filters</span></div>
                </article>
              ))}
            </section>
          )}

          <section className="foundation-panel" style={{ marginTop: 16 }}>
            <div className="foundation-toolbar" style={{ display: 'flex', gap: 8, padding: 12, flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 220, flex: 1 }}>
                <Search size={15} /><input className="foundation-input" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Search name or employee ID" />
              </label>
              <input className="foundation-input" type="date" value={date} onChange={(event) => { setDate(event.target.value); setPage(1); }} aria-label="Attendance date" />
              <select className="foundation-input" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }} aria-label="Attendance status">
                <option value="">All statuses</option><option value="PRESENT">Present</option><option value="ABSENT">Absent</option><option value="LATE">Late</option><option value="ON_LEAVE">On leave</option>
              </select>
              <button className="foundation-secondary" type="button" onClick={() => { setSearch(''); setStatus(''); setDate(new Date().toISOString().slice(0, 10)); setPage(1); }}><XCircle size={15} />Reset</button>
              <button className="foundation-secondary" type="button" onClick={load} disabled={loading}><Filter size={15} />Refresh</button>
            </div>

            {loading ? <div style={{ padding: 24 }}>Loading attendance…</div> : (
              <>
                <div className="institution-table-head hr-attendance-grid">
                  <span>Employee</span><span>Department</span><span>Clock in</span><span>Clock out</span><span>Status</span>
                </div>
                {daily?.items.map((row) => (
                  <article className="institution-row hr-attendance-grid" key={row.membershipId} onClick={() => setSelected(row)} style={{ cursor: 'pointer' }}>
                    <div className="institution-name"><span>{row.name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><div><strong>{row.name}</strong><small>{row.employeeId} · {row.branch}</small></div></div>
                    <span>{row.department}</span>
                    <span>{row.firstClockIn ?? '—'}</span>
                    <span>{row.lastClockOut ?? '—'}</span>
                    <span className={`status-badge status-${row.status.toLowerCase()}`}>{row.status === 'PRESENT' ? <CheckCircle2 size={12} /> : row.status === 'ABSENT' ? <XCircle size={12} /> : <Clock3 size={12} />}{row.status.replace('_', ' ')}</span>
                  </article>
                ))}
                {!loading && daily?.items.length === 0 && <div style={{ padding: 24, color: 'var(--text-muted)' }}>No employees match the selected filters.</div>}
                {daily && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: 12 }}>
                    <span>{daily.pagination.total} employees</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button className="foundation-secondary" type="button" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button>
                      <button className="foundation-secondary" type="button" disabled={page >= daily.pagination.totalPages} onClick={() => setPage((value) => value + 1)}>Next</button>
                    </div>
                  </div>
                )}
              </>
            )}
          </section>
        </>
      )}

      {mode === 'approvals' && (
        <section className="foundation-panel">
          <div className="institution-table-head" style={{ gridTemplateColumns: '1.5fr 1fr 1fr 1fr 180px' }}>
            <span>Employee</span><span>Date</span><span>Correction</span><span>Values</span><span>Actions</span>
          </div>
          {corrections.map((item) => (
            <article className="institution-row" key={item.id} style={{ gridTemplateColumns: '1.5fr 1fr 1fr 1fr 180px' }}>
              <div className="institution-name"><span>{item.employeeName[0]}</span><div><strong>{item.employeeName}</strong><small>{item.employeeId}</small></div></div>
              <span>{item.requestDate}</span><span>{item.correctionType}</span><span>{item.originalValue} → {item.requestedValue}</span>
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="foundation-primary" type="button" onClick={() => decide(item.id, 'approve')}><CheckCircle2 size={13} />Approve</button>
                <button className="foundation-secondary" type="button" onClick={() => decide(item.id, 'reject')}><X size={13} />Reject</button>
              </div>
            </article>
          ))}
          {corrections.length === 0 && <div style={{ padding: 24, color: 'var(--text-muted)' }}>No pending correction requests.</div>}
        </section>
      )}

      {(mode === 'reports' || mode === 'settings') && (
        <section className="foundation-panel" style={{ padding: 24 }}>
          <h3>{mode === 'reports' ? 'Attendance reporting' : 'Attendance schedules and policies'}</h3>
          <p style={{ color: 'var(--text-muted)', marginTop: 8 }}>
            {mode === 'reports'
              ? 'Use the daily overview filters and date selection to prepare attendance records. Export integration is pending.'
              : 'Attendance schedules are sourced from employee profiles. Policy administration is available to authorized HR administrators.'}
          </p>
        </section>
      )}

      {selected && (
        <div className="hr-detail-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null); }}>
          <aside className="hr-detail-drawer" aria-label={`${selected.name} attendance details`}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
              <div><p>{selected.employeeId} · {selected.department}</p><h2>{selected.name}</h2></div>
              <button className="foundation-secondary" type="button" onClick={() => setSelected(null)} aria-label="Close detail"><X size={15} /></button>
            </div>
            <div style={{ marginTop: 16, display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8 }}>
              <div className="foundation-panel" style={{ padding: 12 }}><small>Status</small><strong>{selected.status}</strong></div>
              <div className="foundation-panel" style={{ padding: 12 }}><small>Duration</small><strong>{Math.floor(selected.durationMinutes / 60)}h {selected.durationMinutes % 60}m</strong></div>
            </div>
            <h3 style={{ marginTop: 20 }}>Clock activity</h3>
            <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
              {selected.events.map((event) => (
                <div className="foundation-panel" key={event.id} style={{ padding: 12 }}>
                  <strong>{event.eventType.replace('_', ' ')}</strong> · {new Date(event.occurredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  {event.address && <div style={{ color: 'var(--text-muted)', marginTop: 4 }}><MapPin size={12} /> {event.address}</div>}
                </div>
              ))}
              {selected.events.length === 0 && <div style={{ color: 'var(--text-muted)' }}>No clock events recorded.</div>}
            </div>
          </aside>
        </div>
      )}
    </main>
  );
}
