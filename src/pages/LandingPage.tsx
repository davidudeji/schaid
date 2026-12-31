import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CalendarDays,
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
          </Link>

          <div className="brand-nav-links">
            <a className="brand-nav-link" href="#capabilities">Platform</a>
          </div>

          <div className="brand-nav-actions">
            <Link className="brand-btn-primary" to="/login">
              Sign in <ArrowRight size={15} />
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
              <a className="brand-btn-secondary" href="#capabilities">
                View platform
              </a>
            </div>
          </div>

          <div className="brand-hero-preview" aria-label="Schaid platform preview">
            <div className="brand-preview-topbar">
              <div className="brand-preview-brand"><img src={schaidLogo} alt="" /></div>
              <span>2026 / 2027</span>
            </div>
            <div className="brand-preview-content">
              <div className="brand-preview-heading">
                <div><span>Institution overview</span><strong>Good morning, David</strong></div>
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

      <section className="brand-section" id="capabilities" aria-labelledby="capabilities-heading">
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

          <Link className="brand-card" to="/app/academic/courses">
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

      <footer className="brand-footer">
        <div className="brand-footer-inner">
          <span>Schaid · School ERP &amp; Academic Management Platform</span>
        </div>
      </footer>
    </div>
  );
}
