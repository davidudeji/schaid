type ContentCtaEvent = {
  pageSlug: string;
  location: 'hero' | 'sticky_rail' | 'mid_article' | 'bottom_banner' | 'mobile_bar';
  variant: string;
  category: string;
};

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
  }
}

export function trackContentCta({ pageSlug, location, variant, category }: ContentCtaEvent) {
  if (typeof window === 'undefined') return;

  window.dataLayer?.push({
    event: 'content_cta_click',
    page_slug: pageSlug,
    cta_location: location,
    cta_variant: variant,
    content_category: category,
  });
}
