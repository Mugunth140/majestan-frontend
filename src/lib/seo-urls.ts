// src/lib/seo-urls.ts
import { sizeStepsFor } from "./resale-steps";

export const LISTING_TYPES = {
  SELL: "for-sale",
  RENT: "for-rent",
} as const;

// Map frontend URL slugs to backend API property types and readable labels
// apiValue MUST match DB enum values in property.entity.ts:
//   'apartment','villa','plot','commercial','industrial','individual_portion','portion','farmland','coworking','other'
export const PROPERTY_TYPES = {
  properties: { apiValue: "", label: "Properties" },
  apartments: { apiValue: "apartment", label: "Apartments" },
  villas: { apiValue: "villa", label: "Villas" },
  "independent-houses": { apiValue: "individual_portion", label: "Individual Houses" },
  "individual-portions": { apiValue: "portion", label: "Individual Portions" },
  plots: { apiValue: "plot", label: "Plots" },
  "farm-houses": { apiValue: "farm_house", label: "Farm Houses" },
  farmlands: { apiValue: "farmland", label: "Farmlands" },
  "commercial-spaces": { apiValue: "commercial", label: "Commercial Spaces" },
  "industrial-spaces": { apiValue: "industrial", label: "Industrial Spaces" },
  coworking: { apiValue: "coworking", label: "Coworking" },
} as const;

/**
 * A type as listing-page headings name it (the SEO engine's TYPE_LABELS). The
 * search UI keeps its own wording ("Individual Houses"); text that search
 * engines read next to the heading must match it.
 */
const LISTING_HEADING_LABELS: Partial<Record<keyof typeof PROPERTY_TYPES, string>> = {
  "independent-houses": "Independent Houses",
  coworking: "Co-Working Spaces",
};
export const listingTypeLabel = (slug: keyof typeof PROPERTY_TYPES): string =>
  LISTING_HEADING_LABELS[slug] ?? PROPERTY_TYPES[slug].label;

export type ListingTypeSlug = (typeof LISTING_TYPES)[keyof typeof LISTING_TYPES];
export type PropertyTypeSlug = keyof typeof PROPERTY_TYPES;

// Property types that support bedroom (BHK) segmentation
export const BEDROOM_PROPERTY_TYPE_SLUGS: PropertyTypeSlug[] = [
  "apartments",
  "villas",
  "independent-houses",
  "individual-portions",
  "farm-houses",
];

// BHK options for PSEO page generation (1-BHK excluded from indexable PSEO pages)
export const PSEO_BEDROOM_OPTIONS = [2, 3, 4] as const;

// Property types rendered as ONE anchored page (/:slug with #sections).
// Multi-page types (apartment, villa, individual_portion) keep separate
// subpage URLs. Values are DB apiValues (property.entity.ts).
export const SINGLE_PAGE_TYPES: ReadonlySet<string> = new Set([
  "plot",
  "farmland",
  "commercial",
  "industrial",
  "coworking",
  "other",
]);

export function isSinglePageType(propertyType: string): boolean {
  return SINGLE_PAGE_TYPES.has(propertyType);
}

/** Rent listings of every type render as one anchored page. */
export function isRentListingType(listingType: unknown): boolean {
  return typeof listingType === "string" && listingType.trim().toLowerCase() === "rent";
}

export function isSinglePageProperty(property: {
  propertyType: string;
  listingType?: string | null;
}): boolean {
  return isSinglePageType(property.propertyType) || isRentListingType(property.listingType);
}

