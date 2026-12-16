import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Search, Download, Filter, ShieldCheck } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../lib/auth';

interface AuditRow {
  id: string;
  action: string;
  actorId?: string;
  entityType: string;
  entityId: string;
  reason?: string;
  summary: Record<string, unknown>;
  createdAt: string;
}

export default function AuditLog() {
  const { activeInstitutionId, user } = useAuth();
  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const { data, isLoading, error } = useQuery({
    queryKey: ['audit-logs', activeInstitutionId],
    queryFn: () => apiFetch<{ items: AuditRow[] }>('/audit-logs?limit=50'),
    enabled: Boolean(user && activeInstitutionId),
  });

  const items = data?.items ?? [];
  const visibleEntries = items.filter((entry) =>
    `${entry.action} ${entry.entityType} ${entry.entityId} ${entry.reason ?? ''}`
      .toLowerCase()
      .includes(query.toLowerCase()),
  );

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Security</p><h1>Audit log</h1></div>
        <button className="foundation-secondary" type="button" onClick={() => window.print()}><Download size={15} /> Export</button>
      </header>
      <section className="foundation-toolbar">
        <div className="foundation-search">
          <Search size={15} />
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search actor, entity, or action" />
        </div>
        <button type="button" className="foundation-secondary" aria-expanded={filterOpen} onClick={() => setFilterOpen((open) => !open)}>
          <Filter size={15} /> Filter
        </button>
      </section>
      {filterOpen && <div className="auth-notice" style={{ marginBottom: 12 }}>Audit entries are append-only and scoped to your active institution.</div>}
      <section className="foundation-panel audit-panel">
        <div className="audit-table-head"><span>Event</span><span>Actor</span><span>Entity</span><span>Time</span></div>
        {!user && <div className="audit-row"><span>Sign in to view institution audit logs.</span></div>}
        {isLoading && <div className="audit-row"><span>Loading audit entries…</span></div>}
        {error && <div className="audit-row"><span>Unable to load audit log (check permissions or API connection).</span></div>}
        {user && !isLoading && !error && visibleEntries.length === 0 && (
          <div className="audit-row"><span>No matching audit entries found.</span></div>
        )}
        {visibleEntries.map((entry) => (
          <article className="audit-row" key={entry.id}>
            <div className="audit-action">
              <span><ShieldCheck size={15} /></span>
              <div>
                <strong>{entry.action}</strong>
                <small>{entry.reason ?? JSON.stringify(entry.summary)}</small>
              </div>
            </div>
            <span>{entry.actorId ?? 'System'}</span>
            <span>{entry.entityType} ({entry.entityId})</span>
            <time>{new Date(entry.createdAt).toLocaleString()}</time>
          </article>
        ))}
      </section>
    </main>
  );
}
