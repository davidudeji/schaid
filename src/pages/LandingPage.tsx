import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight, BookOpen, CalendarDays, Check, GraduationCap,
  Menu, ShieldCheck, Users, X,
} from 'lucide-react';

export default function LandingPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="landing">
      <nav className="landing-nav" aria-label="Primary navigation">
        <div className="landing-container landing-nav-inner">
          <Link to="/" className="landing-logo" aria-label="Schaid home">
            <span className="auth-brand-mark">S</span>
            <span className="landing-logo-text"><span className="landing-logo-name">Schaid</span><span className="landing-logo-tag">ERP</span></span>
          </Link>
          <div className="landing-nav-links">
            <Link className="landing-nav-link" to="/app/academic/courses">Academics</Link>
            <Link className="landing-nav-link" to="/app/admin/users">People & roles</Link>
            <Link className="landing-nav-link" to="/app/audit">Audit</Link>
          </div>
          <div className="landing-nav-actions">
            <Link className="landing-nav-link" to="/login">Sign in</Link>
            <Link className="landing-button landing-button-primary" to="/choose-institution">Open workspace <ArrowRight size={14} /></Link>
          </div>
          <button className="landing-mobile-toggle" type="button" onClick={() => setMobileMenuOpen((open) => !open)} aria-expanded={mobileMenuOpen} aria-label="Toggle navigation">
            {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
        {mobileMenuOpen && (
          <div className="landing-mobile-menu">
            <Link className="landing-nav-link" to="/app/academic/courses" onClick={() => setMobileMenuOpen(false)}>Academics</Link>
            <Link className="landing-nav-link" to="/app/admin/users" onClick={() => setMobileMenuOpen(false)}>People & roles</Link>
            <Link className="landing-nav-link" to="/login" onClick={() => setMobileMenuOpen(false)}>Sign in</Link>
          </div>
        )}
      </nav>

      <main>
        <section className="landing-hero" aria-labelledby="landing-headline">
          <div className="landing-hero-grid" />
          <span className="landing-hero-glow landing-hero-glow-1" />
          <span className="landing-hero-glow landing-hero-glow-2" />
          <div className="landing-container landing-hero-content">
            <div className="landing-eyebrow"><ShieldCheck size={13} /> Secure multi-institution workspace</div>
            <h1 className="landing-hero-headline" id="landing-headline">Every academic decision, <span className="landing-gradient-text">clearly connected.</span></h1>
            <p className="landing-hero-desc">Schaid gives institutions one secure place to govern access, organize academic structures, and keep sensitive records accountable.</p>
            <div className="landing-hero-actions">
              <Link className="landing-button landing-button-primary" to="/choose-institution">Enter workspace <ArrowRight size={16} /></Link>
              <Link className="landing-button landing-button-secondary" to="/app/platform/institutions">Institution administration</Link>
            </div>
            <p className="landing-hero-trust"><Check size={12} /> Tenant-isolated <span>•</span> Server-authorized <span>•</span> Auditable</p>
          </div>
        </section>

        <section className="landing-section" aria-labelledby="foundation-heading">
          <div className="landing-container">
            <header className="landing-section-header">
              <span className="landing-section-eyebrow">Phase 1 foundation</span>
              <h2 className="landing-section-title" id="foundation-heading">A secure foundation for every role</h2>
              <p className="landing-section-desc">Identity, tenancy, authorization, and audit are established before academic and teaching workflows begin.</p>
            </header>
            <div className="landing-features-grid">
              {[
                { icon: <ShieldCheck size={20} />, title: 'Tenant isolation', desc: 'Institution context determines every protected view and operation.', tone: 'indigo-glow', to: '/app/platform/institutions' },
                { icon: <Users size={20} />, title: 'Role-based access', desc: 'Membership roles combine permissions without broad platform bypass.', tone: 'emerald-glow', to: '/app/admin/users' },
                { icon: <GraduationCap size={20} />, title: 'Institution switching', desc: 'People move between memberships while only active tenant data remains visible.', tone: 'violet-glow', to: '/choose-institution' },
              ].map((feature) => (
                <Link className="landing-feature-card" key={feature.title} to={feature.to}>
                  <span className="landing-feature-icon" style={{ background: `var(--${feature.tone})`, color: `var(--${feature.tone.startsWith('emerald') ? 'emerald' : feature.tone.startsWith('violet') ? 'violet' : 'indigo'}-400)` }}>{feature.icon}</span>
                  <h3 className="landing-feature-title">{feature.title}</h3>
                  <p className="landing-feature-desc">{feature.desc}</p>
                  <span className="landing-feature-link">Explore <ArrowRight size={13} /></span>
                </Link>
              ))}
            </div>
          </div>
        </section>

        <section className="landing-section landing-section-dark" aria-labelledby="delivery-heading">
          <div className="landing-container">
            <header className="landing-section-header">
              <span className="landing-section-eyebrow">Dependency-ordered delivery</span>
              <h2 className="landing-section-title" id="delivery-heading">Build protected work first</h2>
            </header>
            <div className="landing-modules-grid">
              {[
                { icon: <Users size={22} />, label: 'Phase 1', title: 'Foundation', items: ['Invitations and password recovery', 'Institution membership and switching', 'Role permissions and last-admin protection', 'Append-only audit'], color: 'indigo' },
                { icon: <BookOpen size={22} />, label: 'Phase 2', title: 'Academic structure', items: ['Sessions, semesters, departments', 'Courses, classes, and enrollment', 'Timetables and conflict detection', 'Institution settings'], color: 'emerald' },
                { icon: <CalendarDays size={22} />, label: 'Phase 3', title: 'Teaching and learning', items: ['Lessons and assignments', 'Attendance and assessment', 'Published grades and semester close', 'Timestamped submissions'], color: 'amber' },
                { icon: <GraduationCap size={22} />, label: 'Phase 4', title: 'Research', items: ['Projects and supervisors', 'PDF library and references', 'Versioned reviews', 'Verified bibliographies'], color: 'violet' },
              ].map((module) => (
                <article className="landing-module-card" key={module.title} style={{ '--module-color': `var(--${module.color}-400)` } as React.CSSProperties}>
                  <div className="landing-module-header">
                    <span className="landing-module-icon" style={{ background: `var(--${module.color}-glow)`, color: `var(--${module.color}-400)` }}>{module.icon}</span>
                    <div><p className="landing-module-label">{module.label}</p><h3 className="landing-module-title">{module.title}</h3></div>
                  </div>
                  <ul className="landing-module-list">{module.items.map((item) => <li className="landing-module-item" key={item}><Check size={13} style={{ color: `var(--${module.color}-400)` }} />{item}</li>)}</ul>
                </article>
              ))}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
