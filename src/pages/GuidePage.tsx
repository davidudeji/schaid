import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, X } from 'lucide-react';
import { Link, Navigate, useParams } from 'react-router-dom';
import schaidLogo from '../assets/schaid.png';
import { resources } from '../content/marketingResources';
import { trackContentCta } from '../lib/contentMarketing';

export default function GuidePage() {
  const { slug } = useParams();
  const resource = resources.find((item) => item.id === slug);
  const [activeSection, setActiveSection] = useState('');
  const [showMobileBar, setShowMobileBar] = useState(false);
  const [dismissedMobileBar, setDismissedMobileBar] = useState(false);
  const sectionIds = useMemo(
    () => resource?.sections.map((_, index) => `${resource.id}-section-${index + 1}`) ?? [],
    [resource],
  );

  useEffect(() => {
    if (!resource) return;

    const previousTitle = document.title;
    const descriptionTag = document.querySelector<HTMLMetaElement>('meta[name="description"]');
    const previousDescription = descriptionTag?.content;
    const existingCanonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    const canonical = existingCanonical ?? document.createElement('link');
    const createdCanonical = existingCanonical === null;
    if (createdCanonical) {
      canonical.rel = 'canonical';
      document.head.append(canonical);
    }
    const previousCanonical = canonical?.href;
    const schema = document.createElement('script');
    schema.id = 'marketing-guide-schema';
    schema.type = 'application/ld+json';
    const pageUrl = `${window.location.origin}/guides/${resource.id}`;
    schema.textContent = JSON.stringify([
      {
        '@context': 'https://schema.org',
        '@type': 'Article',
        headline: resource.title,
        description: resource.description,
        author: { '@type': 'Organization', name: 'Schaid product team' },
        publisher: { '@type': 'Organization', name: 'Schaid' },
        mainEntityOfPage: { '@type': 'WebPage', '@id': pageUrl },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin },
          { '@type': 'ListItem', position: 2, name: 'Resources', item: `${window.location.origin}/resources` },
          { '@type': 'ListItem', position: 3, name: resource.title, item: pageUrl },
        ],
      },
    ]);

    document.title = `${resource.title} | Schaid`;
    descriptionTag?.setAttribute('content', resource.description);
    canonical.href = pageUrl;
    document.head.append(schema);

    return () => {
      document.title = previousTitle;
      if (previousDescription !== undefined) descriptionTag?.setAttribute('content', previousDescription);
      if (createdCanonical) canonical.remove();
      else if (previousCanonical) canonical.href = previousCanonical;
      document.getElementById('marketing-guide-schema')?.remove();
    };
  }, [resource]);

  useEffect(() => {
    if (!sectionIds.length) return;
    setActiveSection(sectionIds[0]);
    const targets = sectionIds
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);
    if (!('IntersectionObserver' in window)) return;

    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible[0]) setActiveSection(visible[0].target.id);
    }, { rootMargin: '-14% 0px -68% 0px', threshold: 0 });
    targets.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [sectionIds]);

  useEffect(() => {
    const updateVisibility = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight;
      setShowMobileBar(scrollable > 0 && window.scrollY / scrollable >= 0.3);
    };
    updateVisibility();
    window.addEventListener('scroll', updateVisibility, { passive: true });
    window.addEventListener('resize', updateVisibility);
    return () => {
      window.removeEventListener('scroll', updateVisibility);
      window.removeEventListener('resize', updateVisibility);
    };
  }, []);

  if (!resource) return <Navigate to="/resources" replace />;

  const category = resource.type.toLowerCase();
  return (
    <div className="public-site">
      <a className="public-skip-link" href="#guide-content">Skip to article</a>
      <nav className="public-nav" aria-label="Primary navigation">
        <div className="public-nav-inner">
          <Link to="/" className="public-wordmark" aria-label="Schaid home"><img src={schaidLogo} alt="Schaid" /></Link>
          <div className="public-nav-links"><Link to="/">Platform</Link><Link to="/resources" aria-current="page">Resources</Link></div>
          <Link
            className="public-nav-cta"
            to="/login"
            onClick={() => trackContentCta({ pageSlug: `/guides/${resource.id}`, location: 'hero', variant: 'sign_in', category })}
          >
            Sign in <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </nav>

      <main id="guide-content" className="guide-main">
        <nav className="guide-breadcrumbs" aria-label="Breadcrumb">
          <Link to="/">Home</Link><ChevronRight size={13} aria-hidden="true" /><Link to="/resources">Resources</Link><ChevronRight size={13} aria-hidden="true" /><span aria-current="page">{resource.title}</span>
        </nav>

        <header className="guide-header">
          <span className="guide-category"><BookOpen size={14} aria-hidden="true" />{resource.type}</span>
          <span className="guide-reading-time">{resource.readTime} read</span>
          <h1>{resource.title}</h1>
          <p className="guide-summary">{resource.description} This guide offers a few concrete ways to keep the work understandable and connected.</p>
          <div className="guide-byline">
            <span className="guide-author-mark" aria-hidden="true">S</span>
            <span><strong>Schaid product team</strong><small>Product guidance · For {resource.audience.join(', ')}</small></span>
          </div>
        </header>

        <div className="guide-layout">
          <article className="guide-article">
            <section className="guide-summary-box" aria-labelledby="guide-summary-title">
              <span>IN BRIEF</span>
              <p id="guide-summary-title">{resource.description} Start with the context your institution agrees on, then make the steps and responsibilities clear to everyone involved.</p>
            </section>

            {resource.sections.map((section, index) => (
              <section className="guide-article-section" id={sectionIds[index]} key={section.title}>
                <span className="guide-section-index">0{index + 1} / {resource.sections.length.toString().padStart(2, '0')}</span>
                <h2>{section.title}</h2>
                {index === 0 && <p className="guide-section-intro">{resource.description}</p>}
                <ul>
                  {section.points.map((point) => <li key={point}><Check size={17} aria-hidden="true" />{point}</li>)}
                </ul>
              </section>
            ))}

            <aside className="guide-inline-cta" aria-label="Explore the Schaid workspace">
              <span>PUT THE WORK IN CONTEXT</span>
              <h2>Bring this workflow into one institution workspace.</h2>
              <p>Schaid connects academic, teaching, and research work with institution-scoped access.</p>
              <Link
                to="/login"
                onClick={() => trackContentCta({ pageSlug: `/guides/${resource.id}`, location: 'mid_article', variant: 'open_workspace', category })}
              >
                Sign in to your workspace <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </aside>

            <section className="guide-end-cta">
              <span>KEEP GOING</span>
              <h2>Continue this work in Schaid.</h2>
              <p>Access is for people invited by their institution. Sign in with your institution account to continue.</p>
              <div>
                <Link
                  className="public-button-primary"
                  to="/login"
                  onClick={() => trackContentCta({ pageSlug: `/guides/${resource.id}`, location: 'bottom_banner', variant: 'sign_in', category })}
                >
                  Sign in to Schaid <ArrowRight size={16} aria-hidden="true" />
                </Link>
                <Link className="guide-secondary-link" to="/resources">More resources <ArrowRight size={14} aria-hidden="true" /></Link>
              </div>
            </section>
          </article>

          <aside className="guide-rail">
            <div className="guide-rail-inner">
              <span className="guide-rail-label">IN THIS GUIDE</span>
              <nav aria-label="Table of contents">
                <ol>{resource.sections.map((section, index) => (
                  <li key={section.title}><a href={`#${sectionIds[index]}`} aria-current={activeSection === sectionIds[index] ? 'location' : undefined}><span>0{index + 1}</span>{section.title}</a></li>
                ))}</ol>
              </nav>
              <div className="guide-rail-cta">
                <span>FOR SCHAID MEMBERS</span>
                <h2>One place for connected academic work.</h2>
                <p>Sign in with the account your institution invited.</p>
                <Link
                  to="/login"
                  onClick={() => trackContentCta({ pageSlug: `/guides/${resource.id}`, location: 'sticky_rail', variant: 'sign_in', category })}
                >
                  Sign in <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
            </div>
          </aside>
        </div>

        <div className="guide-back-link"><Link to="/resources"><ArrowLeft size={15} aria-hidden="true" /> Back to all resources</Link></div>
      </main>

      {showMobileBar && !dismissedMobileBar && (
        <aside className="guide-mobile-bar" aria-label="Sign in to your institution workspace">
          <Link
            to="/login"
            onClick={() => trackContentCta({ pageSlug: `/guides/${resource.id}`, location: 'mobile_bar', variant: 'sign_in', category })}
          >
            Sign in to Schaid <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <button type="button" aria-label="Dismiss sign-in bar" onClick={() => setDismissedMobileBar(true)}><X size={17} /></button>
        </aside>
      )}
    </div>
  );
}