// ---------------------------------------------------------------------------
// RENT HUBS (mirrors the backend's rent-hubs.util.ts)
//   use hubs   office-spaces-for-rent-in-[place-]coimbatore
//   road hubs  {type}-for-rent-in-avinashi-road-coimbatore (road zones from the CRM)
// ---------------------------------------------------------------------------
export const RENT_USE_HUBS = {
  "office-spaces": { use: "office", typeSlug: "commercial-spaces", label: "Office Spaces", pattern: /office/ },
  shops: { use: "shop", typeSlug: "commercial-spaces", label: "Shops", pattern: /(^|[^a-z])shops?([^a-z]|$)/ },
  showrooms: { use: "showroom", typeSlug: "commercial-spaces", label: "Showrooms", pattern: /show ?rooms?/ },
  // Warehouses are listed as commercial and industrial space.
  warehouses: { use: "warehouse", typeSlug: "properties", label: "Warehouses", pattern: /ware ?houses?|godown|storage|logistic/ },
} as const satisfies Record<string, { use: string; typeSlug: PropertyTypeSlug; label: string; pattern: RegExp }>;
export type RentUseHubSlug = keyof typeof RENT_USE_HUBS;
const RENT_USE_TYPES: Record<RentUseHubSlug, readonly string[]> = {
  "office-spaces": ["commercial"],
  shops: ["commercial"],
  showrooms: ["commercial"],
  warehouses: ["commercial", "industrial"],
};

/** Use hubs a rent listing belongs to, from its type and CRM "property use". */
export function rentUseHubsFor(propertyType: string, propertyUse: unknown): RentUseHubSlug[] {
  const use = String(propertyUse ?? "").toLowerCase();
  return (Object.keys(RENT_USE_HUBS) as RentUseHubSlug[]).filter(
    (slug) => RENT_USE_TYPES[slug].includes(propertyType) && RENT_USE_HUBS[slug].pattern.test(use),
  );
}

/** Misspelt or long CRM road names → the name people search. */
const ROAD_ALIASES: Record<string, string> = {
  "metupalayam road": "mettupalayam road",
  "palldam kochin road": "palladam road",
  "l&t bye pass salemkochin highway": "l and t bypass road",
  "l&t byepass road": "l and t bypass road",
};

/** URL slug of a CRM road zone ("Avinashi Road" → "avinashi-road"), or "" when not a road. */
export function rentRoadSlug(roadName: unknown): string {
  const raw = String(roadName ?? "").trim().toLowerCase().replace(/\s+/g, " ");
  const name = ROAD_ALIASES[raw] ?? raw;
  return /\b(road|highway|bypass|salai)\b/.test(name) ? toLocationSlug(name) : "";
}

