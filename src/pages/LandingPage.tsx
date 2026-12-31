import { ArrowDown, ArrowRight, BookOpen, CalendarDays, FlaskConical, Layers3, LockKeyhole, UsersRound } from 'lucide-react';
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
            <a href="#how-it-works">How it works</a>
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
              <p className="public-eyebrow"><span /> A connected academic workspace</p>
              <h1>Make room for <em>the work</em> that moves learning forward.</h1>
              <p className="public-hero-description">
                Schaid brings academic administration, teaching, and research into one secure workspace for your institution.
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
                  See how it fits together <ArrowDown size={15} aria-hidden="true" />
                </a>
              </div>
              <p className="public-friction-note"><LockKeyhole size={13} aria-hidden="true" /> For invited institution members</p>
            </div>

            <div className="public-hero-art" aria-label="Illustration of connected academic workflows">
              <div className="public-art-caption"><span>THE INSTITUTION WORKSPACE</span><span>01 — 03</span></div>
              <div className="public-art-map">
                <div className="public-art-axis" aria-hidden="true" />
                <div className="public-art-node public-art-node-main">
                  <span className="public-art-node-mark" aria-hidden="true">S</span>
                  <div><strong>One institution</strong><span>One connected workspace</span></div>
                  <span className="public-art-node-mark">S</span>
                </div>
                <div className="public-art-node public-art-node-academic">
                  <span className="public-art-icon"><Layers3 size={17} /></span>
                  <div><strong>Academic structure</strong><span>Programmes · courses · terms</span></div>
                  <span className="public-art-index">01</span>
                </div>
                <div className="public-art-node public-art-node-teaching">
                  <span className="public-art-icon"><BookOpen size={17} /></span>
                  <div><strong>Teaching &amp; learning</strong><span>Classes · materials · assessment</span></div>
                  <span className="public-art-index">02</span>
                </div>
                <div className="public-art-node public-art-node-research">
                  <span className="public-art-icon"><FlaskConical size={17} /></span>
                  <div><strong>Research workspace</strong><span>Projects · references · review</span></div>
                  <span className="public-art-index">03</span>
                </div>
              </div>
              <div className="public-art-foot"><span>CONNECTED BY DESIGN</span><span>ACADEMIC LIFE, IN CONTEXT</span></div>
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
