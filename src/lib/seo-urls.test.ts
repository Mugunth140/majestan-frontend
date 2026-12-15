import { describe, expect, it } from "vitest";
import {
  buildRentHubSlug,
  decodeRouteSegment,
  isSinglePageProperty,
  isSinglePageType,
  rentRoadLabel,
  rentRoadSlug,
  rentUseHubsFor,
  SINGLE_PAGE_TYPES,
} from "./seo-urls";

describe("isSinglePageType", () => {
  it.each(["plot", "farmland", "commercial", "industrial", "coworking", "other"])(
    "treats %s as single-page",
    (t) => expect(isSinglePageType(t)).toBe(true)
  );
  it.each(["apartment", "villa", "individual_portion"])(
    "treats %s as multi-page",
    (t) => expect(isSinglePageType(t)).toBe(false)
  );
  it("has exactly the six single-page apiValues", () => {
    expect([...SINGLE_PAGE_TYPES].sort()).toEqual(
      ["commercial", "coworking", "farmland", "industrial", "other", "plot"]
    );
  });
});

describe("decodeRouteSegment", () => {
  it("decodes percent-encoded params so they match stored slugs", () => {
    expect(decodeRouteSegment("p%26k-heritage-farms-fl028")).toBe("p&k-heritage-farms-fl028");
    expect(decodeRouteSegment("sree-daksha's-praktva-v082")).toBe("sree-daksha's-praktva-v082");
    expect(decodeRouteSegment("plain-slug-ap001")).toBe("plain-slug-ap001");
  });

  it("keeps the raw value when decoding is unsafe or malformed", () => {
    expect(decodeRouteSegment("a%2Fb-ap001")).toBe("a%2Fb-ap001");
    expect(decodeRouteSegment("bad%E0%A4%A-ap001")).toBe("bad%E0%A4%A-ap001");
  });
});

import { buildResaleSlug, parsePseoSlug } from "./seo-urls";

describe("parsePseoSlug resale", () => {
  it("parses plain resale", () => {
    expect(parsePseoSlug("apartments-for-resale-in-coimbatore")).toEqual({
      listingType: "Sell", condition: "Resale", propertyType: "apartment",
      propertyTypeSlug: "apartments", propertyLabel: "Apartments", city: "coimbatore",
      sublocation: undefined, bedrooms: undefined, sizeStep: undefined,
    });
  });
  it("parses bhk step with locality", () => {
    const p = parsePseoSlug("2-bhk-apartments-for-resale-in-saravanampatti-coimbatore");
    expect(p).toMatchObject({ bedrooms: 2, sizeStep: "2-bhk", sublocation: "saravanampatti", condition: "Resale" });
  });
  it("size prefix with multi-word locality", () => {
    const p = parsePseoSlug("1000-sq-ft-to-2000-sq-ft-commercial-spaces-for-resale-in-rs-puram-coimbatore");
    expect(p).toMatchObject({ sizeStep: "1000-sq-ft-to-2000-sq-ft", sublocation: "rs-puram", city: "coimbatore", propertyType: "commercial" });
    expect(p?.bedrooms).toBeUndefined();
  });
  it("parses acres and farm houses", () => {
    expect(parsePseoSlug("above-10-acres-farmlands-for-resale-in-coimbatore")?.sizeStep).toBe("above-10-acres");
    expect(parsePseoSlug("3-bhk-farm-houses-for-resale-in-coimbatore")).toMatchObject({ propertyType: "farm_house", bedrooms: 3 });
  });
  it.each([
    "2-bhk-plots-for-resale-in-coimbatore",
    "below-3-cents-apartments-for-resale-in-coimbatore",
    "coworking-for-resale-in-coimbatore",
    "below-3-cents-plots-for-sale-in-coimbatore",
    "properties-for-resale-in-",
    "constructor-for-resale-in-coimbatore",
    "__proto__-for-resale-in-coimbatore",
    "apartments-for-resale-in--coimbatore",
    "apartments-for-resale-in-coimbatore-",
    "apartments-for-resale-in-saravanampatti--coimbatore",
  ])("rejects %s", (s) => expect(parsePseoSlug(s)).toBeNull());
  it("sale and rent slugs unchanged", () => {
    const p = parsePseoSlug("4-bhk-villas-for-sale-in-coimbatore")!;
    expect(p.bedrooms).toBe(4);
    expect("condition" in p).toBe(false);
    expect("sizeStep" in p).toBe(false);
    expect("condition" in parsePseoSlug("apartments-for-rent-in-coimbatore")!).toBe(false);
  });
});

describe("buildResaleSlug", () => {
  it("builds with size and locality", () => {
    expect(buildResaleSlug("farmlands", "coimbatore", "thondamuthur", "1-acre-to-2-acres"))
      .toBe("1-acre-to-2-acres-farmlands-for-resale-in-thondamuthur-coimbatore");
    expect(buildResaleSlug("apartments", "Coimbatore")).toBe("apartments-for-resale-in-coimbatore");
  });
});

describe("isSinglePageProperty", () => {
  it.each(["apartment", "villa", "individual_portion", "portion", "farm_house"])(
    "renders a rent %s as one page",
    (propertyType) => expect(isSinglePageProperty({ propertyType, listingType: "Rent" })).toBe(true)
  );
  it("keeps sale apartments multi-page", () => {
    expect(isSinglePageProperty({ propertyType: "apartment", listingType: "Sell" })).toBe(false);
    expect(isSinglePageProperty({ propertyType: "apartment" })).toBe(false);
  });
  it("keeps single-page types single-page for sale", () => {
    expect(isSinglePageProperty({ propertyType: "plot", listingType: "Sell" })).toBe(true);
  });
});

describe("rent hubs", () => {
  it("parses use hubs for rent only", () => {
    expect(parsePseoSlug("office-spaces-for-rent-in-peelamedu-coimbatore")).toMatchObject({
      listingType: "Rent",
      propertyType: "commercial",
      propertyTypeSlug: "commercial-spaces",
      propertyLabel: "Office Spaces",
      sublocation: "peelamedu",
      use: "office",
    });
    expect(parsePseoSlug("warehouses-for-rent-in-coimbatore")).toMatchObject({ propertyType: "", use: "warehouse" });
    expect(parsePseoSlug("office-spaces-for-sale-in-coimbatore")).toBeNull();
    expect(parsePseoSlug("2-bhk-office-spaces-for-rent-in-coimbatore")).toBeNull();
  });
  it("parses a road hub as an ordinary location", () => {
    expect(parsePseoSlug("commercial-spaces-for-rent-in-avinashi-road-coimbatore")).toMatchObject({
      propertyType: "commercial",
      sublocation: "avinashi-road",
    });
  });
  it("builds hub slugs and road names", () => {
    expect(buildRentHubSlug("office-spaces", "Coimbatore", "avinashi-road")).toBe("office-spaces-for-rent-in-avinashi-road-coimbatore");
    expect(buildRentHubSlug("warehouses", "Coimbatore")).toBe("warehouses-for-rent-in-coimbatore");
    expect(rentRoadSlug("Metupalayam  Road")).toBe("mettupalayam-road");
    expect(rentRoadSlug("L&T Byepass Road")).toBe("l-and-t-bypass-road");
    expect(rentRoadSlug("ante")).toBe("");
    expect(rentRoadLabel("l-and-t-bypass-road")).toBe("L&T Bypass Road");
    expect(rentUseHubsFor("industrial", "WARE HOUSE , CNC")).toEqual(["warehouses"]);
    expect(rentUseHubsFor("commercial", "Workshop")).toEqual([]);
  });
});
