import { ArrowDown, ArrowRight, BarChart3, BookOpen, CalendarDays, FlaskConical, Layers3, LockKeyhole, ScanLine, UsersRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import schaidLogo from '../assets/schaid.png';
import { trackContentCta } from '../lib/contentMarketing';

const workflows = [
  {
    number: '01',
    icon: Layers3,
    title: 'Build the academic foundation',
    description: 'Organize sessions, semesters, faculties, departments, programmes, and courses in one institution workspace.',
    label: 'Academic structure',
  },
  {
    number: '02',
    icon: CalendarDays,
    title: 'Bring teaching into the same flow',
    description: 'Connect course activity with class schedules, learning materials, assignments, attendance, and assessment.',
    label: 'Teaching & learning',
  },
  {
    number: '03',
    icon: FlaskConical,
    title: 'Keep research work connected',
    description: 'Give projects a shared home for people, milestones, files, references, supervisor feedback, and review.',
    label: 'Research workspace',
  },
];

const platformFeatures = [
  {
    icon: Layers3,
    label: 'Institution',
    title: 'Manage the institution with clarity',
    description: 'Organize academic sessions, faculties, departments, programmes, courses and class allocations.',
  },
  {
    icon: BookOpen,
    label: 'Learning',
    title: 'Bring teaching into one flow',
    description: 'Connect courses, materials, assignments, assessments and learner progress in one workspace.',
  },
  {
    icon: ScanLine,
    label: 'Attendance',
    title: 'Know what is happening',
    description: 'Manage class sessions, geolocation checks, exceptions, approvals and attendance reports.',
  },
  {
    icon: FlaskConical,
    label: 'Research',
    title: 'Move research forward',
    description: 'Coordinate projects, milestones, collaborators, references and supervisor review.',
  },
];

export default function LandingPage() {
  return (
    <div className="public-site">
      <a className="public-skip-link" href="#main-content">Skip to content</a>
      <nav className="public-nav" aria-label="Primary navigation">
        <div className="public-nav-inner">
          <Link to="/" className="public-wordmark" aria-label="Schaid home">
            <img src={schaidLogo} alt="Schaid" />
          </Link>
          <div className="public-nav-links">
            <a href="#platform">Platform</a>
            <a href="#solutions">Solutions</a>
            <Link to="/resources">Resources</Link>
          </div>
          <Link
            className="public-nav-cta"
            to="/login"
            onClick={() => trackContentCta({ pageSlug: '/', location: 'hero', variant: 'sign_in', category: 'homepage' })}
          >
            Sign in <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <main id="main-content">
        <header className="public-hero">
          <div className="public-hero-inner">
            <div className="public-hero-copy">
              <p className="public-eyebrow"><span /> The connected higher education platform</p>
              <h1>Your institution. <em>Every operation.</em> One platform.</h1>
              <p className="public-hero-description">
                From academic administration and teaching to attendance and research, Schaid brings essential institutional work into one connected workspace.
              </p>
              <div className="public-hero-actions">
                <Link
                  className="public-button-primary"
                  to="/login"
                  onClick={() => trackContentCta({ pageSlug: '/', location: 'hero', variant: 'open_workspace', category: 'homepage' })}
                >
                  Open your workspace <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <a className="public-text-link" href="#how-it-works">
                  Explore the platform <ArrowDown size={15} aria-hidden="true" />
                </a>
              </div>
              <p className="public-friction-note"><LockKeyhole size={13} aria-hidden="true" /> For invited institution members</p>
            </div>

            <div className="public-hero-art" aria-label="Illustration of connected academic workflows">
              <div className="public-art-caption"><span>SCHAID WORKSPACE</span><span className="public-art-live"><i /> ALL SYSTEMS READY</span></div>
              <div className="public-product-preview">
                <aside aria-hidden="true">
                  <span className="public-preview-logo">S</span>
                  <span className="active"><BarChart3 size={13} /></span>
                  <span><BookOpen size={13} /></span>
                  <span><ScanLine size={13} /></span>
                  <span><FlaskConical size={13} /></span>
                </aside>
                <div className="public-preview-main">
                  <header>
                    <div><span>UNIVERSITY WORKSPACE</span><strong>Academic overview</strong></div>
                    <span className="public-preview-avatar">OA</span>
                  </header>

                  <section className="public-platform" id="platform" aria-labelledby="platform-title">
                    <div className="public-platform-heading">
                      <div>
                        <p className="public-eyebrow">One platform, clear responsibilities</p>
                        <h2 id="platform-title">The academic institution,<br /><em>connected in one place.</em></h2>
                      </div>
                      <p>Schaid gives each team a relevant workspace without losing the institution-wide structure around the work.</p>
                    </div>
                    <div className="public-platform-grid">
                      {platformFeatures.map(({ icon: Icon, label, title, description }) => (
                        <article className="public-platform-card" key={label}>
                          <div className="public-platform-card-top"><span>{label}</span><Icon size={18} aria-hidden="true" /></div>
                          <h3>{title}</h3>
                          <p>{description}</p>
                        </article>
                      ))}
                    </div>
                  </section>
                  <div className="public-preview-grid">
                    <article><span>Active courses</span><strong>24</strong><small>Across 6 departments</small></article>
                    <article><span>Attendance</span><strong>91%</strong><small>Today’s session average</small></article>
                    <article><span>Grade approvals</span><strong>08</strong><small>Awaiting review</small></article>
                  </div>
                  <div className="public-preview-panel">
                    <div className="public-preview-panel-head"><strong>Institution activity</strong><span>This week</span></div>
                    <div className="public-preview-chart" aria-hidden="true">
                      {[42, 58, 51, 72, 64, 86, 78].map((height, index) => <i key={index} style={{ height: `${height}%` }} />)}
                    </div>
                  </div>
                </div>
              </div>
              <div className="public-art-foot"><span>ONE CONNECTED VIEW</span><span>ROLES · WORKFLOWS · RECORDS</span></div>
            </div>
          </div>
          <div className="public-hero-rule"><span>ACADEMICS</span><span>TEACHING</span><span>RESEARCH</span><span>ONE SECURE WORKSPACE</span></div>
        </header>

        <section className="public-section public-workflows" id="how-it-works" aria-labelledby="workflows-title">
          <div className="public-section-intro">
            <p className="public-eyebrow">A clearer way to work</p>
            <h2 id="workflows-title">The parts of academic life, <em>working together.</em></h2>
            <p>Start with the institution's structure. Give teaching and research a place within it. Keep the connections visible as work moves forward.</p>
          </div>
          <div className="public-workflow-list">
            {workflows.map(({ number, icon: Icon, title, description, label }) => (
              <article className="public-workflow-row" key={number}>
                <span className="public-workflow-number">{number}</span>
                <span className="public-workflow-icon"><Icon size={20} aria-hidden="true" /></span>
                <div className="public-workflow-copy">
                  <span className="public-workflow-label">{label}</span>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
                <span className="public-workflow-arrow" aria-hidden="true"><ArrowRight size={18} /></span>
              </article>
            ))}
          </div>
        </section>

        <section className="public-solutions" id="solutions" aria-labelledby="solutions-title">
          <div className="public-solutions-heading">
            <p className="public-eyebrow">Built around the people doing the work</p>
            <h2 id="solutions-title">A relevant view for <em>every role.</em></h2>
          </div>
          <div className="public-solutions-grid">
            <article><span>01</span><h3>Institutions</h3><p>Coordinate academic structures, records and institutional operations.</p></article>
            <article><span>02</span><h3>Lecturers</h3><p>Manage courses, learning activity, attendance and assessment.</p></article>
            <article><span>03</span><h3>Students</h3><p>Navigate classes, materials, assignments and academic requirements.</p></article>
            <article><span>04</span><h3>Researchers</h3><p>Organize projects, references, milestones and supervisor collaboration.</p></article>
          </div>
        </section>

        <section className="public-trust-band" aria-labelledby="trust-title">
          <div className="public-trust-inner">
            <div className="public-trust-heading">
              <span className="public-eyebrow">Built with care for institutional work</span>
              <h2 id="trust-title">Clear boundaries. <em>Traceable work.</em></h2>
            </div>
            <div className="public-trust-points">
              <article><LockKeyhole size={19} aria-hidden="true" /><div><h3>Institution-scoped access</h3><p>Memberships and permissions govern access to institution workspaces.</p></div></article>
              <article><UsersRound size={19} aria-hidden="true" /><div><h3>Roles with context</h3><p>Administrators, lecturers, students, and researchers work in relevant roles.</p></div></article>
              <article><BookOpen size={19} aria-hidden="true" /><div><h3>Research references you can verify</h3><p>Citations use stored bibliographic details; missing information is not made up.</p></div></article>
            </div>
          </div>
        </section>

        <section className="public-resource-teaser" aria-labelledby="resource-title">
          <div>
            <p className="public-eyebrow">The Schaid field guide</p>
            <h2 id="resource-title">Practical notes for the work behind the classroom.</h2>
          </div>
          <Link
            to="/resources"
            className="public-text-link"
            onClick={() => trackContentCta({ pageSlug: '/', location: 'bottom_banner', variant: 'browse_resources', category: 'homepage' })}
          >
            Browse the resource library <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </section>
      </main>

      <footer className="public-footer">
        <Link to="/" className="public-wordmark"><img src={schaidLogo} alt="Schaid" /></Link>
        <span>Academic work, connected.</span>
        <Link to="/login">Member sign in <ArrowRight size={14} aria-hidden="true" /></Link>
      </footer>
    </div>
  );
}
