import { ArrowRight, Building2, ScrollText, ShieldCheck, UserRoundCheck, Users } from 'lucide-react';
import { Link } from 'react-router-dom';

const metrics = [
  { label: 'Active memberships', value: '842', detail: '12 added this month', icon: <Users size={17} /> },
  { label: 'School administrators', value: '3', detail: 'One per protected role', icon: <ShieldCheck size={17} /> },
  { label: 'Active institution', value: 'ATU', detail: 'Accra Technical University', icon: <Building2 size={17} /> },
  { label: 'Audit events today', value: '28', detail: 'All entries append-only', icon: <ScrollText size={17} /> },
];

export default function Dashboard() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Foundation workspace</p>
          <h1>Good morning, Dr. Amara.</h1>
        </div>
        <Link className="foundation-primary" to="/app/admin/users">
          Invite a person <ArrowRight size={15} />
        </Link>
      </header>

      <section className="overview-metrics" aria-label="Institution foundation overview">
        {metrics.map((metric) => (
          <article className="overview-metric" key={metric.label}>
            <div className="overview-metric-heading">
              <span>{metric.label}</span>
              <span className="overview-metric-icon">{metric.icon}</span>
            </div>
            <strong className="overview-metric-value">{metric.value}</strong>
            <div className="overview-metric-detail"><span>{metric.detail}</span></div>
          </article>
        ))}
      </section>

      <section className="overview-primary-grid" style={{ marginTop: 16 }} aria-label="Foundation activity">
        <article className="foundation-panel">
          <div className="overview-panel-heading">
            <div><p className="overview-eyebrow">Membership operations</p><h2>Recent access activity</h2></div>
            <Link className="overview-inline-link" to="/app/audit">Open audit <ArrowRight size={14} /></Link>
          </div>
          <div className="audit-row"><div className="audit-action"><span><UserRoundCheck size={15} /></span><div><strong>Invitation accepted</strong><small>Nana Akua joined as Lecturer</small></div></div><span>Dr. Amara Osei</span><span>ATU</span><time>Today, 10:42</time></div>
          <div className="audit-row"><div className="audit-action"><span><ShieldCheck size={15} /></span><div><strong>Roles assigned</strong><small>Department Administrator</small></div></div><span>Dr. Amara Osei</span><span>Efua Darko</span><time>Today, 09:18</time></div>
          <div className="audit-row"><div className="audit-action"><span><Building2 size={15} /></span><div><strong>Institution switched</strong><small>Active tenant context changed</small></div></div><span>Nana Akua</span><span>Schaid</span><time>Yesterday, 16:04</time></div>
        </article>

        <article className="foundation-panel">
          <div className="overview-panel-heading">
            <div><p className="overview-eyebrow">Protected policy</p><h2>Foundation checks</h2></div>
          </div>
          <div style={{ display: 'grid', gap: 10, padding: 16 }}>
            {[
              'Cross-tenant access denied',
              'One active School Administrator remains',
              'Role permissions evaluated per membership',
              'Sensitive changes recorded in audit',
            ].map((item) => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: 9, color: 'var(--text-secondary)', fontSize: 12 }}>
                <span style={{ width: 22, height: 22, display: 'grid', placeItems: 'center', borderRadius: '50%', background: 'var(--emerald-glow)', color: 'var(--emerald-400)' }}>✓</span>
                {item}
              </div>
            ))}
          </div>
        </article>
      </section>
    </main>
  );
}
