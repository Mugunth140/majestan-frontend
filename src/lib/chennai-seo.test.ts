import { describe, expect, it } from "vitest";
import { aggregateInventory, buildPopularSearches, footerCityLinks } from "./popular-searches";
import { cityFromPath } from "./city-from-path";

const cities = ["Coimbatore", "Chennai", "Bangalore"];
const sell = (type: string, locality: string | null, city = "Chennai") => ({ listingType: "Sell", propertyType: type, city, locality });

describe("cityFromPath", () => {
  it("reads the city off listing URLs, also behind the proxy's internal prefix", () => {
    expect(cityFromPath("/apartments-for-sale-in-chennai", cities)).toBe("Chennai");
    expect(cityFromPath("/listing-render/apartments-for-sale-in-pallavaram-chennai", cities)).toBe("Chennai");
    expect(cityFromPath("/2-bhk-apartments-for-resale-in-saravanampatti-coimbatore", cities)).toBe("Coimbatore");
    expect(cityFromPath("/office-spaces-for-rent-in-avinashi-road-coimbatore", cities)).toBe("Coimbatore");
  });

  it("reads the city off the new-projects hubs", () => {
    expect(cityFromPath("/new-projects-in-chennai", cities)).toBe("Chennai");
    expect(cityFromPath("/new-projects-in-bangalore", cities)).toBe("Bangalore");
    expect(cityFromPath("/new-projects-in-mumbai", cities)).toBeNull();
    expect(cityFromPath("/ready-to-move-projects-in-kalapatti-coimbatore", cities)).toBe("Coimbatore");
    expect(cityFromPath("/project-status-render/new-launch-projects-in-sholinganallur-chennai", cities)).toBe("Chennai");
  });

  it("reads detail URLs by the city before the code, and ignores other pages", () => {
    expect(cityFromPath("/casagrand-flagship-pallavaram-chennai-pa0412", cities)).toBe("Chennai");
    expect(cityFromPath("/3bhk-flat-in-tidel-park-peelamedu-ap2857", cities)).toBeNull();
    expect(cityFromPath("/about-us", cities)).toBeNull();
    expect(cityFromPath("/apartments-for-sale-in-mumbai", cities)).toBeNull();
    expect(cityFromPath(null, cities)).toBeNull();
  });
});

describe("Chennai popular searches", () => {
  const counts = aggregateInventory([
    sell("apartment", "Pallavaram, Chennai"),
    sell("apartment", "Pallavaram"),
    sell("apartment", "Navalur, Chennai"),
    sell("apartment", "Navalur, Chennai"),
    sell("apartment", "Navalur, Chennai"),
    sell("apartment", "Velachery, Chennai"),
    sell("villa", "Tambaram, Chennai"),
    sell("apartment", "Saravanampatti", "Coimbatore"),
  ]);

  it("merges a locality stored with and without its city", () => {
    expect(counts).toEqual(expect.arrayContaining([{ l: "Sell", t: "apartment", c: "Chennai", s: "Pallavaram", n: 2 }]));
  });

  it("links the featured localities that have listings, first and in order", () => {
    const popular = buildPopularSearches(counts, "Chennai")!;
    expect(popular.city).toBe("Chennai");
    expect(popular.groups[0]).toEqual({
      key: "featured-localities",
      title: "Properties for Sale",
      links: [
        { label: "Tambaram", href: "/properties-for-sale-in-tambaram-chennai" },
        { label: "Pallavaram", href: "/properties-for-sale-in-pallavaram-chennai" },
        { label: "Velachery", href: "/properties-for-sale-in-velachery-chennai" },
      ],
    });
    const flats = popular.groups.find((g) => g.key === "Sell-apartment")!;
    expect(flats.links.map((l) => l.label)).toEqual(["Pallavaram", "Velachery", "Navalur"]);
    expect(JSON.stringify(popular)).not.toContain("coimbatore");
  });
});

describe("footerCityLinks", () => {
  const counts = aggregateInventory([sell("apartment", "Porur"), sell("villa", null)]);

  it("links only the city's types with listings", () => {
    expect(footerCityLinks(counts, "Chennai")).toEqual({
      buy: [
        ["Apartments", "/apartments-for-sale-in-chennai"],
        ["Villas", "/villas-for-sale-in-chennai"],
      ],
      rent: [],
    });
  });

  it("links every type when no counts are loaded", () => {
    expect(footerCityLinks([], "Coimbatore").buy).toHaveLength(7);
    expect(footerCityLinks([], "Coimbatore").rent[0]).toEqual(["Commercial", "/commercial-spaces-for-rent-in-coimbatore"]);
  });
});
