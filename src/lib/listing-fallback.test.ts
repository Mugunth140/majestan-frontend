import { describe, expect, it } from "vitest";
import { closestLocality, planListingFallback, type KnownLocality } from "./listing-fallback";

const known: KnownLocality[] = [
  "saravanampatti",
  "vilankurichi",
  "ramanathapuram",
  "sai-baba-colony",
  "rs-puram",
  "pappanaickenpalayam",
  "irugur",
  "ettimadai",
  "peelamedu",
  "kalapatti",
  "chettipalayam",
].map((slug) => ({ slug, city: "coimbatore" })).concat([{ slug: "whitefield", city: "bangalore" }]);

describe("closestLocality", () => {
  it.each([
    ["saravanampatti", "saravanampatti"],
    ["saravannampatti", "saravanampatti"],
    ["villankurichi", "vilankurichi"],
    ["pappanayeckenpalayam", "pappanaickenpalayam"],
    ["thottipalayam", null], // not "chettipalayam": a different area
    ["papanaiyakenpalayam", null],
    ["peelamedu", "peelamedu"],
  ])("%s -> %s", (slug, match) => {
    expect(closestLocality(slug, "coimbatore", known)).toBe(match);
  });
  it("only matches within the city", () => {
    expect(closestLocality("whitefield", "coimbatore", known)).toBeNull();
  });
});

describe("planListingFallback: unknown locality pages", () => {
  it("tries the corrected spelling, then the city", () => {
    expect(planListingFallback("2-bhk-apartments-for-sale-in-saravannampatti-coimbatore", known)).toEqual([
      "/2-bhk-apartments-for-sale-in-saravanampatti-coimbatore",
      "/apartments-for-sale-in-saravannampatti-coimbatore",
      "/2-bhk-apartments-for-sale-in-coimbatore",
      "/apartments-for-sale-in-coimbatore",
    ]);
  });
  it("falls back to the city page for an unknown area", () => {
    expect(planListingFallback("apartments-for-sale-in-thottipalayam-coimbatore", known)).toEqual([
      "/apartments-for-sale-in-coimbatore",
    ]);
  });
  it("never offers the page itself", () => {
    expect(planListingFallback("apartments-for-sale-in-coimbatore", known)).toEqual([]);
  });
});

describe("planListingFallback: resale pages", () => {
  it("keeps a mistyped resale locality on resale, step kept", () => {
    expect(planListingFallback("2-bhk-apartments-for-resale-in-saravanampati-coimbatore", known)).toEqual([
      "/2-bhk-apartments-for-resale-in-saravanampatti-coimbatore",
      "/apartments-for-resale-in-saravanampati-coimbatore",
      "/2-bhk-apartments-for-resale-in-coimbatore",
      "/apartments-for-resale-in-coimbatore",
    ]);
  });
  it("keeps non-BHK size steps", () => {
    expect(planListingFallback("below-3-cents-plots-for-resale-in-vilankurichy-coimbatore", known)).toEqual([
      "/below-3-cents-plots-for-resale-in-vilankurichi-coimbatore",
      "/plots-for-resale-in-vilankurichy-coimbatore",
      "/below-3-cents-plots-for-resale-in-coimbatore",
      "/plots-for-resale-in-coimbatore",
    ]);
  });
  it("falls back to the type-only resale city page for an unknown area", () => {
    expect(planListingFallback("villas-for-resale-in-thottipalayam-coimbatore", known)).toEqual([
      "/villas-for-resale-in-coimbatore",
    ]);
  });
  it("never lands a resale URL on a sale or rent page", () => {
    for (const slug of [
      "2-bhk-apartments-for-resale-in-saravanampati-coimbatore",
      "above-10-acres-farmlands-for-resale-in-irugurr-coimbatore",
      "properties-for-resale-in-nowhere-coimbatore",
    ])
      for (const path of planListingFallback(slug, known)) expect(path).toContain("-for-resale-in-");
  });
});

describe("planListingFallback: removed listings", () => {
  it.each([
    [
      "office-shop-space-for-rent-lease-in-ramanathapuram-coimbatore-cs155",
      ["/commercial-spaces-for-rent-in-ramanathapuram-coimbatore", "/commercial-spaces-for-rent-in-coimbatore"],
    ],
    [
      "4-bhk-bedroom-independent-house-villa-for-sale-in-elysium-casa-del-sol-saravanampatti-coimbatore-2250-sq-ft-v19",
      ["/villas-for-sale-in-saravanampatti-coimbatore", "/villas-for-sale-in-coimbatore"],
    ],
    [
      "3-bhk-house-for-sale-in-coimbatore-prema-illam-in-villankurichi-ip167",
      ["/independent-houses-for-sale-in-vilankurichi-coimbatore", "/independent-houses-for-sale-in-coimbatore"],
    ],
    [
      "office-space-rent-in-sai-baba-colony-coimbatore-1360-sq-ft-cs1018",
      ["/commercial-spaces-for-rent-in-sai-baba-colony-coimbatore", "/commercial-spaces-for-rent-in-coimbatore"],
    ],
    [
      "warehouse-for-rent-lease-in-ettimadai-coimbatore-4200-sq-ft-in16",
      ["/industrial-spaces-for-rent-in-ettimadai-coimbatore", "/industrial-spaces-for-rent-in-coimbatore"],
    ],
    ["sobha-verdure-villa-v334-v334", ["/villas-for-sale-in-coimbatore"]],
    ["madhu-is588", ["/industrial-spaces-for-sale-in-coimbatore"]],
  ])("%s", (slug, expected) => {
    expect(planListingFallback(slug, known)).toEqual(expected);
  });
  it("gives up on unknown codes", () => {
    expect(planListingFallback("something-zz12", known)).toEqual([]);
    expect(planListingFallback("about-us", known)).toEqual([]);
  });
});
