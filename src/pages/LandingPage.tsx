import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
  Check,
  CircleCheck,
  FlaskConical,
  ShieldCheck,
  UserRoundCheck,
  WalletCards,
} from 'lucide-react';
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
              Request workspace <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </nav>

      <header className="brand-hero">
        <div className="brand-hero-inner">
          <div className="brand-hero-copy">
            <div className="brand-eyebrow">
              <ShieldCheck size={14} /> Multi-institution school operating platform
            </div>
            <h1 className="brand-hero-title">
              One system for <span className="brand-hero-accent">every school operation.</span>
            </h1>
            <p className="brand-hero-desc">
              Connect admissions, academics, finance, teaching, and institutional governance in one secure,
              tenant-isolated workspace built to scale.
            </p>
            <div className="brand-hero-actions">
              <Link className="brand-btn-primary" to="/login">
                Open Schaid <ArrowRight size={15} />
              </Link>
              <Link className="brand-btn-secondary" to="/app">
                View platform
              </Link>
            </div>
          </div>

          <div className="brand-hero-preview" aria-label="Schaid platform preview">
            <div className="brand-preview-topbar">
              <div className="brand-preview-brand"><img src={schaidLogo} alt="" /><strong>Schaid</strong></div>
              <span>2026 / 2027</span>
            </div>
            <div className="brand-preview-content">
              <div className="brand-preview-heading">
                <div><span>Institution overview</span><strong>Good morning, Dr. Amara</strong></div>
                <span className="brand-preview-status"><CircleCheck size={13} /> Systems ready</span>
              </div>
              <div className="brand-preview-metrics">
                <div><span>Students</span><strong>842</strong><small>+12 this month</small></div>
                <div><span>Attendance</span><strong>91.4%</strong><small>38 active classes</small></div>
                <div><span>Fees collected</span><strong>74%</strong><small>GH₵ 1.84M</small></div>
              </div>
              <div className="brand-preview-grid">
                <div className="brand-preview-chart">
                  <div><span>Academic performance</span><strong>Semester 1</strong></div>
                  <div className="brand-preview-bars" aria-hidden="true">
                    <span style={{ height: '42%' }} /><span style={{ height: '68%' }} /><span style={{ height: '55%' }} />
                    <span style={{ height: '82%' }} /><span style={{ height: '74%' }} /><span style={{ height: '91%' }} />
                  </div>
                </div>
                <div className="brand-preview-list">
                  <div><CalendarDays size={14} /><span>Database Systems</span><strong>08:30</strong></div>
                  <div><CalendarDays size={14} /><span>Mechanics</span><strong>10:00</strong></div>
                  <div><CalendarDays size={14} /><span>Management</span><strong>12:30</strong></div>
                </div>
              </div>
            </div>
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
            <h3>Secure multi-tenancy</h3>
            <p>Independent institutions, server-side tenant isolation, role-based access, and append-only audit records.</p>
            <span className="brand-card-link">Institution controls <ArrowRight size={14} /></span>
          </Link>

          <Link className="brand-card" to="/app/admin/admissions">
            <span className="brand-card-icon"><UserRoundCheck size={20} /></span>
            <h3>Admissions &amp; enrollment</h3>
            <p>Application pipelines, document verification, entrance scheduling, offers, and student onboarding.</p>
            <span className="brand-card-link">Manage admissions <ArrowRight size={14} /></span>
          </Link>

          <Link className="brand-card" to="/app/academic/timetable">
            <span className="brand-card-icon"><CalendarDays size={20} /></span>
            <h3>Academic operations</h3>
            <p>Sessions, semesters, courses, timetables, attendance, examinations, grading, and approval workflows.</p>
            <span className="brand-card-link">Open academics <ArrowRight size={14} /></span>
          </Link>

          <Link className="brand-card" to="/app/finance/fees">
            <span className="brand-card-icon"><WalletCards size={20} /></span>
            <h3>Fees &amp; finance</h3>
            <p>Fee structures, invoices, reconciled payments, receipts, expenses, ledgers, and financial reports.</p>
            <span className="brand-card-link">View finance <ArrowRight size={14} /></span>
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
            <Link className="brand-nav-link" to="/app/admin/users">Users &amp; RBAC</Link>
            <Link className="brand-nav-link" to="/app/audit">Audit log</Link>
            <Link className="brand-nav-link" to="/app/release">Release readiness</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
