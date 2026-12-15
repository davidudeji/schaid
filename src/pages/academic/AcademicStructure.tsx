import { useState } from 'react';
import { Building2, CalendarDays, GraduationCap, Plus, X } from 'lucide-react';

export default function AcademicStructure() {
  const [modal, setModal] = useState(false);
  const sessionActive = true;

  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Institution administration</p><h1>Academic structure</h1></div>
        <button className="foundation-primary" type="button" onClick={() => setModal(true)}><Plus size={15} /> Add structure</button>
      </header>

      <section className="overview-metrics" aria-label="Academic structure summary">
        <article className="overview-metric"><div className="overview-metric-heading"><span>Academic session</span><CalendarDays size={17} /></div><strong className="overview-metric-value">2026/2027</strong><div className="overview-metric-detail">{sessionActive ? 'Active' : 'Draft'}</div></article>
        <article className="overview-metric"><div className="overview-metric-heading"><span>Faculties</span><Building2 size={17} /></div><strong className="overview-metric-value">6</strong><div className="overview-metric-detail">Institution-wide</div></article>
        <article className="overview-metric"><div className="overview-metric-heading"><span>Departments</span><Building2 size={17} /></div><strong className="overview-metric-value">18</strong><div className="overview-metric-detail">Assigned to faculties</div></article>
        <article className="overview-metric"><div className="overview-metric-heading"><span>Programs</span><GraduationCap size={17} /></div><strong className="overview-metric-value">24</strong><div className="overview-metric-detail">Active offerings</div></article>
      </section>

      <section style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 16, marginTop: 16 }}>
        <article className="foundation-panel">
          <div className="overview-panel-heading"><div><p className="overview-eyebrow">Academic session</p><h2>2026/2027</h2></div><span className="status-badge status-active">Active</span></div>
          <div style={{ padding: 16, display: 'grid', gap: 12 }}>
            {[['Semester 1', '01 Sep 2026', '31 Jan 2027', 'Active'], ['Semester 2', '01 Feb 2027', '30 Jun 2027', 'Draft']].map(([name, start, end, status]) => (
              <div key={name} style={{ display: 'grid', gridTemplateColumns: '1fr 100px 100px 80px', alignItems: 'center', gap: 12, minHeight: 48, borderBottom: '1px solid var(--border)', fontSize: 12 }}>
                <strong>{name}</strong><span>{start}</span><span>{end}</span><span className={`status-badge status-${status.toLowerCase() === 'active' ? 'active' : 'pending'}`}>{status}</span>
              </div>
            ))}
          </div>
        </article>

        <article className="foundation-panel">
          <div className="overview-panel-heading"><div><p className="overview-eyebrow">Faculties & departments</p><h2>Academic units</h2></div></div>
          <div style={{ padding: 16, display: 'grid', gap: 10 }}>
            {[
              ['Faculty of Applied Sciences', 'Computer Science, Mathematics, Physics'],
              ['Faculty of Engineering', 'Civil, Electrical, Mechanical'],
              ['Faculty of Business', 'Accounting, Management, Economics'],
            ].map(([faculty, departments]) => (
              <div key={faculty} style={{ padding: 12, border: '1px solid var(--border)', borderRadius: 10 }}>
                <strong style={{ display: 'block', fontSize: 13, color: 'var(--text-primary)' }}>{faculty}</strong>
                <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{departments}</span>
              </div>
            ))}
          </div>
        </article>
      </section>

      {modal && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModal(false)}>
          <form className="foundation-modal" onSubmit={(event) => { event.preventDefault(); setModal(false); }} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Academic structure</p><h2>Add structure</h2></div><button type="button" onClick={() => setModal(false)} aria-label="Close"><X size={18} /></button></header>
            <label><span>Type</span><select><option>Academic session</option><option>Semester</option><option>Faculty</option><option>Department</option><option>Program</option></select></label>
            <label><span>Name</span><input required placeholder="Structure name" /></label>
            <div className="modal-fields"><label><span>Start date</span><input type="date" /></label><label><span>End date</span><input type="date" /></label></div>
            <footer><button type="button" className="foundation-secondary" onClick={() => setModal(false)}>Cancel</button><button type="submit" className="foundation-primary">Save</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
