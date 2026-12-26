import { useCallback, useEffect, useState } from 'react';
import { CalendarDays, MapPin, RefreshCw } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import { formatMinutes, type EmployeeHistoryResponse } from './types';

interface EmployeeOption {
  membershipId: string;
  identifier: string;
  name: string;
}

interface Props {
  employees: EmployeeOption[];
  defaultFrom: string;
  defaultTo: string;
  onError: (msg: string) => void;
}

export default function HistoryPanel({ employees, defaultFrom, defaultTo, onError }: Props) {
  const [membershipId, setMembershipId] = useState(employees[0]?.membershipId ?? '');
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [statusFilter, setStatusFilter] = useState('');
  const [history, setHistory] = useState<EmployeeHistoryResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!membershipId && employees.length > 0) {
      setMembershipId(employees[0].membershipId);
    }
  }, [employees, membershipId]);

  const loadHistory = useCallback(async () => {
    if (!membershipId) return;
    setLoading(true);
    onError('');
    try {
      const params = new URLSearchParams({ from, to });
      if (statusFilter) params.set('status', statusFilter);
      const res = await apiFetch<EmployeeHistoryResponse>(
        `/attendance/employees/${membershipId}/history?${params}`,
      );
      setHistory(res);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load employee attendance history.');
    } finally {
      setLoading(false);
    }
  }, [membershipId, from, to, statusFilter, onError]);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <section className="foundation-panel" style={{ padding: 14, display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <select
          className="foundation-input"
          value={membershipId}
          onChange={(e) => setMembershipId(e.target.value)}
          aria-label="Select employee"
          style={{ minWidth: 220 }}
        >
          {employees.map((emp) => (
            <option key={emp.membershipId} value={emp.membershipId}>
              {emp.name} ({emp.identifier})
            </option>
          ))}
        </select>
        <input className="foundation-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="Start date" />
        <input className="foundation-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="End date" />
        <select className="foundation-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Status filter">
          <option value="">All statuses</option>
          <option value="PRESENT">Present</option>
          <option value="LATE">Late</option>
          <option value="ABSENT">Absent</option>
          <option value="EARLY_DEPARTURE">Early departure</option>
          <option value="HALF_DAY">Half day</option>
          <option value="INCOMPLETE">Incomplete</option>
          <option value="ON_LEAVE">On leave</option>
          <option value="HOLIDAY">Holiday</option>
          <option value="REST_DAY">Rest day</option>
        </select>
        <button type="button" className="foundation-secondary" onClick={() => void loadHistory()} disabled={loading}>
          <RefreshCw size={14} /> Refresh
        </button>
      </section>

      {history && (
        <>
          <section className="overview-metrics" aria-label="Historical summary">
            {[
              ['Attendance rate', `${history.totals.attendanceRate}%`, `${history.totals.attendedDays}/${history.totals.workingDays} workdays`],
              ['Total hours', formatMinutes(history.totals.totalWorkMinutes), `${history.totals.daysInRange} days scanned`],
              ['Late days', String(history.totals.lateDays), 'Beyond grace period'],
              ['Absent days', String(history.totals.absentDays), `${history.totals.exceptionCount} exceptions`],
            ].map(([label, value, detail]) => (
              <article className="overview-metric" key={label}>
                <div className="overview-metric-heading">
                  <span>{label}</span>
                  <CalendarDays size={16} />
                </div>
                <strong className="overview-metric-value">{value}</strong>
                <div className="overview-metric-detail"><span>{detail}</span></div>
              </article>
            ))}
          </section>

          <section className="foundation-panel" style={{ overflow: 'hidden' }}>
            <div className="overview-panel-heading">
              <div>
                <p className="overview-eyebrow">{history.employee.employeeId} · {history.employee.department}</p>
                <h2>{history.employee.name} — Schedule {history.employee.schedule}</h2>
              </div>
            </div>
            <div className="institution-table-head attendance-history-grid">
              <span>Date</span>
              <span>Clock in / out</span>
              <span>Work / Break</span>
              <span>Location</span>
              <span>Status &amp; flags</span>
            </div>
            {loading ? (
              <div style={{ padding: 24 }}>Loading history…</div>
            ) : history.items.map((day) => (
              <article className="institution-row attendance-history-grid" key={day.date}>
                <strong style={{ color: 'var(--text-primary)' }}>{day.date}</strong>
                <span>{day.firstClockIn ?? '—'} → {day.lastClockOut ?? '—'}</span>
                <span>{formatMinutes(day.workDurationMinutes)} / {formatMinutes(day.breakDurationMinutes)}</span>
                <span className="attendance-muted">
                  <MapPin size={11} style={{ verticalAlign: -2 }} /> {day.locationName}
                </span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                  <span className={`status-badge status-${day.primaryStatus.toLowerCase()}`}>
                    {day.primaryStatus.replace(/_/g, ' ')}
                  </span>
                  {day.lateDurationMinutes > 0 && (
                    <span className="status-badge status-late">{day.lateDurationMinutes}m late</span>
                  )}
                </div>
              </article>
            ))}
            {!loading && history.items.length === 0 && (
              <div className="attendance-empty">No history records match these filters.</div>
            )}
          </section>
        </>
      )}
      {!membershipId && (
        <div className="attendance-empty foundation-panel">No employees available in the current scope.</div>
      )}
    </div>
  );
}
