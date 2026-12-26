/**
 * "Popular Searches" in the footer, built from live inventory instead of a
 * hand-written list of localities, so every chip lands on a listing page
 * that actually has listings.
 *
 * The root layout aggregates the PSEO inventory snapshot into counts per
 * (Buy/Rent, type, city, locality) on the server; the footer then picks the
 * visitor's city out of those counts on the client.
 */

import { buildPseoSlug, PROPERTY_TYPES, toLocationSlug, type PropertyTypeSlug } from "@/lib/seo-urls";

/** One aggregated inventory bucket. Short keys: this ships on every page. */
export type InventoryCount = {
  /** "Sell" | "Rent" */
  l: "Sell" | "Rent";
  /** DB property type, e.g. "apartment" */
  t: string;
  /** City display name, e.g. "Coimbatore" */
  c: string;
  /** Locality display name, or null when the listing has none */
  s: string | null;
  /** Number of live listings in the bucket */
  n: number;
};

export type PopularLink = { label: string; href: string };

export type PopularGroup = {
  key: string;
  title: string;
  links: PopularLink[];
};

type InventoryRow = {
  listingType: string;
  propertyType: string;
  city: string | null;
  locality: string | null;
};

/** A category or link needs at least this many live listings to show. */
export const MIN_LISTINGS = 1;
/** Locality links per category; the rail scrolls, the cards don't. */
const MAX_LOCALITIES = 8;


const placeKey = (v: string | null | undefined) =>
  (v ?? "").toLowerCase().replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();

/** DB type → URL slug, e.g. "individual_portion" → "independent-houses". */
const SLUG_BY_TYPE = new Map<string, PropertyTypeSlug>(
  (Object.entries(PROPERTY_TYPES) as [PropertyTypeSlug, { apiValue: string }][])
    .filter(([, v]) => v.apiValue)
    .map(([slug, v]) => [v.apiValue, slug]),
);

/** What people actually type: "Flats", not "Apartments". */
const TYPE_LABEL: Record<string, string> = {
  apartment: "Flats",
  villa: "Villas",
  individual_portion: "Independent Houses",
  portion: "Individual Portions",
  plot: "Plots",
  farmland: "Farmlands",
  commercial: "Commercial Spaces",
  industrial: "Industrial Spaces",
  coworking: "Coworking Spaces",
};

/** Tie-break order when two categories have the same number of listings. */
const TYPE_ORDER = ["apartment", "villa", "individual_portion", "portion", "plot", "farmland", "commercial", "industrial", "coworking"];

/**
 * A place name as headings show it (the SEO engine's displayName): every word
 * starts upper case ("Saibaba colony" → "Saibaba Colony"). A shouted name
 * ("SAI BABA COLONY", "GOBALAPURAM") is title-cased; a short one-word acronym
 * ("SIDCO", "OMR") and mixed case ("RS Puram") are kept.
 */
