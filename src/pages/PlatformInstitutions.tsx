import { useState } from 'react';
import { Building2, Plus, Search, MoreHorizontal } from 'lucide-react';

const institutions = [
  { id: '1', name: 'Accra Technical University', code: 'ATU', status: 'Active', members: 842, country: 'Ghana' },
  { id: '2', name: 'Schaid Business School', code: 'SBS', status: 'Suspended', members: 126, country: 'Ghana' },
  { id: '3', name: 'Lagos Institute of Technology', code: 'LIT', status: 'Pending', members: 0, country: 'Nigeria' },
];

export default function PlatformInstitutions() {
  const [modal, setModal] = useState(false);
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Super Administrator</p><h1>Institutions</h1></div>
        <button className="foundation-primary" type="button" onClick={() => setModal(true)}><Plus size={15} /> Create institution</button>
      </header>
      <section className="foundation-toolbar">
        <div className="foundation-search"><Search size={15} /><input placeholder="Search institutions" /></div>
      </section>
      <section className="foundation-panel institution-table">
        <div className="institution-table-head"><span>Institution</span><span>Status</span><span>Members</span><span>Country</span><span /></div>
        {institutions.map((institution) => (
          <article className="institution-row" key={institution.id}>
            <div className="institution-name"><span><Building2 size={16} /></span><div><strong>{institution.name}</strong><small>{institution.code}</small></div></div>
            <span className={`status-badge status-${institution.status.toLowerCase()}`}>{institution.status}</span>
            <span>{institution.members.toLocaleString()}</span><span>{institution.country}</span>
            <button type="button" aria-label={`Actions for ${institution.name}`}><MoreHorizontal size={16} /></button>
          </article>
        ))}
      </section>
      {modal && (
        <div className="foundation-modal-backdrop" role="presentation" onMouseDown={() => setModal(false)}>
          <form className="foundation-modal" onSubmit={(event) => { event.preventDefault(); setModal(false); }} onMouseDown={(event) => event.stopPropagation()}>
            <header><div><p>Onboarding</p><h2>Create institution</h2></div><button type="button" onClick={() => setModal(false)}>Close</button></header>
            <label><span>Institution name</span><input required placeholder="Institution name" /></label>
            <div className="modal-fields"><label><span>Short code</span><input required maxLength={12} placeholder="ATU" /></label><label><span>Country</span><input required placeholder="Ghana" /></label></div>
            <label><span>Time zone</span><select><option>Africa/Accra</option><option>Africa/Lagos</option><option>UTC</option></select></label>
            <label><span>First School Administrator email</span><input type="email" required placeholder="admin@institution.edu" /></label>
            <footer><button type="button" className="foundation-secondary" onClick={() => setModal(false)}>Cancel</button><button type="submit" className="foundation-primary">Create &amp; send invitation</button></footer>
          </form>
        </div>
      )}
    </main>
  );
}
