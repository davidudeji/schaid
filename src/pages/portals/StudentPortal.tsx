import { Monitor } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../lib/auth';

export default function StudentPortal() {
  const { user } = useAuth();

  return (
    <main className="page">
      <div className="page-header">
        <div className="page-header-left">
          <h1 className="page-title">Student Portal</h1>
          <p className="page-subtitle">Your timetable, grades, assignments, and payment information.</p>
        </div>
        <span className="badge badge-indigo" style={{ fontSize: 12, padding: '6px 14px' }}>
          <Monitor size={12} />
          {user?.name ?? 'Student'}
        </span>
        <Link className="foundation-primary" to="/app/academic/registration">Register courses</Link>
      </div>

      <section className="card">
        <div className="card-body" style={{ padding: 28, textAlign: 'center' }}>
          <h2 style={{ color: 'var(--text-primary)', fontSize: 16 }}>No student records available yet</h2>
          <p className="text-muted">Student profile, academic, attendance, and fee data will appear here when connected.</p>
        </div>
      </section>
    </main>
  );
}
