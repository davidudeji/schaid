import { useState } from 'react';
import { Plus, Search, ShieldCheck, UserRound, X } from 'lucide-react';

const people = [
  { name: 'Dr. Amara Osei', email: 'amara.osei@atu.edu.gh', roles: ['School Administrator'], status: 'Active' },
  { name: 'Efua Darko', email: 'efua.darko@atu.edu.gh', roles: ['Department Administrator'], status: 'Active' },
  { name: 'Nana Akua Mensah', email: 'nana.akua@atu.edu.gh', roles: ['Lecturer', 'Researcher'], status: 'Active' },
  { name: 'Kofi Asante', email: 'kofi.asante@atu.edu.gh', roles: ['Student'], status: 'Active' },
];

export default function Users() {
  const [query, setQuery] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const filtered = people.filter((person) => `${person.name} ${person.email} ${person.roles.join(' ')}`.toLowerCase().includes(query.toLowerCase()));

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Foundation</p><h1>People & roles</h1></div>
        <button className="foundation-primary" type="button" onClick={() => setInviteOpen(true)}><Plus size={15} /> Invite person</button>
      </header>

      <section className="foundation-toolbar">
        <div className="foundation-search"><Search size={15} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people or roles" /></div>
      </section>

      <section className="foundation-panel" style={{ overflow: 'hidden' }}>
        <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 2fr 1fr 40px' }}><span>Person</span><span>Roles</span><span>Status</span><span /></div>
        {filtered.map((person) => (
          <article className="institution-row" key={person.email} style={{ gridTemplateColumns: '2fr 2fr 1fr 40px' }}>
            <div className="institution-name"><span><UserRound size={16} /></span><div><strong>{person.name}</strong><small>{person.email}</small></div></div>
            <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{person.roles.join(' · ')}</span>
            <span className="status-badge status-active">{person.status}</span>
            <button type="button" aria-label={`Manage ${person.name}`}><ShieldCheck size={16} /></button>
          </article>
        ))}
      </section>

      {inviteOpen && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setInviteOpen(false)}>
          <form className="foundation-modal" onSubmit={(event) => { event.preventDefault(); setInviteOpen(false); }} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Tenant-scoped invitation</p><h2>Invite a person</h2></div><button type="button" onClick={() => setInviteOpen(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Email address</span><input type="email" required placeholder="name@institution.edu" /></label>
            <label><span>Full name</span><input required maxLength={100} placeholder="Person's full name" /></label>
            <label><span>Role</span><select defaultValue="Lecturer"><option>School Administrator</option><option>Department Administrator</option><option>Lecturer</option><option>Student</option><option>Research Supervisor</option></select></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setInviteOpen(false)}>Cancel</button><button type="submit" className="foundation-primary">Send invitation</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
