import { Building2 } from 'lucide-react';

export default function AcademicStructure() {
  return (
    <main className="foundation-page">
      <header className="foundation-header">
        <div><p>Institution administration</p><h1>Academic structure</h1></div>
      </header>

      <section className="foundation-panel" style={{ padding: 24, textAlign: 'center' }}>
        <Building2 size={24} style={{ color: 'var(--text-muted)' }} />
        <h2 style={{ margin: '12px 0 8px' }}>No academic structure data</h2>
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>
          Academic sessions, faculties, departments, and programs will appear here when their management APIs are available.
        </p>
      </section>
    </main>
  );
}
