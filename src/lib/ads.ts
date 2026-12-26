import { fetchApi } from './api';

export type AdPlacement = 'hero' | 'hero_mobile' | 'offers' | 'mega_menu' | 'listing_feed';

export type AdHeroBanner = {
  id: number;
  title: string;
  desktopImage: string;
  /** Always set — the API falls back to the desktop image when no mobile creative exists. */
  mobileImage: string;
  /** Targeted audience (buy / rent / services / projects); null = all / fallback. */
  audience?: string | null;
  linkType: 'preset' | 'custom';
  linkPreset: string | null;
  linkCustom: string | null;
};

// Keys must match ADS_LINK_PRESETS in the CRM. Site owns templates.
export const ADS_LINK_TEMPLATES: Record<string, string> = {
  'buy-apartments': '/apartments-for-sale-in-{city}',
  'buy-villas': '/villas-for-sale-in-{city}',
  'buy-independent-houses': '/independent-houses-for-sale-in-{city}',
  'buy-plots': '/plots-for-sale-in-{city}',
  'buy-farmlands': '/farmlands-for-sale-in-{city}',
  'buy-commercial': '/commercial-spaces-for-sale-in-{city}',
  'buy-industrial': '/industrial-spaces-for-sale-in-{city}',
  rent: '/properties-for-rent-in-{city}',
  'rent-apartments': '/apartments-for-rent-in-{city}',
  'rent-villas': '/villas-for-rent-in-{city}',
  'rent-independent-houses': '/independent-houses-for-rent-in-{city}',
  'rent-commercial': '/commercial-spaces-for-rent-in-{city}',
  'rent-industrial': '/industrial-spaces-for-rent-in-{city}',
  'rent-coworking': '/coworking-for-rent-in-{city}',
  projects: '/projects',
  'services-property-management': '/services/property-management',
  'services-liaisoning': '/services/liaisoning',
  'services-brokerage': '/services/professional-brokerage-services',
  'services-financial': '/services/financial-assistance',
  'services-nri': '/services/nri-property-investment',
  'post-property': '/post-property',
  contact: '/contact-us',
  home: '/',
};

export function resolveAdHref(banner: AdHeroBanner, citySlug: string): string {
  if (banner.linkType === 'custom' && banner.linkCustom?.startsWith('/')) {
    return banner.linkCustom;
  }
  const template = (banner.linkPreset && ADS_LINK_TEMPLATES[banner.linkPreset]) || '/';
  return template.replace('{city}', citySlug);
}

/**
 * Ads targeted at `audience`, or — when none are — the untargeted fallback
 * ads. Keeps the API's sort order.
 */
export function adsForAudience(ads: AdHeroBanner[], audience: string): AdHeroBanner[] {
  const targeted = ads.filter((a) => a.audience === audience);
  return targeted.length > 0 ? targeted : ads.filter((a) => !a.audience);
}

/**
 * The phone banners that really belong to `hero_mobile`. An API without that
 * placement answers with the hero ads instead; ad ids are unique across
 * placements, so any id also in the hero set is one of those.
 */
export function onlyPhoneBanners(phone: AdHeroBanner[], hero: AdHeroBanner[]): AdHeroBanner[] {
  const heroIds = new Set(hero.map((ad) => ad.id));
  return phone.filter((ad) => !heroIds.has(ad.id));
}

export async function getAdsBanners(placement: AdPlacement = 'hero'): Promise<AdHeroBanner[]> {
  const res = await fetchApi<{ items: AdHeroBanner[]; total: number }>(
    `/ads?placement=${encodeURIComponent(placement)}`,
  );
  return Array.isArray(res?.items) ? res.items : [];
}

// Client components (header, listing feed) share one request per placement
// per page load instead of re-fetching on every mount.
const clientCache = new Map<AdPlacement, Promise<AdHeroBanner[]>>();

export function getAdsBannersCached(placement: AdPlacement): Promise<AdHeroBanner[]> {
  let pending = clientCache.get(placement);
  if (!pending) {
    pending = getAdsBanners(placement).catch(() => {
      clientCache.delete(placement); // let a later mount retry
      return [];
    });
    clientCache.set(placement, pending);
  }
  return pending;
}
