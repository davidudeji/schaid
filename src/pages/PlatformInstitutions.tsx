import { Building2, Plus } from 'lucide-react';

export default function PlatformInstitutions() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Super Administrator</p><h1>Institutions</h1></div>
        <button className="foundation-primary" type="button" disabled><Plus size={15} /> Create institution</button>
      </header>
      <section className="foundation-panel institution-table">
        <div className="institution-table-head"><span>Institution</span><span>Status</span><span>Members</span><span>Country</span><span /></div>
        <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
          <Building2 size={18} />
          <p>No institution records available yet.</p>
        </div>
      </section>
    </main>
  );
}
