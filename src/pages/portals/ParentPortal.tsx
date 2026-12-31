import { Monitor } from 'lucide-react';

export default function ParentPortal() {
  return (
    <main className="page">
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Parent Portal</h1>
          <p className="page-subtitle">Read-only access to linked student academic, attendance, and fee information.</p>
        </div>
        <span className="badge badge-violet" style={{ fontSize: 12, padding: '6px 14px' }}>
          <Monitor size={12} />
          Read-only
        </span>
      </div>

      <section className="card">
        <div className="card-body" style={{ padding: 28, textAlign: 'center' }}>
          <h2 style={{ color: 'var(--text-primary)', fontSize: 16 }}>No linked student records available yet</h2>
          <p className="text-muted">Student records linked to your account will appear here when the parent data service is connected.</p>
        </div>
      </section>
    </main>
  );
}
