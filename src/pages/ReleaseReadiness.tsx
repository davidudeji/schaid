import { useState } from 'react';
import {
  AlertTriangle, CheckCircle2, Database, LockKeyhole, MonitorCheck,
  Rocket, ShieldCheck, Users,
} from 'lucide-react';

const gates = [
  { title: 'Identity and tenant isolation', detail: 'Invitation, membership, switching, and cross-tenant denial flows', owner: 'Platform Engineering', status: 'In validation' },
  { title: 'Authorization and audit', detail: 'Permission checks, role boundaries, append-only sensitive event history', owner: 'Security', status: 'Ready' },
  { title: 'Academic structure', detail: 'Sessions, semesters, departments, courses, enrollment, and destructive-action rules', owner: 'Academic Operations', status: 'Ready' },
  { title: 'Learning and grading integrity', detail: 'Submission receipts, weight validation, publication, and grade locks', owner: 'Academic Product', status: 'In validation' },
  { title: 'Scheduling integrity', detail: 'Room, lecturer, event, and student conflict checks', owner: 'Academic Operations', status: 'Ready' },
  { title: 'Research citation integrity', detail: 'Stored-field generation, missing-field reporting, and unverified references', owner: 'Research Product', status: 'Ready' },
];

export default function ReleaseReadiness() {
  const [accepted, setAccepted] = useState(false);

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Pilot hardening</p><h1>Release readiness</h1></div>
        <button className="foundation-primary" type="button" onClick={() => setAccepted(true)} disabled={accepted}>
          {accepted ? <CheckCircle2 size={15} /> : <Rocket size={15} />}
          {accepted ? 'Acceptance recorded' : 'Record product acceptance'}
        </button>
      </header>

      {accepted && (
        <div className="auth-notice"><CheckCircle2 size={15} /> Pilot readiness acceptance is recorded for this review session.</div>
      )}

      <section className="overview-metrics" aria-label="Release readiness summary">
        {[
          ['Release gate', 'Phase 5', 'Pilot hardening', <MonitorCheck size={17} />],
          ['Cross-tenant coverage', 'Required', 'Every endpoint and worker', <LockKeyhole size={17} />],
          ['Operational restore', 'Required', 'Backup rehearsal not yet evidence', <Database size={17} />],
          ['Legal prerequisites', 'Blocked', 'Jurisdiction review required', <Users size={17} />],
        ].map(([label, value, detail, icon]) => (
          <article className="overview-metric" key={label as string}>
            <div className="overview-metric-heading"><span>{label as string}</span><span className="overview-metric-icon">{icon}</span></div>
            <strong className="overview-metric-value">{value as string}</strong>
            <div className="overview-metric-detail"><span>{detail as string}</span></div>
          </article>
        ))}
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: 16, marginTop: 16 }}>
        <article className="foundation-panel" style={{ overflow: 'hidden' }}>
          <div className="overview-panel-heading"><div><p className="overview-eyebrow">Exit criteria</p><h2>Phase 5 gates</h2></div></div>
          {gates.map((gate) => (
            <div key={gate.title} style={{ display: 'grid', gridTemplateColumns: '38px 1fr 150px', gap: 12, alignItems: 'center', minHeight: 72, padding: '10px 16px', borderBottom: '1px solid var(--border)' }}>
              <span style={{ width: 30, height: 30, display: 'grid', placeItems: 'center', borderRadius: '50%', background: gate.status === 'Ready' ? 'var(--emerald-glow)' : 'var(--amber-glow)', color: gate.status === 'Ready' ? 'var(--emerald-400)' : 'var(--amber-400)' }}>
                {gate.status === 'Ready' ? <CheckCircle2 size={14} /> : <AlertTriangle size={14} />}
              </span>
              <div><strong style={{ display: 'block', color: 'var(--text-primary)', fontSize: 12 }}>{gate.title}</strong><small style={{ color: 'var(--text-muted)' }}>{gate.detail}</small></div>
              <div style={{ textAlign: 'right' }}><span className={`status-badge status-${gate.status === 'Ready' ? 'active' : 'pending'}`}>{gate.status}</span><small style={{ display: 'block', color: 'var(--text-muted)', marginTop: 5 }}>{gate.owner}</small></div>
            </div>
          ))}
        </article>

        <article className="foundation-panel">
          <div className="overview-panel-heading"><div><p className="overview-eyebrow">Release controls</p><h2>Operational evidence</h2></div><ShieldCheck size={16} /></div>
          <div style={{ display: 'grid', gap: 10, padding: 16 }}>
            {[
              ['Tenant endpoint matrix', 'Blocked', 'Evidence required'],
              ['Worker and file isolation', 'Blocked', 'Evidence required'],
              ['Restore rehearsal', 'Blocked', 'Runbook required'],
              ['Monitoring and alerts', 'In progress', 'Ownership required'],
              ['Privacy notice', 'Blocked', 'Legal review required'],
            ].map(([name, state, detail]) => (
              <div key={name} style={{ display: 'flex', justifyContent: 'space-between', gap: 12, padding: '11px 0', borderBottom: '1px solid var(--border)' }}>
                <div><strong style={{ display: 'block', color: 'var(--text-primary)', fontSize: 12 }}>{name}</strong><small style={{ color: 'var(--text-muted)' }}>{detail}</small></div>
                <span className={`status-badge status-${state === 'Blocked' ? 'suspended' : 'pending'}`}>{state}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
    </main>
  );
}
