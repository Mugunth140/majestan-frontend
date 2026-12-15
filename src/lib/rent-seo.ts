// Programmatic SEO for rent listings: data-built FAQs and section headings.
// Data-built FAQs for rent listings. Each answer is assembled only from
// stored listing fields, so the visible FAQ (and its FAQPage markup) never
// states anything the listing does not. A topic already covered by a
// hand-written FAQ is skipped.

import type { SeoProperty, SeoPropertyFaq } from "./api/property-by-slug";
import { formatDate, formatFurnishing, formatPrice } from "./property-format";
import { getSublocation, type LocationRecord } from "./location-display";
import {
  BEDROOM_PROPERTY_TYPE_SLUGS,
  PROPERTY_TYPES,
  PSEO_BEDROOM_OPTIONS,
  RENT_USE_HUBS,
  buildPseoSlug,
  buildRentHubSlug,
  isRentListingType,
  rentRoadLabel,
  rentRoadSlug,
  rentUseHubsFor,
  type PropertyTypeSlug,
  type RentUseHubSlug,
} from "./seo-urls";

type Topic = { key: string; covered: RegExp; question: string; answer: string | null };

function amount(value: unknown): number | null {
  const n = typeof value === "number" ? value : parseFloat(String(value ?? ""));
  return Number.isFinite(n) && n > 0 ? n : null;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** What the listing is, in search words ("office space", "warehouse", "apartment"). */
function typeLabel(property: SeoProperty): string {
  const use = String(property.details?.propertyUse ?? "").trim().toLowerCase();
  if (property.propertyType === "commercial") {
    if (use === "office") return "office space";
    if (use === "shop") return "shop";
    if (use.startsWith("showroom")) return "showroom";
    if (use === "warehouse") return "warehouse";
  }
  if (property.propertyType === "industrial") {
    if (use.includes("warehouse") || use.includes("storage")) return "warehouse";
    if (use.includes("manufactur")) return "manufacturing unit";
    return "industrial shed";
  }
  if (property.propertyType === "individual_portion") return "independent house";
  const label = Object.values(PROPERTY_TYPES).find((p) => p.apiValue === property.propertyType)?.label;
  // "Apartments" → "apartment"; unknown types fall back to their words.
  return (label ? label.replace(/s$/, "") : property.propertyType.replace(/_/g, " ")).toLowerCase();
}

function bhkPrefix(property: SeoProperty, kind: string): string {
  const bedrooms = amount(property.details?.bedrooms);
  return bedrooms && /apartment|villa|house|portion/.test(kind) ? `${bedrooms} BHK ` : "";
}

/** "peelamedu" / "AVINASHI ROAD" (as typed in the CRM) → "Peelamedu" / "Avinashi Road". */
function placeCase(value: string | null | undefined): string {
  const v = String(value ?? "").trim();
  if (!v || (v !== v.toLowerCase() && v !== v.toUpperCase())) return v;
  return v.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase());
}

function listingLocality(property: SeoProperty): string {
  return placeCase(getSublocation(property.locations?.[0] as LocationRecord | undefined));
}

/**
 * How copy refers to a rent listing. Titles are often the owner's name, so
 * only a flat/villa building name is used; otherwise the listing is described
 * ("this 2 BHK apartment in Peelamedu").
 */
export function rentListingName(property: SeoProperty): string {
  const building = ["apartment", "villa"].includes(property.propertyType)
    ? property.projectName?.trim()
    : "";
  if (building) return building;
  const kind = typeLabel(property);
  const locality = listingLocality(property);
  return `this ${bhkPrefix(property, kind)}${kind}${locality ? ` in ${locality}` : ""}`;
}

/** Keyword headings for the stacked sections of a rent one-page listing. */
export function rentSectionHeadings(property: SeoProperty, planLabel: string): Record<
  "amenities" | "floor-plan" | "locality" | "photos",
  string
> | null {
  if (!isRentListingType(property.listingType)) return null;
  const kind = typeLabel(property);
  const locality = listingLocality(property);
  const building = ["apartment", "villa"].includes(property.propertyType)
    ? property.projectName?.trim()
    : "";
  const title = (s: string) =>
    s.replace(/\b(?!(?:for|in|of)\b)([a-z])/g, (c) => c.toUpperCase());
  const label =
    building ||
    title(`${bhkPrefix(property, kind)}${kind} for rent${locality ? ` in ${locality}` : ""}`);
  const near = [locality, placeCase(property.roadName)].filter(Boolean).join(", ");
  return {
    amenities: `Amenities of ${label}`,
    "floor-plan": `${planLabel} of ${label}`,
    locality: `Places near ${building ? building : near || label}${building && near ? `, ${near}` : ""}`,
    photos: `Photos of ${label}`,
  };
}

