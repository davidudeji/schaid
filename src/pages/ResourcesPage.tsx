import { useMemo, useState } from 'react';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { Link } from 'react-router-dom';
import schaidLogo from '../assets/schaid.png';
import { resources } from '../content/marketingResources';
import { trackContentCta } from '../lib/contentMarketing';

const types = ['All types', 'Guide', 'Checklist', 'Workflow', 'Explainer'] as const;
const audiences = ['All roles', 'Institution leaders', 'Administrators', 'Lecturers', 'Researchers'] as const;

export default function ResourcesPage() {
  const [selectedType, setSelectedType] = useState<(typeof types)[number]>('All types');
  const [selectedAudience, setSelectedAudience] = useState<(typeof audiences)[number]>('All roles');
  const filteredResources = useMemo(
    () => resources.filter((resource) =>
      (selectedType === 'All types' || resource.type === selectedType)
      && (selectedAudience === 'All roles' || resource.audience.includes(selectedAudience)),
    ),
    [selectedType, selectedAudience],
  );
  const featured = resources[0];
  const hasFilters = selectedType !== 'All types' || selectedAudience !== 'All roles';

  return (
    <div className="public-site">
      <a className="public-skip-link" href="#main-content">Skip to content</a>
      <nav className="public-nav" aria-label="Primary navigation">
        <div className="public-nav-inner">
          <Link to="/" className="public-wordmark" aria-label="Schaid home"><img src={schaidLogo} alt="Schaid" /></Link>
          <div className="public-nav-links"><Link to="/">Platform</Link><Link to="/resources" aria-current="page">Resources</Link></div>
          <Link
            className="public-nav-cta"
            to="/login"
            onClick={() => trackContentCta({ pageSlug: '/resources', location: 'hero', variant: 'sign_in', category: 'resources' })}
          >
            Sign in <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <main id="main-content" className="resources-main">
        <header className="resources-intro">
          <p className="public-eyebrow"><span /> THE SCHAID FIELD GUIDE</p>
          <h1>Useful ideas for <em>academic work.</em></h1>
          <p>Short, practical guides for the people who organize learning, support teaching, and move research forward.</p>
        </header>

        <section className="resources-featured" aria-labelledby="featured-title">
          <div className="resources-featured-copy">
            <span className="resources-featured-kicker"><span>START HERE</span><span>{featured.type} · {featured.readTime} read</span></span>
            <h2 id="featured-title">{featured.title}</h2>
            <p>{featured.description}</p>
            <Link className="public-text-link" to={`/guides/${featured.id}`}>Open the guide <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
          <div className="resources-featured-art" aria-hidden="true">
            <div className="resources-art-page"><span>ACADEMIC STRUCTURE</span><i /><i /><i /><i /><strong>Make the connections visible.</strong></div>
            <div className="resources-art-stamp">FIELD<br />NOTE 01</div>
          </div>
        </section>

        <section className="resources-library" aria-labelledby="library-title">
          <div className="resources-library-heading">
            <div><p className="public-eyebrow">Browse by need</p><h2 id="library-title">The resource library</h2></div>
            <span className="resources-result-count" aria-live="polite">{filteredResources.length} {filteredResources.length === 1 ? 'resource' : 'resources'}</span>
          </div>
          <div className="resources-filters">
            <label>
              <span>Content type</span>
              <span className="resources-select-wrap">
                <select value={selectedType} onChange={(event) => setSelectedType(event.target.value as (typeof types)[number])}>
                  {types.map((type) => <option key={type} value={type}>{type}</option>)}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </span>
            </label>
            <label>
              <span>For</span>
              <span className="resources-select-wrap">
                <select value={selectedAudience} onChange={(event) => setSelectedAudience(event.target.value as (typeof audiences)[number])}>
                  {audiences.map((audience) => <option key={audience} value={audience}>{audience}</option>)}
                </select>
                <ChevronDown size={15} aria-hidden="true" />
              </span>
            </label>
            {hasFilters && <button className="resources-clear" type="button" onClick={() => { setSelectedType('All types'); setSelectedAudience('All roles'); }}>Clear filters</button>}
          </div>

          <div className="resources-grid">
            {filteredResources.filter((resource) => resource.id !== featured.id).map((resource, index) => {
              const Icon = resource.icon;
              return (
                <article className="resource-card" key={resource.id}>
                  <div className="resource-card-top"><span className="resource-card-icon"><Icon size={17} aria-hidden="true" /></span><span>{resource.type} · {resource.readTime}</span></div>
                  <h3><Link to={`/guides/${resource.id}`}>{resource.title}</Link></h3>
                  <p>{resource.description}</p>
                  <div className="resource-card-meta"><span>{resource.audience.join(' · ')}</span><span>0{index + 1}</span></div>
                </article>
              );
            })}
          </div>
          {filteredResources.filter((resource) => resource.id !== featured.id).length === 0 && <p className="resources-empty">No additional resources match both filters. Try another role or content type.</p>}
        </section>

        <section className="resources-bottom-cta" aria-labelledby="resources-cta-title">
          <div><p className="public-eyebrow">For Schaid members</p><h2 id="resources-cta-title">Continue in your institution workspace.</h2><p>Sign in with the account your institution invited.</p></div>
          <Link
            className="public-button-primary"
            to="/login"
            onClick={() => trackContentCta({ pageSlug: '/resources', location: 'bottom_banner', variant: 'sign_in', category: 'resources' })}
          >
            Sign in to Schaid <ArrowRight size={16} aria-hidden="true" />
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
