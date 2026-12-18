import { describe, it, expect } from "vitest";
import { relatedListingLinks } from "./related-listings";
import { parsePseoSlug } from "./seo-urls";
import type { InventoryCount } from "./popular-searches";

const c = (l: "Sell" | "Rent", t: string, city: string, s: string | null, n: number): InventoryCount => ({ l, t, c: city, s, n });
const page = (slug: string) => parsePseoSlug(slug)!;
const hrefs = (groups: ReturnType<typeof relatedListingLinks>) => groups.flatMap((g) => g.links.map((l) => l.href));

describe("relatedListingLinks", () => {
  const counts = [
    c("Sell", "apartment", "Coimbatore", "Peelamedu", 5),
    c("Rent", "apartment", "Coimbatore", "Peelamedu", 2),
    c("Sell", "apartment", "Coimbatore", "Saravanampatti", 4),
    c("Sell", "villa", "Coimbatore", "Peelamedu", 1),
    c("Sell", "apartment", "Chennai", "Porur", 9),
    c("Rent", "apartment", "Coimbatore", "Saravanampatti", 2),
  ];

  it("related_links_respect_thresholds", () => {
    const current = page("apartments-for-sale-in-peelamedu-coimbatore");
    expect(relatedListingLinks(counts, current).find((g) => g.title === "For rent")).toBeUndefined();
    const more = [...counts, c("Rent", "apartment", "Coimbatore", "Peelamedu", 1)];
    const rent = relatedListingLinks(more, current).find((g) => g.title === "For rent");
    expect(rent?.links).toEqual([{ label: "Apartments for Rent in Peelamedu", href: "/apartments-for-rent-in-peelamedu-coimbatore" }]);
  });

  it("related_links_exclude_current_and_other_cities", () => {
    const groups = relatedListingLinks(counts, page("apartments-for-sale-in-peelamedu-coimbatore"));
    const all = hrefs(groups);
    expect(all).not.toContain("/apartments-for-sale-in-peelamedu-coimbatore");
    expect(all.every((h) => h.endsWith("-coimbatore"))).toBe(true);
    expect(groups.map((g) => g.title)).toEqual(["Other localities", "Other property types"]);
    expect(all).toContain("/apartments-for-sale-in-saravanampatti-coimbatore");
    expect(all).toContain("/villas-for-sale-in-peelamedu-coimbatore");
  });

  it("city_page_links_localities_once_with_city_stripped", () => {
    const groups = relatedListingLinks(
      [c("Sell", "apartment", "Chennai", "Medavakkam, Chennai", 3), c("Sell", "apartment", "Chennai", "Medavakkam", 2), c("Sell", "apartment", "Chennai", "Porur", 1)],
      page("apartments-for-sale-in-chennai"),
    );
    expect(groups[0].links).toEqual([
      { label: "Apartments in Medavakkam", href: "/apartments-for-sale-in-medavakkam-chennai" },
      { label: "Apartments in Porur", href: "/apartments-for-sale-in-porur-chennai" },
    ]);
  });

  it("no_links_on_resale_and_hub_pages", () => {
    expect(relatedListingLinks(counts, page("apartments-for-resale-in-coimbatore"))).toEqual([]);
    expect(relatedListingLinks(counts, page("office-spaces-for-rent-in-coimbatore"))).toEqual([]);
  });

  it("all_types_page_links_types_and_sums_localities", () => {
    const groups = relatedListingLinks(counts, page("properties-for-sale-in-coimbatore"));
    const localities = groups.find((g) => g.title === "Other localities")!;
    expect(localities.links[0]).toEqual({ label: "Properties in Peelamedu", href: "/properties-for-sale-in-peelamedu-coimbatore" });
    const types = groups.find((g) => g.title === "Other property types")!;
    expect(types.links.map((l) => l.href)).toEqual(["/apartments-for-sale-in-coimbatore", "/villas-for-sale-in-coimbatore"]);
  });

  it("labels_use_the_heading_wording_for_types", () => {
    const houses = [
      c("Sell", "individual_portion", "Coimbatore", "Peelamedu", 2),
      c("Sell", "individual_portion", "Coimbatore", "Ganapathy", 2),
      c("Sell", "apartment", "Coimbatore", "Peelamedu", 2),
    ];
    const fromHouses = relatedListingLinks(houses, page("independent-houses-for-sale-in-peelamedu-coimbatore"));
    expect(fromHouses[0].links[0].label).toBe("Independent Houses in Ganapathy");
    const fromFlats = relatedListingLinks(houses, page("apartments-for-sale-in-peelamedu-coimbatore"));
    expect(fromFlats.find((g) => g.title === "Other property types")!.links[0].label).toBe(
      "Independent Houses for Sale in Peelamedu",
    );
  });
});
