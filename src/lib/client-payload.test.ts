import { describe, expect, it } from "vitest";
import type { HomePageData, PropertySearchItem } from "@/lib/api";
import { clientHomeData, clientListingItem } from "./client-payload";
import { buildPopularSearches, footerCityLinks, footerInventory, type InventoryCount } from "./popular-searches";

describe("client payload", () => {
  it("drops street addresses, descriptions and second copies from listing cards", () => {
    const slim = clientListingItem({
      id: 1, propertyType: "apartment", legacyPropertyType: "apartment", sublocation: "Peelamedu",
      description: "long", __propertyLocations__: [{ address: "12 Private Street" }],
      images: [{ imageUrl: "a" }], propertyImages: [{ imageUrl: "a" }],
      __propertyDetails__: { bedrooms: 2, facing: null },
    } as unknown as PropertySearchItem);
    expect(JSON.stringify(slim)).not.toMatch(/Private Street|long|propertyImages/);
    expect(slim).toMatchObject({ sublocation: "Peelamedu", images: [{ imageUrl: "a" }], __propertyDetails__: { bedrooms: 2 } });
    expect(slim.__propertyDetails__).not.toHaveProperty("facing");
  });

  it("keeps three locality write-ups per city and every locality", () => {
    const place = (id: number, city: string) => ({ id, city, sublocation: `L${id}`, description: "copy" });
    const data = { filters: { unitTypes: [], sublocations: [1, 2, 3, 4].map((i) => place(i, "Coimbatore")).concat(place(5, "Chennai")) } } as unknown as HomePageData;
    const { sublocations } = clientHomeData(data).filters;
    expect(sublocations).toHaveLength(5);
    expect(sublocations.filter((s) => s.description).map((s) => s.id)).toEqual([1, 2, 3, 5]);
  });

  it("renders the same footer from the trimmed counts", () => {
    const names = ["Sholinganallur", "OMR", "Velachery", ...Array.from({ length: 20 }, (_, i) => `Area ${i}`)];
    const counts: InventoryCount[] = ["Coimbatore", "Chennai"].flatMap((c) =>
      (["apartment", "villa", "commercial"] as const).flatMap((t, ti) =>
        [...names.map((s, i) => ({ l: "Sell" as const, t, c, s, n: ((i * 7 + ti) % 11) + 1 })), { l: "Rent" as const, t, c, s: null, n: 4 }],
      ),
    );
    const trimmed = footerInventory(counts);
    expect(trimmed.length).toBeLessThan(counts.length / 2);
    for (const city of ["Coimbatore", "Chennai", "Nowhere"]) {
      expect(buildPopularSearches(trimmed, city)).toEqual(buildPopularSearches(counts, city));
      expect(footerCityLinks(trimmed, city)).toEqual(footerCityLinks(counts, city));
    }
  });
});
