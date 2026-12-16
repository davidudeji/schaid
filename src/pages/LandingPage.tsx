import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CalendarDays, Check, FlaskConical, ShieldCheck, Users } from 'lucide-react';
import schaidLogo from '../assets/schaid.png';

export default function LandingPage() {
  return (
    <div className="brand-landing">
      <nav className="brand-nav" aria-label="Primary navigation">
        <div className="brand-nav-inner">
          <Link to="/" className="brand-wordmark" aria-label="Schaid home">
            <img src={schaidLogo} alt="" className="schaid-logo-img" />
            <span>Schaid</span>
          </Link>

          <div className="brand-nav-links">
            <Link className="brand-nav-link" to="/app/academic/structure">Academics</Link>
            <Link className="brand-nav-link" to="/app/academic/timetable">Calendar</Link>
            <Link className="brand-nav-link" to="/app/academic/learning">Learning</Link>
            <Link className="brand-nav-link" to="/app/research">Research</Link>
            <Link className="brand-nav-link" to="/app/audit">Audit</Link>
          </div>

          <div className="brand-nav-actions">
            <Link className="brand-btn-outline" to="/login">Sign in</Link>
            <Link className="brand-btn-primary" to="/choose-institution">
              Open workspace <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </nav>

      <header className="brand-hero">
        <div className="brand-hero-inner">
          <img src={schaidLogo} alt="Schaid" className="schaid-logo-img schaid-logo-img-lg" />
          <div className="brand-eyebrow">
            <ShieldCheck size={14} /> Multi-tenant academic &amp; research platform
          </div>
          <h1 className="brand-hero-title">
            Institutional trust and clarity for <span className="brand-hero-accent">every academic workflow.</span>
          </h1>
          <p className="brand-hero-desc">
            Schaid gives participating institutions one secure workspace for identity, academic structure,
            conflict-checked scheduling, teaching, learning, and verified research citations.
          </p>
          <div className="brand-hero-actions">
            <Link className="brand-btn-primary" to="/login">
              Sign in to Schaid <ArrowRight size={15} />
            </Link>
            <Link className="brand-btn-secondary" to="/choose-institution">
              Choose institution
            </Link>
          </div>
        </div>
      </header>

      <section className="brand-section" aria-labelledby="capabilities-heading">
        <div className="brand-section-head">
          <span>Core Capabilities</span>
          <h2 id="capabilities-heading">Built for institutional governance</h2>
        </div>

        <div className="brand-grid-3">
          <Link className="brand-card" to="/app/platform/institutions">
            <span className="brand-card-icon"><ShieldCheck size={20} /></span>
            <h3>Tenant Isolation &amp; RBAC</h3>
            <p>Each institution’s records remain strictly isolated with server-side role permissions and append-only audit logs.</p>
            <span className="brand-card-link">Manage institutions <ArrowRight size={14} /></span>
          </Link>

          <Link className="brand-card" to="/app/academic/timetable">
            <span className="brand-card-icon"><CalendarDays size={20} /></span>
            <h3>Administration &amp; Scheduling</h3>
            <p>Sessions, semesters, courses, capacity-checked enrollment, and conflict-checked timetables in one place.</p>
            <span className="brand-card-link">Open timetable <ArrowRight size={14} /></span>
          </Link>

          <Link className="brand-card" to="/app/academic/learning">
            <span className="brand-card-icon"><BookOpen size={20} /></span>
            <h3>Teaching &amp; Learning</h3>
            <p>Modules, timestamped assignment receipts, server-timed quizzes, attendance, and deterministic gradebooks.</p>
            <span className="brand-card-link">Explore learning <ArrowRight size={14} /></span>
          </Link>

          <Link className="brand-card" to="/app/research">
            <span className="brand-card-icon"><FlaskConical size={20} /></span>
            <h3>Research &amp; Verified Citations</h3>
            <p>Private project workspaces, supervisor reviews, PDF libraries, and bibliographies generated strictly from stored fields.</p>
            <span className="brand-card-link">Open research <ArrowRight size={14} /></span>
          </Link>

          <Link className="brand-card" to="/app/admin/users">
            <span className="brand-card-icon"><Users size={20} /></span>
            <h3>People &amp; Memberships</h3>
            <p>Invitation-based onboarding, multi-institution switching, and protected School Administrator continuity.</p>
            <span className="brand-card-link">Manage people <ArrowRight size={14} /></span>
          </Link>
        </div>
      </section>

      <section className="brand-navy-band" aria-labelledby="phases-heading">
        <div className="brand-section" style={{ padding: 0 }}>
          <div className="brand-section-head">
            <span>Architecture</span>
            <h2 id="phases-heading">Staged, verifiable delivery</h2>
          </div>

          <div className="brand-grid-3">
            <article className="brand-navy-card">
              <h3>Phase 1 · Foundation</h3>
              <ul>
                <li><Check size={14} /> Invitation-only accounts &amp; 12+ char passwords</li>
                <li><Check size={14} /> Refresh token rotation &amp; reuse revocation</li>
                <li><Check size={14} /> Append-only institutional audit log</li>
              </ul>
            </article>
            <article className="brand-navy-card">
              <h3>Phase 2 · Structure &amp; Calendar</h3>
              <ul>
                <li><Check size={14} /> Non-overlapping sessions &amp; semesters</li>
                <li><Check size={14} /> Hard &amp; soft timetable conflict checks</li>
                <li><Check size={14} /> Capacity-enforced class enrollment</li>
              </ul>
            </article>
            <article className="brand-navy-card">
              <h3>Phase 3–4 · Teaching &amp; Research</h3>
              <ul>
                <li><Check size={14} /> Server-timed quizzes &amp; 1-decimal half-up grades</li>
                <li><Check size={14} /> Private research notes with conflict checks</li>
                <li><Check size={14} /> APA, MLA, Chicago, Harvard &amp; IEEE citations</li>
              </ul>
            </article>
          </div>
        </div>
      </section>

      <footer className="brand-footer">
        <div className="brand-footer-inner">
          <span>Schaid · School ERP &amp; Academic Management Platform</span>
          <div className="brand-nav-links">
            <Link className="brand-nav-link" to="/app/platform/institutions">Institutions</Link>
            <Link className="brand-nav-link" to="/app/admin/users">People &amp; roles</Link>
            <Link className="brand-nav-link" to="/app/audit">Audit log</Link>
            <Link className="brand-nav-link" to="/app/release">Release readiness</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