export const displayName = (v: string) => {
  const name = v.trim().replace(/\s+/g, " ");
  const shouted = name === name.toUpperCase() && /[A-Z]{6}|[A-Z]\s+[A-Z]/.test(name);
  return (shouted ? name.toLowerCase() : name).replace(/(^|[\s\-(./])([a-z])/g, (_, before, letter) => before + letter.toUpperCase());
};

/**
 * A locality without its city, as listing URLs name it: "Pallavaram, Chennai"
 * and "Pallavaram" are one place (the backend's localityLabel does the same).
 */
export const localityName = (locality: string, city: string) => {
  const cleaned = locality.trim().replace(/[,\s]+$/, "");
  const escaped = city.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return cleaned.replace(new RegExp(`\\s*,\\s*${escaped}$`, "i"), "").trim() || cleaned;
};

/**
 * Localities a city's footer links first, in this order, whenever they have
 * listings (an SEO review asked for these Chennai areas, 2026-12-18).
 */
const FEATURED_LOCALITIES: Record<string, string[]> = {
  chennai: ["Sholinganallur", "OMR", "Porur", "Medavakkam", "Tambaram", "Pallavaram", "Velachery"],
};

/**
 * Collapse raw inventory rows (one per listing) into counts per
 * (Buy/Rent, type, city, locality). Rows without a city or with a type
 * that has no listing URL are dropped.
 */
/** The fields of a published project that Popular Searches needs. */
export type ProjectInventoryItem = {
  city: string | null;
  sublocation: string | null;
  projectType: string | null;
};

/**
 * Projects as inventory rows. Listing pages show projects next to
 * properties, but the property snapshot leaves them out, so a city with only
 * projects (Chennai) had no searches and showed another city's.
 */
export function projectInventoryRows(projects: ProjectInventoryItem[]): InventoryRow[] {
  return projects
    .filter((p) => p.projectType)
    .map((p) => ({ listingType: "Sell", propertyType: p.projectType!, city: p.city, locality: p.sublocation }));
}

export function aggregateInventory(rows: InventoryRow[]): InventoryCount[] {
  const buckets = new Map<string, InventoryCount>();
  for (const row of rows) {
    const l = row.listingType === "Rent" ? "Rent" : row.listingType === "Sell" ? "Sell" : null;
    if (!l || !SLUG_BY_TYPE.has(row.propertyType) || !placeKey(row.city)) continue;
    const s = placeKey(row.locality) ? displayName(localityName(row.locality!, row.city!)) : null;
    const key = [l, row.propertyType, placeKey(row.city), placeKey(s)].join("|");
    const bucket = buckets.get(key);
    if (bucket) bucket.n += 1;
    else buckets.set(key, { l, t: row.propertyType, c: displayName(row.city!), s, n: 1 });
  }
  return [...buckets.values()];
}

/**
 * The same counts with only the localities the footer can link: each
 * category's top MAX_LOCALITIES per city. The rest are added up without a
 * name, so totals (and the footer) don't change. Every page carries these.
 */
export function footerInventory(counts: InventoryCount[]): InventoryCount[] {
  const categories = new Map<string, InventoryCount[]>();
  for (const c of counts) {
    const key = [c.l, c.t, placeKey(c.c)].join("|");
    categories.set(key, [...(categories.get(key) ?? []), c]);
  }
  return [...categories.values()].flatMap((rows) => {
    const featured = FEATURED_LOCALITIES[toLocationSlug(rows[0].c)] ?? [];
    const named = rows
      .filter((c) => c.s)
      .sort((a, b) => localityRank(featured, a.s!) - localityRank(featured, b.s!) || b.n - a.n || a.s!.localeCompare(b.s!));
    const kept = named.slice(0, MAX_LOCALITIES);
    const rest = [...named.slice(MAX_LOCALITIES), ...rows.filter((c) => !c.s)].reduce((n, c) => n + c.n, 0);
    return rest ? [...kept, { ...rows[0], s: null, n: rest }] : kept;
  });
}

const localityRank = (featured: string[], name: string) => {
  const i = featured.findIndex((f) => placeKey(f) === placeKey(name));
  return i < 0 ? featured.length : i;
};

/**
 * Every category ("Flats for Sale", "Commercial Spaces for Rent"…) the city
 * has listings in: Buy before Rent, busiest first within each. A category
 * links its busiest localities. Anything under MIN_LISTINGS listings is left out. Falls back
 * to the city with the most listings when the requested city has none.
 */
export function buildPopularSearches(
  counts: InventoryCount[],
  city: string | null | undefined,
): { city: string; groups: PopularGroup[] } | null {
  if (counts.length === 0) return null;

  let inCity = counts.filter((c) => placeKey(c.c) === placeKey(city));
  if (inCity.length === 0) {
    const totals = new Map<string, number>();
    for (const c of counts) totals.set(placeKey(c.c), (totals.get(placeKey(c.c)) ?? 0) + c.n);
    const busiest = [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
    inCity = counts.filter((c) => placeKey(c.c) === busiest);
  }
  const cityName = inCity[0].c;
  const citySlug = toLocationSlug(cityName);
  const featured = FEATURED_LOCALITIES[citySlug] ?? [];
  const rank = (name: string) => localityRank(featured, name);

  type Category = {
    l: "Sell" | "Rent";
    t: string;
    total: number;
    places: Map<string, { name: string; n: number }>;
  };
  const categories = new Map<string, Category>();
  for (const c of inCity) {
    const key = `${c.l}|${c.t}`;
    const cat = categories.get(key) ?? { l: c.l, t: c.t, total: 0, places: new Map() };
    cat.total += c.n;
    if (c.s) {
      const place = cat.places.get(placeKey(c.s)) ?? { name: c.s, n: 0 };
      place.n += c.n;
      cat.places.set(placeKey(c.s), place);
    }
    categories.set(key, cat);
  }

  const groups = [...categories.values()]
    .filter((cat) => cat.total >= MIN_LISTINGS)
    .sort(
      (a, b) =>
        (a.l === b.l ? 0 : a.l === "Sell" ? -1 : 1) ||
        b.total - a.total ||
        TYPE_ORDER.indexOf(a.t) - TYPE_ORDER.indexOf(b.t),
    )
    .map((cat): PopularGroup => {
      const typeSlug = SLUG_BY_TYPE.get(cat.t)!;
      const places = [...cat.places.values()]
        .filter((p) => p.n >= MIN_LISTINGS)
        .sort((a, b) => rank(a.name) - rank(b.name) || b.n - a.n || a.name.localeCompare(b.name))
        .slice(0, MAX_LOCALITIES);
      return {
        key: `${cat.l}-${cat.t}`,
        title: `${TYPE_LABEL[cat.t] ?? PROPERTY_TYPES[typeSlug].label} for ${cat.l === "Sell" ? "Sale" : "Rent"}`,
        links: places.map((p) => ({
          label: p.name,
          href: `/${buildPseoSlug(cat.l, typeSlug, citySlug, p.name)}`,
        })),
      };
    })
    // A category whose listings have no locality has nothing to link.
    .filter((group) => group.links.length > 0);

  // The city's featured localities, each to its all-types sale page. Only
  // localities with listings: an empty page is noindexed and wastes the link.
  const forSale = new Map<string, number>();
  for (const c of inCity)
    if (c.l === "Sell" && c.s) forSale.set(placeKey(c.s), (forSale.get(placeKey(c.s)) ?? 0) + c.n);
  const featuredLinks = featured
    .filter((name) => (forSale.get(placeKey(name)) ?? 0) >= MIN_LISTINGS)
    .map((name) => ({ label: name, href: `/${buildPseoSlug("Sell", "properties", citySlug, name)}` }));
  if (featuredLinks.length)
    groups.unshift({ key: "featured-localities", title: "Properties for Sale", links: featuredLinks });

  return groups.length ? { city: cityName, groups } : null;
}

const FOOTER_BUY: [string, string][] = [
  ["apartment", "Apartments"],
  ["villa", "Villas"],
  ["individual_portion", "Independent Houses"],
  ["plot", "Plots"],
  ["farmland", "Farmlands"],
  ["commercial", "Commercial Spaces"],
  ["industrial", "Industrials"],
];
const FOOTER_RENT: [string, string][] = [
  ["commercial", "Commercial"],
  ["industrial", "Industrial"],
  ["apartment", "Apartment"],
  ["villa", "Villa"],
  ["individual_portion", "Independent House"],
];

/**
 * The footer's Buy and Rent links for a city: its city-wide listing pages, only
 * for types it has listings in (a Chennai page linked Coimbatore's). Without
 * counts every type is linked, as before.
 */
export function footerCityLinks(
  counts: InventoryCount[],
  city: string,
): { buy: [string, string][]; rent: [string, string][] } {
  const citySlug = toLocationSlug(city);
  const inCity = counts.filter((c) => placeKey(c.c) === placeKey(city));
  const links = (l: "Sell" | "Rent", types: [string, string][]) =>
    types
      .filter(([t]) => !counts.length || inCity.some((c) => c.l === l && c.t === t))
      .map(([t, label]): [string, string] => [label, `/${buildPseoSlug(l, SLUG_BY_TYPE.get(t)!, citySlug)}`]);
  return { buy: links("Sell", FOOTER_BUY), rent: links("Rent", FOOTER_RENT) };
}
