import { Search, Download, Filter, ShieldCheck, UserRoundCheck, Building2, KeyRound } from 'lucide-react';

const entries = [
  { id: 'a1', action: 'Membership deactivated', actor: 'Dr. Amara Osei', entity: 'Kofi Asante', detail: 'Instructor membership', time: 'Today, 10:42', icon: <UserRoundCheck size={15} /> },
  { id: 'a2', action: 'Roles assigned', actor: 'Dr. Amara Osei', entity: 'Efua Darko', detail: 'Department Administrator', time: 'Today, 09:18', icon: <KeyRound size={15} /> },
  { id: 'a3', action: 'Institution reactivated', actor: 'Platform Administrator', entity: 'Schaid Business School', detail: 'Lifecycle change', time: 'Yesterday, 16:04', icon: <Building2 size={15} /> },
  { id: 'a4', action: 'Invitation accepted', actor: 'Nana Akua', entity: 'Schaid Business School', detail: 'Lecturer membership', time: 'Yesterday, 12:31', icon: <ShieldCheck size={15} /> },
];

export default function AuditLog() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Security</p><h1>Audit log</h1></div>
        <button className="foundation-secondary" type="button"><Download size={15} /> Export</button>
      </header>
      <section className="foundation-toolbar">
        <div className="foundation-search"><Search size={15} /><input placeholder="Search actor, entity, or action" /></div>
        <button type="button" className="foundation-secondary"><Filter size={15} /> Filter</button>
      </section>
      <section className="foundation-panel audit-panel">
        <div className="audit-table-head"><span>Event</span><span>Actor</span><span>Entity</span><span>Time</span></div>
        {entries.map((entry) => (
          <article className="audit-row" key={entry.id}>
            <div className="audit-action"><span>{entry.icon}</span><div><strong>{entry.action}</strong><small>{entry.detail}</small></div></div>
            <span>{entry.actor}</span><span>{entry.entity}</span><time>{entry.time}</time>
          </article>
        ))}
      </section>
    </main>
  );
}