export function generateRentFaqs(property: SeoProperty): SeoPropertyFaq[] {
  if (!isRentListingType(property.listingType)) return [];
  const d = property.details ?? ({} as SeoProperty["details"]);
  const rent = amount(property.price);
  const deposit = amount(property.securityDeposit);
  const maintenance = amount(property.maintenanceCharges);
  const furnishing = formatFurnishing(d);
  const parking = amount(d?.parking);
  const locality = listingLocality(property);
  const place = [locality, placeCase(property.roadName), property.city].filter(Boolean).join(", ");
  const available = property.availableFrom ? new Date(property.availableFrom) : null;
  const name = rentListingName(property);
  const isAvailable = String(property.status ?? "").toLowerCase() === "available";

  const topics: Topic[] = [
    {
      key: "rent",
      covered: /\b(monthly rent|rent (of|for|amount)|rental (value|price)|price|cost)\b/i,
      question: `What is the monthly rent for ${name}?`,
      answer: rent
        ? `The rent for ${name} is ${formatPrice(String(rent))} per month` +
          (maintenance ? `, plus ${formatPrice(String(maintenance))} maintenance.` : ".")
        : null,
    },
    {
      key: "deposit",
      covered: /\b(deposit|advance)\b/i,
      question: `How much security deposit is required for ${name}?`,
      answer: deposit
        ? `The security deposit for ${name} is ${formatPrice(String(deposit))}` +
          (rent ? `, about ${Math.round(deposit / rent)} months' rent.` : ".")
        : null,
    },
    {
      key: "furnishing",
      covered: /\bfurnish/i,
      question: `Is ${name} furnished?`,
      answer: furnishing ? `${cap(name)} is offered ${furnishing.toLowerCase()}.` : null,
    },
    {
      key: "available",
      covered: /\b(available from|availability|move in|ready to move|ready for occupancy|vacant)\b/i,
      question: `When is ${name} available for rent?`,
      answer:
        isAvailable && available && !Number.isNaN(available.getTime())
          ? available.getTime() <= Date.now()
            ? `${cap(name)} is available to move in now.`
            : `${cap(name)} is available from ${formatDate(property.availableFrom as string)}.`
          : null,
    },
    {
      key: "parking",
      covered: /\bparking\b/i,
      question: `Does ${name} have parking?`,
      answer: parking ? `Yes, ${name} comes with ${parking} parking space${parking === 1 ? "" : "s"}.` : null,
    },
    {
      key: "location",
      covered: /\b(where is|located|location|address)\b/i,
      question: `Where is ${name} located?`,
      answer: place ? `${cap(name)} is located in ${place}.` : null,
    },
  ];

  const manual = property.faqs ?? [];
  return topics
    .filter((t) => t.answer && !manual.some((f) => t.covered.test(f.question)))
    .map((t, i) => ({
      // Negative ids never collide with stored FAQ ids.
      id: -(i + 1),
      question: t.question,
      answer: t.answer as string,
      section: "overview",
      sortOrder: 1000 + i,
    }));
}

export type RentExploreLink = { href: string; label: string };

/**
 * Internal links from a rent listing to the rent listing pages it belongs
 * to, most specific first: same BHK + type + locality, type + locality, use
 * (office, shop…) + locality, type and use on its road, all rentals in the
 * locality, use and type across the city.
 */
export function rentExploreLinks(property: SeoProperty): RentExploreLink[] {
  if (!isRentListingType(property.listingType) || !property.city) return [];
  const entry = Object.entries(PROPERTY_TYPES).find(
    ([slug, t]) => t.apiValue === property.propertyType && slug !== "coworking",
  );
  const typeSlug = entry?.[0] as PropertyTypeSlug | undefined;
  const typeName = entry?.[1].label;
  const city = property.city;
  const locality = listingLocality(property);
  const bedrooms = amount(property.details?.bedrooms);
  const links: RentExploreLink[] = [];
  const add = (slug: PropertyTypeSlug, label: string, sub?: string, bhk?: number) =>
    links.push({ href: `/${buildPseoSlug("Rent", slug, city, sub, bhk)}`, label });

  if (typeSlug && typeName) {
    if (
      locality &&
      bedrooms &&
      BEDROOM_PROPERTY_TYPE_SLUGS.includes(typeSlug) &&
      (PSEO_BEDROOM_OPTIONS as readonly number[]).includes(bedrooms)
    )
      add(typeSlug, `${bedrooms} BHK ${typeName} for rent in ${locality}`, locality, bedrooms);
    if (locality) add(typeSlug, `${typeName} for rent in ${locality}`, locality);
  }
  const hubLink = (typeOrUse: PropertyTypeSlug | RentUseHubSlug, label: string, place?: string) =>
    links.push({ href: `/${buildRentHubSlug(typeOrUse, city, place)}`, label });
  const uses = rentUseHubsFor(property.propertyType, property.details?.propertyUse);
  const hubName = (slug: RentUseHubSlug) => RENT_USE_HUBS[slug].label;
  const road = rentRoadSlug(property.roadName);
  const roadName = road ? rentRoadLabel(road) : "";

  for (const useSlug of uses) if (locality) hubLink(useSlug, `${hubName(useSlug)} for rent in ${locality}`, locality);
  if (road && typeSlug && typeName) hubLink(typeSlug, `${typeName} for rent on ${roadName}`, road);
  for (const useSlug of uses) if (road) hubLink(useSlug, `${hubName(useSlug)} for rent on ${roadName}`, road);
  if (locality) add("properties", `All properties for rent in ${locality}`, locality);
  for (const useSlug of uses) hubLink(useSlug, `${hubName(useSlug)} for rent in ${city}`);
  if (typeSlug && typeName) add(typeSlug, `${typeName} for rent in ${city}`);
  add("properties", `All properties for rent in ${city}`);
  // Same page reached twice (e.g. locality equals city) is listed once.
  return links.filter((l, i) => links.findIndex((o) => o.href === l.href) === i);
}
