import { Link } from 'react-router-dom';

export default function LandingPage() {
  return (
    <div className="block-landing">
      <nav className="block-nav" aria-label="Primary navigation">
        <div className="block-nav-inner">
          <Link to="/" className="block-brand" aria-label="Schaid home">
            <span className="block-mark" aria-hidden="true">
              {Array.from({ length: 9 }, (_, index) => <span key={index} />)}
            </span>
            <span>SCHAID</span>
          </Link>

          <div className="block-nav-links">
            <Link className="block-nav-link" to="/app/academic/structure">ACADEMICS</Link>
            <Link className="block-nav-link" to="/app/academic/timetable">CALENDAR</Link>
            <Link className="block-nav-link" to="/app/academic/learning">LEARNING</Link>
            <Link className="block-nav-link" to="/app/research">RESEARCH</Link>
            <Link className="block-nav-link" to="/login">SIGN IN</Link>
          </div>
        </div>
      </nav>

      <main className="block-hero">
        <span className="block-mark block-mark-lg" aria-hidden="true">
          {Array.from({ length: 9 }, (_, index) => <span key={index} />)}
        </span>

        <h1 className="block-hero-title">
          One secure workspace for academic administration, teaching, and research.
        </h1>

        <p className="block-hero-subtitle">
          Schaid isolates each institution’s records, enforces server-side authorization,
          audits sensitive changes, and formats citations solely from verified references.
        </p>

        <div className="block-hero-actions">
          <Link className="block-btn-primary" to="/login">Sign in</Link>
          <Link className="block-btn-secondary" to="/choose-institution">Open workspace</Link>
        </div>
      </main>

      <footer className="block-footer">
        <div className="block-footer-inner">
          <span>SCHAID PLATFORM</span>
          <div className="block-nav-links">
            <Link className="block-nav-link" to="/app/platform/institutions">INSTITUTIONS</Link>
            <Link className="block-nav-link" to="/app/admin/users">PEOPLE &amp; ROLES</Link>
            <Link className="block-nav-link" to="/app/audit">AUDIT LOG</Link>
            <Link className="block-nav-link" to="/app/release">RELEASE READINESS</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