/** "l-and-t-bypass-road" → "L&T Bypass Road"; "avinashi-road" → "Avinashi Road". */
export function rentRoadLabel(roadSlug: string): string {
  return roadSlug
    .split("-")
    .filter(Boolean)
    .map((w) => (w === "and" ? "&" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ")
    .replace(/^L & T /, "L&T ");
}

/** Rent hub URL slug: {type or use}-for-rent-in-[place-]{city}. */
export function buildRentHubSlug(typeOrUse: PropertyTypeSlug | RentUseHubSlug, city: string, place?: string): string {
  const citySlug = toLocationSlug(city);
  const placeSlug = place ? toLocationSlug(place) : "";
  return `${typeOrUse}-for-rent-in-${placeSlug && placeSlug !== citySlug ? `${placeSlug}-` : ""}${citySlug}`;
}

export function toLocationSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Dynamic route params arrive percent-encoded (`p%26k-…`). Inventory slugs and
 * SEO paths are stored decoded, so comparing the raw param against them made
 * `/p&k-…` redirect to itself. Decode once; keep the raw value if it is
 * malformed or would introduce a path separator.
 */
export function decodeRouteSegment(value: string): string {
  try {
    const decoded = decodeURIComponent(value);
    return decoded.includes("/") ? value : decoded;
  } catch {
    return value;
  }
}

function fromLocationSlug(value: string): string {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    // Malformed "%" escape: keep the raw text instead of a 500.
  }
  return decoded.replace(/-/g, " ").trim();
}

// ---------------------------------------------------------------------------
// NEW CANONICAL PSEO URL FORMAT
// [N-bhk-]<propertyTypeSlug>-for-[sale|rent]-in-[sublocation-]<city>
//
// Examples:
//   apartments-for-sale-in-coimbatore
//   apartments-for-sale-in-saravanampatti-coimbatore
//   2-bhk-apartments-for-sale-in-saravanampatti-coimbatore
// ---------------------------------------------------------------------------

/**
 * Builds a canonical PSEO URL slug (no leading slash).
 * Returns just the slug string, e.g. "2-bhk-apartments-for-sale-in-saravanampatti-coimbatore"
 */
export function buildPseoSlug(
  listingType: "Sell" | "Rent",
  propertyTypeSlug: PropertyTypeSlug,
  city: string,
  sublocation?: string,
  bedrooms?: number
): string {
  const listingWord = listingType === "Sell" ? "for-sale" : "for-rent";
  const bhkPrefix =
    bedrooms && BEDROOM_PROPERTY_TYPE_SLUGS.includes(propertyTypeSlug)
      ? `${bedrooms}-bhk-`
      : "";
  const citySlug = toLocationSlug(city);
  const subSlug = sublocation ? toLocationSlug(sublocation) : "";
  const locationSuffix = subSlug ? `${subSlug}-${citySlug}` : citySlug;

  return `${bhkPrefix}${propertyTypeSlug}-${listingWord}-in-${locationSuffix}`;
}

/**
 * Builds a resale PSEO slug (no leading slash), e.g.
 * "2-bhk-apartments-for-resale-in-saravanampatti-coimbatore".
 */
export function buildResaleSlug(
  typeSlug: PropertyTypeSlug,
  city: string,
  locality?: string,
  sizeStep?: string
): string {
  const citySlug = toLocationSlug(city);
  const subSlug = locality ? toLocationSlug(locality) : "";
  const loc = subSlug ? `${subSlug}-${citySlug}` : citySlug;
  return `${sizeStep ? `${sizeStep}-` : ""}${typeSlug}-for-resale-in-${loc}`;
}

function splitLocation(locationPart: string): { city: string; sublocation?: string } | null {
  if (!locationPart) return null;
  const tokens = locationPart.split("-");
  return {
    city: tokens[tokens.length - 1],
    sublocation: tokens.length > 1 ? tokens.slice(0, -1).join("-") : undefined,
  };
}

function parseResaleSlug(s: string, idx: number): ParsedPseoSlug | null {
  const prefix = s.slice(0, idx);
  const locationPart = s.slice(idx + "-for-resale-in-".length);
  if (locationPart.split("-").some((token) => !token)) return null;
  const loc = splitLocation(locationPart);
  if (!loc) return null;

  let ptSlug = prefix;
  let sizeStep: string | undefined;
  let bedrooms: number | undefined;
  if (!Object.hasOwn(PROPERTY_TYPES, prefix)) {
    // Size prefix: longest step key valid for the type that follows it.
    let best: { key: string; slug: string; kind: string } | null = null;
    for (const [slug, entry] of Object.entries(PROPERTY_TYPES)) {
      for (const step of sizeStepsFor(entry.apiValue)) {
        if (
          prefix === `${step.key}-${slug}` &&
          (!best || step.key.length > best.key.length)
        ) {
          best = { key: step.key, slug, kind: step.kind };
        }
      }
    }
    if (!best) return null;
    ptSlug = best.slug;
    sizeStep = best.key;
    if (best.kind === "bhk") bedrooms = parseInt(best.key, 10);
  }
  if (!Object.hasOwn(PROPERTY_TYPES, ptSlug)) return null;
  const ptEntry = PROPERTY_TYPES[ptSlug as PropertyTypeSlug];
  if (!ptEntry || ptSlug === "coworking") return null;

  return {
    listingType: "Sell",
    condition: "Resale",
    propertyType: ptEntry.apiValue,
    propertyTypeSlug: ptSlug as PropertyTypeSlug,
    propertyLabel: ptEntry.label,
    city: loc.city,
    sublocation: loc.sublocation,
    bedrooms,
    sizeStep,
  };
}

export type ParsedPseoSlug = {
  listingType: "Sell" | "Rent";
  propertyType: string;       // DB API value e.g. "apartment"
  propertyTypeSlug: PropertyTypeSlug; // URL slug e.g. "apartments"
  propertyLabel: string;      // Human label e.g. "Apartments"
  city: string;               // e.g. "coimbatore"
  sublocation?: string;       // e.g. "saravanampatti" (slug form)
  bedrooms?: number;
  condition?: "Resale";       // resale pages only (listingType stays "Sell")
  sizeStep?: string;          // resale size step key e.g. "2-bhk", "below-3-cents"
  use?: string;               // rent use hub: "office" | "shop" | "showroom" | "warehouse"
};

/**
 * Parses a new-format PSEO slug back into its constituent parts.
 * Returns null if the slug does not match the PSEO pattern.
 *
 * Matches: [N-bhk-]<propertyTypeSlug>-for-[sale|rent]-in-<location>
 */
export function parsePseoSlug(slug: string): ParsedPseoSlug | null {
  if (!slug) return null;
  const s = slug.toLowerCase().trim();

  const resaleIdx = s.indexOf("-for-resale-in-");
  if (resaleIdx !== -1) return parseResaleSlug(s, resaleIdx);

  // 1. Extract optional BHK prefix: "N-bhk-..."
  let rest = s;
  let bedrooms: number | undefined;
  const bhkMatch = rest.match(/^(\d+)-bhk-(.+)$/);
  if (bhkMatch) {
    bedrooms = parseInt(bhkMatch[1], 10);
    rest = bhkMatch[2];
  }

  // 2. Find "-for-sale-in-" or "-for-rent-in-"
  const saleIdx = rest.indexOf("-for-sale-in-");
  const rentIdx = rest.indexOf("-for-rent-in-");
  let listingType: "Sell" | "Rent";
  let ptSlug: string;
  let locationPart: string;

  if (saleIdx !== -1) {
    listingType = "Sell";
    ptSlug = rest.slice(0, saleIdx);
    locationPart = rest.slice(saleIdx + "-for-sale-in-".length);
  } else if (rentIdx !== -1) {
    listingType = "Rent";
    ptSlug = rest.slice(0, rentIdx);
    locationPart = rest.slice(rentIdx + "-for-rent-in-".length);
  } else {
    return null;
  }

  // 3. Validate property type slug against PROPERTY_TYPES
  // "properties" (empty apiValue) is the valid All-Types slug — allow it so
  // /properties-for-sale-in-<city> renders instead of 404ing.
  // Rent use hubs ("office-spaces-for-rent-in-…") take no BHK prefix.
  const useHub =
    listingType === "Rent" && bedrooms === undefined && Object.hasOwn(RENT_USE_HUBS, ptSlug)
      ? RENT_USE_HUBS[ptSlug as RentUseHubSlug]
      : null;
  if (useHub) ptSlug = useHub.typeSlug;
  const ptEntry = PROPERTY_TYPES[ptSlug as PropertyTypeSlug];
  if (!ptEntry) return null;

  // 4. Validate BHK only allowed for residential types
  if (bedrooms !== undefined && !BEDROOM_PROPERTY_TYPE_SLUGS.includes(ptSlug as PropertyTypeSlug)) {
    return null;
  }

  // 5. Parse location: last token is city, everything before is sublocation
  //    The slug uses toLocationSlug so tokens are already hyphen-joined.
  //    We need to split on "-" and figure out where city ends and sublocation begins.
  //    Strategy: city is always the LAST word (single word, no spaces).
  //    Sublocation = everything before the last "-"-separated token.
  //
  //    This works because our known cities are single words (coimbatore),
  //    and sublocations can be multi-word slugs (e.g. "rs-puram", "saravanampatti").
  if (!locationPart) return null;
  const locationTokens = locationPart.split("-");
  if (locationTokens.length === 0) return null;

  // city = last token
  const city = locationTokens[locationTokens.length - 1];
  const subSlug =
    locationTokens.length > 1
      ? locationTokens.slice(0, -1).join("-")
      : undefined;

  return {
    listingType,
    propertyType: ptEntry.apiValue,
    propertyTypeSlug: ptSlug as PropertyTypeSlug,
    propertyLabel: useHub ? useHub.label : ptEntry.label,
    city,
    sublocation: subSlug,
    bedrooms,
    ...(useHub ? { use: useHub.use } : {}),
  };
}

// ---------------------------------------------------------------------------
// LEGACY helpers — kept for backward compatibility with old routes during
// the 301-redirect transition. Do not use in new code.
// ---------------------------------------------------------------------------

/**
 * Builds the OLD-style canonical listing URL.
 * @deprecated Use buildPseoSlug for new canonical URLs.
 */
export function buildListingUrl(
  listingType: "sell" | "rent" | "Sell" | "Rent" | ListingTypeSlug,
  propertyType: PropertyTypeSlug | string,
  city: string,
  locality?: string,
  bedrooms?: number
): string {
  // Normalize listing type
  const normalizedListingType =
    listingType.toLowerCase() === "sell" || listingType === LISTING_TYPES.SELL
      ? LISTING_TYPES.SELL
      : LISTING_TYPES.RENT;

  // Normalize property type (find slug if apiValue was passed)
  let normalizedPropertyType = propertyType.toLowerCase();

  // If an API value like 'apartment' was passed, convert to 'apartments'
  const foundEntry = Object.entries(PROPERTY_TYPES).find(
    ([slug, data]) => data.apiValue === normalizedPropertyType || slug === normalizedPropertyType
  );

  if (foundEntry) {
    normalizedPropertyType = foundEntry[0];
  }

  const base = `/${normalizedListingType}/${normalizedPropertyType}/${toLocationSlug(city)}`;
  const BEDROOM_TYPES = ["apartments", "villas", "independent-houses"];
  const localityPart = locality ? `/${toLocationSlug(locality)}` : "";
  const bedroomPart =
    bedrooms && BEDROOM_TYPES.includes(normalizedPropertyType) ? `/${bedrooms}-bhk` : "";
  return `${base}${localityPart}${bedroomPart}`;
}

/**
 * Parses an array of path segments into listing search parameters.
 * Used by the old for-sale/for-rent routes to compute the 301 target.
 */
export function parseListingUrl(
  listingTypeParam: string,
  propertyTypeParam: string,
  locationSegments: string[]
) {
  // Validate listing type
  const isSale = listingTypeParam === LISTING_TYPES.SELL;
  const isRent = listingTypeParam === LISTING_TYPES.RENT;

  if (!isSale && !isRent) return null;

  // Validate property type
  const propertyData = PROPERTY_TYPES[propertyTypeParam as PropertyTypeSlug];
  if (!propertyData) return null;

  // Old URLs put "N-bhk" right after the city when there was no locality
  // (/coimbatore/2-bhk), which used to become the "2 bhk" locality → 404.
  const bhkIndex = locationSegments.findIndex((seg, i) => i > 0 && /^\d+-bhk$/.test(seg));
  const bedroomSegment = bhkIndex === -1 ? undefined : locationSegments[bhkIndex];
  const placeSegments = locationSegments.filter((_, i) => i !== bhkIndex);
  const city = fromLocationSlug(placeSegments[0] || "coimbatore");
  // A "locality" equal to the city means the whole city, not <city>-<city>.
  const locality =
    placeSegments[1] && toLocationSlug(fromLocationSlug(placeSegments[1])) !== toLocationSlug(city)
      ? fromLocationSlug(placeSegments[1])
      : undefined;
  let bedrooms: number | undefined;
  if (bedroomSegment) bedrooms = parseInt(bedroomSegment, 10);
  // Join the rest if needed, or just use locality
  const fullLocation = locationSegments.join(" ");

  return {
    apiListingType: (isSale ? "Sell" : "Rent") as "Sell" | "Rent",
    apiPropertyType: propertyData.apiValue,
    propertyTypeSlug: propertyTypeParam as PropertyTypeSlug,
    propertyLabel: propertyData.label,
    city,
    locality,
    fullLocation,
    bedrooms,
  };
}
