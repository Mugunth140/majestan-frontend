import { buildPseoSlug, PROPERTY_TYPES, toLocationSlug, type ParsedPseoSlug, type PropertyTypeSlug } from "@/lib/seo-urls";
import { localityName, type InventoryCount, type PopularLink } from "@/lib/popular-searches";

export type RelatedGroup = { title: string; links: PopularLink[] };

/** Listings a page needs to be indexed (the SEO engine's rule): rent 3, sale 1. */
const MIN_INDEXED: Record<"Sell" | "Rent", number> = { Sell: 1, Rent: 3 };
const MAX_LINKS = 8;

const TYPE_SLUG = new Map<string, PropertyTypeSlug>(
  (Object.entries(PROPERTY_TYPES) as [PropertyTypeSlug, { apiValue: string }][]).map(([slug, v]) => [v.apiValue, slug]),
);
const titleCase = (v: string) => v.trim().replace(/\s+/g, " ").toLowerCase().replace(/\b\w/g, (ch) => ch.toUpperCase());

/** Sum counts by key, keep pages that can be indexed, largest first. */
function ranked(rows: { key: string; n: number }[], min: number) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.key, (totals.get(row.key) ?? 0) + row.n);
  return [...totals]
    .filter(([, n]) => n >= min)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([key]) => key);
}

/**
 * Links from one listing page to its neighbours that have enough listings to
 * be indexed: other localities (same type), other property types (same place)
 * and the same search for rent or sale. Resale and rent road/use hub pages get
 * none: the inventory counts know neither condition nor road.
 */
export function relatedListingLinks(counts: InventoryCount[], pseo: ParsedPseoSlug): RelatedGroup[] {
  if (pseo.condition || pseo.use) return [];
  const inCity = counts.filter((c) => toLocationSlug(c.c) === pseo.city && TYPE_SLUG.has(c.t));
  if (!inCity.length) return [];
  const cityName = inCity[0].c;
  const placeSlug = (c: InventoryCount) => (c.s ? toLocationSlug(localityName(c.s, cityName)) : "");
  const names = new Map<string, string>();
  for (const c of inCity) if (c.s) names.set(placeSlug(c), titleCase(localityName(c.s, cityName)));
  const here = pseo.sublocation ?? "";
  // A city page has no locality: its own rows are every row of the city.
  const atPlace = (c: InventoryCount) => !here || placeSlug(c) === here;
  const ofType = (c: InventoryCount) => !pseo.propertyType || c.t === pseo.propertyType;
  const placeLabel = here ? names.get(here) ?? titleCase(here.replace(/-/g, " ")) : cityName;
  const word = (l: "Sell" | "Rent") => (l === "Rent" ? "Rent" : "Sale");
  const groups: RelatedGroup[] = [];

  const localities = ranked(
    inCity.filter((c) => c.l === pseo.listingType && ofType(c) && c.s && placeSlug(c) !== here).map((c) => ({ key: placeSlug(c), n: c.n })),
    MIN_INDEXED[pseo.listingType],
  ).filter(Boolean);
  if (localities.length)
    groups.push({
      title: "Other localities",
      links: localities.slice(0, MAX_LINKS).map((slug) => ({
        label: `${pseo.propertyLabel} in ${names.get(slug)}`,
        href: "/" + buildPseoSlug(pseo.listingType, pseo.propertyTypeSlug, pseo.city, slug),
      })),
    });

  const types = ranked(
    inCity.filter((c) => c.l === pseo.listingType && atPlace(c) && c.t !== pseo.propertyType).map((c) => ({ key: c.t, n: c.n })),
    MIN_INDEXED[pseo.listingType],
  );
  if (types.length)
    groups.push({
      title: "Other property types",
      links: types.slice(0, MAX_LINKS).map((t) => {
        const slug = TYPE_SLUG.get(t)!;
        return {
          label: `${PROPERTY_TYPES[slug].label} for ${word(pseo.listingType)} in ${placeLabel}`,
          href: "/" + buildPseoSlug(pseo.listingType, slug, pseo.city, here || undefined),
        };
      }),
    });

  const other = pseo.listingType === "Sell" ? "Rent" : "Sell";
  const counterpart = inCity.filter((c) => c.l === other && atPlace(c) && ofType(c)).reduce((n, c) => n + c.n, 0);
  if (counterpart >= MIN_INDEXED[other])
    groups.push({
      title: other === "Rent" ? "For rent" : "For sale",
      links: [
        {
          label: `${pseo.propertyLabel} for ${word(other)} in ${placeLabel}`,
          href: "/" + buildPseoSlug(other, pseo.propertyTypeSlug, pseo.city, here || undefined),
        },
      ],
    });
  return groups;
}
