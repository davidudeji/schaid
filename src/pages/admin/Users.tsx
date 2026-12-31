import { Plus, UserRound } from 'lucide-react';

export default function Users() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Foundation</p><h1>People &amp; roles</h1></div>
        <button className="foundation-primary" type="button" disabled><Plus size={15} /> Invite person</button>
      </header>
      <section className="foundation-panel" style={{ overflow: 'hidden' }}>
        <div className="institution-table-head" style={{ gridTemplateColumns: '2fr 2fr 1fr 40px' }}>
          <span>Person</span><span>Roles</span><span>Status</span><span />
        </div>
        <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
          <UserRound size={18} />
          <p>No people records available yet.</p>
        </div>
      </section>
    </main>
  );
}
