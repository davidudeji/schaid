import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, MessageSquare, RefreshCw, X, XCircle } from 'lucide-react';
import { apiFetch } from '../../lib/api';
import type { ExceptionItem, ExceptionsResponse } from './types';

interface Props {
  defaultFrom: string;
  defaultTo: string;
  canResolve: boolean;
  onError: (msg: string) => void;
  onSuccess: (msg: string) => void;
}

export default function ExceptionsPanel({ defaultFrom, defaultTo, canResolve, onError, onSuccess }: Props) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);
  const [statusFilter, setStatusFilter] = useState('');
  const [severityFilter, setSeverityFilter] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [data, setData] = useState<ExceptionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState<ExceptionItem | null>(null);
  const [targetStatus, setTargetStatus] = useState<'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED'>('RESOLVED');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    onError('');
    try {
      const params = new URLSearchParams({ from, to });
      if (statusFilter) params.set('status', statusFilter);
      if (severityFilter) params.set('severity', severityFilter);
      if (categoryFilter) params.set('category', categoryFilter);
      setData(await apiFetch<ExceptionsResponse>(`/attendance/exceptions?${params}`));
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to load attendance exceptions.');
    } finally {
      setLoading(false);
    }
  }, [from, to, statusFilter, severityFilter, categoryFilter, onError]);

  useEffect(() => {
    void load();
  }, [load]);

  async function submitResolution(e: React.FormEvent) {
    e.preventDefault();
    if (!active) return;
    setSaving(true);
    onError('');
    onSuccess('');
    try {
      await apiFetch(`/attendance/exceptions/${active.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: targetStatus,
          comment: note.trim() || undefined,
          resolutionNote: targetStatus === 'RESOLVED' || targetStatus === 'DISMISSED' ? note.trim() || undefined : undefined,
        }),
      });
      onSuccess(`Exception marked as ${targetStatus.replace('_', ' ')}.`);
      setActive(null);
      setNote('');
      await load();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Unable to update exception.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      {data && (
        <section className="overview-metrics" aria-label="Exception summary">
          {[
            ['Open', data.counts.open, 'Needs review'],
            ['Under review', data.counts.underReview, 'In progress'],
            ['High severity', data.counts.high, 'Immediate attention'],
            ['Resolved', data.counts.resolved + data.counts.dismissed, `${data.counts.dismissed} dismissed`],
          ].map(([label, value, detail]) => (
            <article className="overview-metric" key={String(label)}>
              <div className="overview-metric-heading">
                <span>{String(label)}</span>
                <AlertTriangle size={16} />
              </div>
              <strong className="overview-metric-value">{String(value)}</strong>
              <div className="overview-metric-detail"><span>{String(detail)}</span></div>
            </article>
          ))}
        </section>
      )}

      <section className="foundation-panel" style={{ overflow: 'hidden' }}>
        <div className="foundation-toolbar" style={{ display: 'flex', gap: 8, padding: 12, flexWrap: 'wrap' }}>
          <input className="foundation-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
          <input className="foundation-input" type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
          <select className="foundation-input" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Exception status">
            <option value="">All statuses</option>
            <option value="OPEN">Open</option>
            <option value="UNDER_REVIEW">Under review</option>
            <option value="RESOLVED">Resolved</option>
            <option value="DISMISSED">Dismissed</option>
          </select>
          <select className="foundation-input" value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value)} aria-label="Severity">
            <option value="">All severities</option>
            <option value="HIGH">High</option>
            <option value="MEDIUM">Medium</option>
            <option value="LOW">Low</option>
          </select>
          <select className="foundation-input" value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} aria-label="Category">
            <option value="">All categories</option>
            <option value="LATE_ARRIVAL">Late arrival</option>
            <option value="EARLY_DEPARTURE">Early departure</option>
            <option value="MISSING_CLOCK_OUT">Missing clock-out</option>
            <option value="MISSING_CLOCK_IN">Missing clock-in</option>
            <option value="OUTSIDE_LOCATION">Outside location</option>
            <option value="LONG_BREAK">Long break</option>
            <option value="DUPLICATE_EVENT">Duplicate event</option>
            <option value="INVALID_EVENT_ORDER">Invalid event order</option>
          </select>
          <button type="button" className="foundation-secondary" onClick={() => void load()} disabled={loading}>
            <RefreshCw size={14} /> Refresh
          </button>
        </div>

        <div className="institution-table-head attendance-exc-grid">
          <span>Employee</span>
          <span>Date / Category</span>
          <span>Recorded / Expected</span>
          <span>Severity &amp; Status</span>
          <span>Actions</span>
        </div>

        {loading ? (
          <div style={{ padding: 24 }}>Scanning attendance exceptions…</div>
        ) : data?.items.map((item) => (
          <article className="institution-row attendance-exc-grid" key={item.id}>
            <div className="institution-name">
              <span>{item.employeeName[0]}</span>
              <div>
                <strong>{item.employeeName}</strong>
                <small>{item.employeeId} · {item.department}</small>
              </div>
            </div>
            <div>
              <strong>{item.category.replace(/_/g, ' ')}</strong>
              <small style={{ display: 'block', color: 'var(--text-muted)' }}>{item.date}</small>
            </div>
            <span className="attendance-muted">
              {item.recordedTime ?? '—'} / {item.expectedTime ?? '—'}
              {item.comments.length > 0 && (
                <small style={{ display: 'block', marginTop: 2 }}>
                  <MessageSquare size={10} style={{ verticalAlign: -1 }} /> {item.comments.length} note{item.comments.length === 1 ? '' : 's'}
                </small>
              )}
            </span>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <span className={`status-badge attendance-sev-${item.severity.toLowerCase()}`}>{item.severity}</span>
              <span className={`status-badge status-${item.status === 'RESOLVED' ? 'present' : item.status === 'DISMISSED' ? 'holiday' : 'late'}`}>
                {item.status.replace('_', ' ')}
              </span>
            </div>
            <div>
              <button
                type="button"
                className="foundation-secondary"
                style={{ height: 30, fontSize: 11, padding: '0 10px' }}
                onClick={() => {
                  setActive(item);
                  setTargetStatus(item.status === 'OPEN' ? 'UNDER_REVIEW' : 'RESOLVED');
                  setNote('');
                }}
              >
                {canResolve ? 'Review' : 'Details'}
              </button>
            </div>
          </article>
        ))}

        {!loading && data?.items.length === 0 && (
          <div className="attendance-empty">No attendance exceptions detected for the selected period and filters.</div>
        )}
      </section>

      {active && (
        <div className="foundation-modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) setActive(null); }}>
          <form className="foundation-modal" onSubmit={(e) => void submitResolution(e)}>
            <header>
              <div>
                <p>{active.employeeId} · {active.date}</p>
                <h2>{active.category.replace(/_/g, ' ')}</h2>
              </div>
              <button type="button" onClick={() => setActive(null)} aria-label="Close"><X size={16} /></button>
            </header>
            <p className="attendance-muted">{active.summary}</p>
            {active.comments.length > 0 && (
              <div style={{ display: 'grid', gap: 6, maxHeight: 150, overflowY: 'auto' }}>
                {active.comments.map((c) => (
                  <div className="attendance-timeline-item" key={c.id}>
                    <div>
                      <strong>{c.authorName}</strong>
                      <small>{c.body}</small>
                    </div>
                    <small>{new Date(c.createdAt).toLocaleDateString()}</small>
                  </div>
                ))}
              </div>
            )}
            {canResolve && (
              <>
                <label>
                  <span>Resolution status</span>
                  <select value={targetStatus} onChange={(e) => setTargetStatus(e.target.value as 'UNDER_REVIEW' | 'RESOLVED' | 'DISMISSED')}>
                    <option value="UNDER_REVIEW">Under review</option>
                    <option value="RESOLVED">Resolved</option>
                    <option value="DISMISSED">Dismissed</option>
                  </select>
                </label>
                <label>
                  <span>Internal comment / resolution note</span>
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Record findings or request clarification" />
                </label>
              </>
            )}
            <footer>
              <button type="button" className="foundation-secondary" onClick={() => setActive(null)}>
                <XCircle size={13} /> Close
              </button>
              {canResolve && (
                <button type="submit" className="foundation-primary" disabled={saving}>
                  <CheckCircle2 size={13} /> {saving ? 'Saving…' : 'Update exception'}
                </button>
              )}
            </footer>
          </form>
        </div>
      )}
    </div>
  );
}
