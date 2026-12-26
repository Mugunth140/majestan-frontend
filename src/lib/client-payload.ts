import type { HomePageData, PropertySearchItem } from "@/lib/api";
import type { SeoProperty } from "@/lib/api/property-by-slug";

/*
 * Anything a server page hands to a client component is copied into the HTML.
 * These keep whole API records (every column, some of them two or three times
 * under different names) out of that copy.
 */

/** A listing as the gallery, action bar and finance card use it. */
export function clientProperty(property: SeoProperty): SeoProperty {
  const { id, propertyCode, slug, canonicalSlug, title, propertyType, listingType, status, price, city, images } = property;
  return { id, propertyCode, slug, canonicalSlug, title, propertyType, listingType, status, price, city, images } as SeoProperty;
}

/** Search results as listing cards use them: no description, no second copies, no empty details. */
export function clientListingItem(item: PropertySearchItem): PropertySearchItem {
  if (item.listingKind === "project") return item;
  const slim: PropertySearchItem = { ...item };
  // The card's locality is already in `sublocation`.
  for (const key of ["description", "propertyLocations", "__propertyLocations__"]) delete slim[key];
  if (Array.isArray(slim.images) && slim.images.length)
    for (const key of ["propertyImages", "__propertyImages__"]) delete slim[key];
  // The one the card reads first (see getDetails in property-listing-adapter).
  const details = slim.__propertyDetails__ ?? slim.propertyDetails ?? slim.details;
  if (details && typeof details === "object") {
    for (const key of ["propertyDetails", "details"]) delete slim[key];
    slim.__propertyDetails__ = Object.fromEntries(Object.entries(details).filter(([, value]) => value != null));
  }
  return slim;
}

const OVERVIEWS_PER_CITY = 3;

/** Home data without the locality write-ups the page can't show (it shows three, for one city). */
export function clientHomeData(data: HomePageData): HomePageData {
  const kept = new Map<string, number>();
  const sublocations = data.filters.sublocations.map(({ description, ...place }) => {
    const shown = kept.get(place.city) ?? 0;
    if (!description?.trim() || shown >= OVERVIEWS_PER_CITY) return place;
    kept.set(place.city, shown + 1);
    return { ...place, description };
  });
  return { ...data, filters: { ...data.filters, sublocations } };
}
