Website Content Marketing & Conversion Implementation Spec


1. Objective

Build a modular, high-converting content hub and landing page system designed to turn organic readers into product signups or demo leads while maintaining strict brand consistency.

2. Brand & Visual Design System

Replace the bracketed tokens with your brand values before handing off.
• Color Tokens:
	• --bg-primary: [#FFFFFF] (Clean reading canvas)
	• --bg-surface: [#F8FAFC] (Cards, callout boxes, sticky sidebars)
	• --text-primary: [#0F172A] (High-contrast headings & body copy, min 4.5:1 ratio)
	• --text-muted: [#475569] (Metadata, captions, secondary labels)
	• --brand-primary: [#2563EB] (Primary CTAs, active states, key highlights)
	• --brand-primary-hover: [#1D4ED8]
	• --border-subtle: [#E2E8F0] (1px structural dividers)
• Typography:
	• Headings: [Brand Display Font, e.g., Plus Jakarta Sans / Inter], SemiBold/Bold, tight letter-spacing (-0.02em).
	• Body: [Brand Body Font, e.g., Inter], 17px–18px desktop (16px mobile), line-height 1.65, max line width 68ch for optimal readability.
• UI Styling Rules:
	• Consistent border radius (8px for buttons/inputs, 12px for cards/media containers).
	• Use real product UI screenshots, annotated workflows, or interactive embeds—avoid generic stock photography.

3. Core Page Templates to Implement


A. Editorial / SEO Guide Template (/blog/[slug] or /guides/[slug])

• Layout: 2-column desktop grid (68% main reading column + 32% sticky right rail), collapsing to 1 column on mobile.
• Above the Fold:
	• Category tag + estimated read time + last-updated date.
	• Outcome-focused H1 headline + 2-sentence executive summary (TL;DR box).
	• Author block with role/credentials for trust (E-E-A-T).
• Sticky Right Rail (Desktop):
	• Auto-generated Table of Contents (TOC) highlighting active scroll position.
	• Compact Branded Conversion Card: Headline tied to the article topic, 1-line value prop, and primary CTA button.
• In-Content Conversion Hooks:
	• Mid-Article Contextual Callout (after ~40% scroll): Branded card showing how the product solves the exact workflow discussed in the section, with an inline screenshot and "Try it free" / "See how it works" CTA.
	• End-of-Article Conversion Banner: Full-width branded banner with social proof (customer logo strip or G2/Capterra rating badge) + primary & secondary CTAs.

B. High-Intent Comparison & Use-Case Template (/vs/[competitor] or /solutions/[use-case])

• Hero Section:
	• Clear positioning headline ([Your Product] vs [Competitor] or [Your Product] for [Role/Industry]).
	• Primary CTA (Start Free Trial / Book a Demo) + friction-reducer microcopy (No credit card required or Setup in 3 minutes).
	• Interactive product preview or annotated hero UI shot.
• Structured Comparison Table:
	• Sticky header row comparing [Your Product] vs alternatives across key buyer criteria (pricing transparency, setup speed, core workflows, support).
• Proof & Risk Reversal:
	• 1–2 metric-driven customer quotes ("Cut onboarding time by 42%") directly above the final CTA block.

C. Resource Hub / Content Library (/resources)

• Filterable by Content Type (Guides, Templates, Case Studies, Comparisons) and Buyer Stage / Role.
• Featured "Start Here" card pinned at the top for highest-converting pillar content.

4. Reusable Conversion Components

Build these as standalone components so editors can drop them into any CMS post:
1. <InlineProductCTA />: Accepts eyebrow, headline, description, ctaText, ctaUrl, and productImage.
2. <MetricProofStrip />: Displays 3 customer logos + 1 verified outcome stat.
3. <InteractiveAssetEmbed />: Wrapper for ROI calculators, checklists, or interactive product tours (e.g., Arcade/Navattic iframe) with a clear post-interaction CTA.
4. <MobileStickyBar />: Subtle bottom bar on mobile viewports appearing after 30% scroll with a single high-contrast CTA button (dismissible).

5. Technical, SEO & Analytics Requirements

• Performance: Core Web Vitals passing (LCP < 2.5s, CLS < 0.1); lazy-load below-the-fold images in WebP/AVIF.
• Structured Data (JSON-LD): Automatically inject Article, BreadcrumbList, and FAQPage schema where applicable.
• CTA Tracking (GA4 / PostHog / Segment): Fire custom event content_cta_click with properties:
	• page_slug
	• cta_location (hero, sticky_rail, mid_article, bottom_banner, mobile_bar)
	• cta_variant
	• content_category
• Attribution: Persist first-touch and last-touch utm_* parameters and first_content_landing_page into signup/demo form hidden fields.