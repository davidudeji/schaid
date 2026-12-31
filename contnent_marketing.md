# Schaid public website: content and conversion system

## Purpose and audience

Help institution leaders, academic administrators, lecturers, and researchers understand where Schaid fits in their work, then direct invited members to the correct next step. The current public conversion goal is **sign in**. There is no public trial, demo-booking flow, or lead form, so the site must not imply that one exists.

The site must describe the approved Schaid scope in `schaid_prd.md`. In particular, do not advertise fees/payments, admissions, HR/payroll, inventory, library circulation, parent portals, customer results, customer logos, ratings, prices, or setup guarantees as available or proven.

## Brand and design direction

- **Aesthetic:** institutional editorial — restrained academic typography, carefully ruled information, strong navy fields, and a precise electric-blue workflow line.
- **Differentiation anchor:** an illustrated, connected institution-workflow map, rather than a stock education photograph or generic SaaS dashboard.
- **Fonts:** Inter Tight for display and section headings; Inter for reading text; IBM Plex Mono for compact labels. These follow Schaid's existing brand system and are already loaded by `index.html`.
- **Brand tokens:** institutional navy `#0B1B3A`, electric blue `#0866F5`, academic blue `#174A91`, soft blue `#EAF2FF`; neutral canvas `#F9FAFB`, white surfaces, primary text `#101828`, body text `#475467`, structural border `#E4E7EC`. Use the semantic tokens in `src/styles/brand-theme.css`; do not recreate a competing palette.
- **Reading and interaction:** article text around 15–17px with generous line height and a readable measure; visible keyboard focus; responsive navigation and layouts; reduced-motion support. Keep the primary action explicit and avoid unsupported friction claims.
- **Design feasibility (DFII):** Impact 4 + Fit 5 + Feasibility 4 + Performance 4 − Consistency risk 2 = **15**. The restrained, token-based treatment fits the brand and existing React/Vite stack.

## Public information architecture

| Route | Purpose | Primary action |
|---|---|---|
| `/` | Explain Schaid's connected academic, teaching, and research workflows and institution-scoped access | Open workspace / sign in |
| `/resources` | Filter practical resources by content type and institutional role; feature the academic-structure guide as “Start here” | Read a guide |
| `/guides/:slug` | Publish an individual, shareable guide with a reading rail, contextual sign-in actions, and breadcrumb navigation | Sign in to the institution workspace |

Use plain, audience-oriented language. The homepage groups capabilities by connected institutional workflows, not an exhaustive ERP feature checklist. The resources library currently offers guides, checklists, workflows, and explainers for institution leaders, administrators, lecturers, and researchers.

## Editorial guide template

Every guide uses a distinct URL and includes its category, estimated read time, outcome-oriented H1, concise summary, transparent “Schaid product team” byline, readable article sections, and a desktop table of contents with active-section indication. The right rail contains one compact sign-in card; a contextual in-article CTA and a clear end-of-article CTA repeat the same next step. A dismissible mobile sign-in bar appears after 30% scroll progress.

Only publish information supported by product requirements or reviewed product behavior. Do not invent personal author credentials, publication dates, outcome metrics, customer proof, screenshots, testimonials, or G2/Capterra ratings. Add real media only after product screenshots or approved interactive assets exist. Add comparison pages only after claims, alternatives, pricing, and evidence are confirmed.

## Search, measurement, and attribution

- Guide pages emit `Article` and `BreadcrumbList` JSON-LD matching the rendered title, copy, URL, and author. FAQ markup is omitted unless a page has genuine, visible FAQs and the applicable Google eligibility is confirmed; it is not a general SEO guarantee.
- Each public CTA emits `content_cta_click` to an existing Google Tag Manager `dataLayer`, when configured, with `page_slug`, `cta_location`, `cta_variant`, and `content_category`. Do not claim analytics are delivered until a provider/container is configured and verified.
- Current CTA locations are `hero`, `sticky_rail`, `mid_article`, `bottom_banner`, and `mobile_bar`.
- Persisting first-/last-touch UTMs and a first content landing page belongs on a future public signup/demo form. No such form exists now; do not capture or retain attribution data without a defined form and privacy/consent review.
- Measure Core Web Vitals using field data where available: good experience targets are LCP ≤2.5s, INP ≤200ms, and CLS ≤0.1 at the 75th percentile. A CSS illustration and small brand mark avoid a large hero image. Lazy-load any future below-the-fold media.

## Current implementation and next gates

Implemented in the React/Vite application:

- The homepage now communicates the approved product scope, gives invited members a clear sign-in action, and links to resources instead of routing public visitors into authenticated administration screens.
- `/resources` provides a featured starting point and working type/role filters.
- Five guide URLs share a responsive editorial layout, sticky table of contents, in-article and end CTAs, mobile sticky bar, page metadata, and Article/BreadcrumbList structured data.
- CTA events use the existing `dataLayer` if one is present; no analytics vendor is presumed.

Before expanding the system, verify real-page Core Web Vitals, configure and test a production analytics container, and publish reviewed product screenshots and any real author details. Build signup/demo attribution only alongside an approved form and privacy treatment. Add comparison pages only after the product owner approves comparison criteria and supportable evidence.
