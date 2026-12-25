import {
  ArrowRight,
  BarChart3,
  CalendarDays,
  CircleCheck,
  ClipboardCheck,
  Users,
  WalletCards,
} from 'lucide-react';
import { Link } from 'react-router-dom';

const metrics = [
  { label: 'Active students', value: '842', detail: '12 enrolled this month', icon: <Users size={17} /> },
  { label: 'Academic session', value: '2026/27', detail: 'Semester 1 · 78% elapsed', icon: <CalendarDays size={17} /> },
  { label: 'Fees collected', value: '74%', detail: 'GH₵ 1.84M of GH₵ 2.48M', icon: <WalletCards size={17} /> },
  { label: 'Attendance today', value: '91.4%', detail: 'Across 38 active classes', icon: <ClipboardCheck size={17} /> },
];

const schedule = [
  { time: '08:30', course: 'CS301 · Database Systems', room: 'LT-202', status: 'In progress' },
  { time: '10:00', course: 'PHY101 · Mechanics', room: 'Science Hall', status: 'Upcoming' },
  { time: '12:30', course: 'BUS220 · Management', room: 'Room 14', status: 'Upcoming' },
];

export default function Dashboard() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div>
          <p>Accra Technical University · Academic operations</p>
          <h1>Good morning, Dr. Amara.</h1>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <Link className="foundation-secondary" to="/app/academic/attendance">
            Mark attendance
          </Link>
          <Link className="foundation-primary" to="/app/academic/grades">
            Open gradebook <ArrowRight size={15} />
          </Link>
        </div>
      </header>

      <section className="overview-metrics" aria-label="Institution overview">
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
            <div><p className="overview-eyebrow">Today's schedule</p><h2>Teaching timetable</h2></div>
            <Link className="overview-inline-link" to="/app/academic/timetable">Full timetable <ArrowRight size={14} /></Link>
          </div>
          <div style={{ padding: '4px 16px' }}>
            {schedule.map((item) => (
              <div
                key={item.time}
                style={{
                  display: 'grid',
                  gridTemplateColumns: '62px minmax(0, 1fr) 110px',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 58,
                  borderBottom: '1px solid var(--border)',
                }}
              >
                <time style={{ color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600 }}>{item.time}</time>
                <div>
                  <strong style={{ display: 'block', fontSize: 12 }}>{item.course}</strong>
                  <small style={{ color: 'var(--text-muted)', fontSize: 11 }}>{item.room}</small>
                </div>
                <span className={`status-badge ${item.status === 'In progress' ? 'status-active' : 'status-pending'}`}>{item.status}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="foundation-panel">
          <div className="overview-panel-heading">
            <div><p className="overview-eyebrow">Operational alerts</p><h2>Needs attention</h2></div>
            <BarChart3 size={16} style={{ color: 'var(--text-muted)' }} />
          </div>
          <div style={{ display: 'grid', gap: 10, padding: 16 }}>
            {[
              ['8', 'Students below 75% attendance', '/app/academic/attendance'],
              ['3', 'Assessment sheets awaiting approval', '/app/academic/grades'],
              ['14', 'Unreconciled fee payments', '/app/finance/payments'],
            ].map(([count, label, to]) => (
              <Link key={label} to={to} style={{ display: 'grid', gridTemplateColumns: '34px minmax(0, 1fr) 16px', alignItems: 'center', gap: 10, color: 'var(--text-secondary)', fontSize: 12 }}>
                <span style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', borderRadius: 8, background: 'var(--amber-glow)', color: 'var(--amber-400)', fontWeight: 700 }}>{count}</span>
                <span>{label}</span>
                <ArrowRight size={14} />
              </Link>
            ))}
            <div style={{ marginTop: 4, borderTop: '1px solid var(--border)', paddingTop: 12, display: 'flex', alignItems: 'center', gap: 8, color: 'var(--emerald-400)', fontSize: 11 }}>
              <CircleCheck size={14} /> All tenant and audit checks passing
            </div>
          </div>
        </article>
      </section>
    </main>
  );
}
