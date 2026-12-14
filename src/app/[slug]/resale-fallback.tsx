import Link from "next/link";
import {
  searchProperties,
  type PropertySearchItem,
  type PropertySearchParams,
} from "@/lib/api";
import { buildPseoSlug, type ParsedPseoSlug } from "@/lib/seo-urls";
import { PropertyListingCard } from "@/components/search/property-listing-adapter";
import { PAGE_CONTAINER } from "@/components/site/project/project-ui";

export type ResaleFallback = {
  heading: string;
  items: PropertySearchItem[];
  saleHref: string;
  saleLabel: string;
};

/**
 * An empty resale page shows the nearest resale stock instead: the parent
 * level (size dropped, then locality dropped) and a link to the sale page.
 * `params` is the page's own seed; only the slug-level filters carry over.
 */
export async function loadResaleFallback(
  pseo: ParsedPseoSlug,
  params: PropertySearchParams,
  locationLabel: string,
  revalidateSeconds?: number,
): Promise<ResaleFallback> {
  const base: PropertySearchParams = {
    listingType: params.listingType,
    propertyType: params.propertyType,
    propertyCondition: params.propertyCondition,
    city: params.city,
    location: params.location,
    page: 1,
    limit: 12,
  };
  const levels: PropertySearchParams[] = [];
  if (params.sizeStep || params.bedrooms) levels.push(base);
  if (base.location) levels.push({ ...base, location: undefined });

  let items: PropertySearchItem[] = [];
  for (const level of levels) {
    try {
      const data = await searchProperties(level, undefined, revalidateSeconds);
      if (data?.total > 0 && data.items?.length) {
        items = data.items;
        break;
      }
    } catch (error) {
      // Nearby stock is optional: the sale link still renders.
      console.error("Failed to fetch resale fallback listings:", error);
    }
  }

  const label = pseo.propertyLabel.toLowerCase();
  return {
    heading: `No resale ${label} here yet — nearby resale listings`,
    items,
    saleHref:
      "/" + buildPseoSlug("Sell", pseo.propertyTypeSlug, pseo.city, pseo.sublocation),
    saleLabel: `${pseo.propertyLabel} for sale in ${locationLabel}`,
  };
}

export function ResaleFallbackSection({ heading, items, saleHref, saleLabel }: ResaleFallback) {
  return (
    <section className={`${PAGE_CONTAINER} py-8!`}>
      {items.length > 0 && (
        <>
          <h2 className="text-lg! font-bold! text-gray-900! mb-4!">{heading}</h2>
          <div className="flex! flex-col! gap-3! mb-6!">
            {items.map((item) => (
              <PropertyListingCard key={`property:${item.id}`} item={item} />
            ))}
          </div>
        </>
      )}
      <Link href={saleHref} className="text-[#1645bf]! font-semibold! hover:underline!">
        {saleLabel}
      </Link>
    </section>
  );
}
