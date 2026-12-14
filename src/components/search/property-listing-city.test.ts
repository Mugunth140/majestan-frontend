import { describe, expect, it, vi } from "vitest";
import { createPropertyAdapter } from "./property-listing-adapter";
import { cityChangeHref } from "./PropertyListingShell";
import type { FilterValues } from "./PropertySearchFilters";

vi.mock("@/contexts/LocationContext", () => ({ useLocationContext: () => ({}) }));
vi.mock("@/lib/api", () => ({ searchProperties: vi.fn(), getHomePageData: vi.fn() }));

const base: FilterValues = {
  keyword: "", propertyType: "", listingType: "Sell", location: "",
  minPrice: "", maxPrice: "", minArea: "", maxArea: "", bedrooms: "", facing: "",
  furnishing: "", propertyAge: "", propertyCondition: "", possession: "", sizeStep: "",
};
const sync = (init: Parameters<typeof createPropertyAdapter>[0], filters: Partial<FilterValues>, pathname: string) =>
  createPropertyAdapter(init).syncUrl({
    filters: { ...base, ...filters }, sort: "", pathname, searchParams: new URLSearchParams(),
  } as never);

const cityInit = { initialListingType: "Sell" as const, initialPropertyType: "", initialCity: "coimbatore" };
const localityInit = { ...cityInit, initialLocality: "Saravanampatti" };

describe("property listing location URLs", () => {
  it.each(["", "Coimbatore", "coimbatore", "COIMBATORE"])(
    "'All of' (%j) from a locality page goes to the city page, never <city>-<city>",
    (location) => {
      expect(sync(localityInit, { location }, "/properties-for-sale-in-saravanampatti-coimbatore"))
        .toBe("/properties-for-sale-in-coimbatore");
    },
  );

  it("picking a sub-locality from the city page builds the locality URL", () => {
    expect(sync(cityInit, { location: "Sai Baba Colony" }, "/properties-for-sale-in-coimbatore"))
      .toBe("/properties-for-sale-in-sai-baba-colony-coimbatore");
  });

  it("a price change on the city page keeps the current path", () => {
    expect(sync(cityInit, { location: "Coimbatore", minPrice: "100" }, "/properties-for-sale-in-coimbatore"))
      .toBe("/properties-for-sale-in-coimbatore?minPrice=100");
  });

  it("initial filters treat the city as whole-city", () => {
    const adapter = createPropertyAdapter(cityInit);
    expect(adapter.filtersFromParams(new URLSearchParams("location=Coimbatore")).location).toBe("");
    expect(adapter.resetFilters.location).toBe("");
  });
});

describe("navbar city change on a listing page", () => {
  it("moves to the same type in the new city, dropping locality and page", () => {
    expect(cityChangeHref(
      { initialListingType: "Rent", initialPropertyType: "apartment", initialCity: "coimbatore", initialLocality: "Peelamedu", initialBedrooms: 2 },
      "Tiruppur", "minPrice=5&page=3&location=Peelamedu",
    )).toBe("/2-bhk-apartments-for-rent-in-tiruppur?minPrice=5");
  });

  it("keeps a resale page on the resale URL with its size step", () => {
    expect(cityChangeHref(
      { initialListingType: "Sell", initialPropertyType: "farmland", initialCity: "coimbatore", initialCondition: "Resale", initialSizeStep: "below-1-acre" },
      "Tiruppur", "propertyCondition=Resale&sizeStep=above-10-acres&minPrice=5",
    )).toBe("/below-1-acre-farmlands-for-resale-in-tiruppur?minPrice=5");
  });

  it("does nothing when the city is unchanged (any casing)", () => {
    expect(cityChangeHref(cityInit, "Coimbatore", "")).toBeNull();
  });
});

describe("resale listing breadcrumbs", () => {
  const resaleInit = { initialListingType: "Sell" as const, initialPropertyType: "apartment", initialCity: "coimbatore", initialCondition: "Resale" as const };
  const crumbs = (init: Parameters<typeof createPropertyAdapter>[0], filters: Partial<FilterValues>) =>
    createPropertyAdapter(init).buildBreadcrumbs({ ...base, propertyType: init.initialPropertyType, ...filters });

  it("type › locality › size on a sized locality page, last crumb unlinked", () => {
    expect(crumbs(
      { ...resaleInit, initialLocality: "Saravanampatti", initialBedrooms: 2 },
      { location: "Saravanampatti", propertyCondition: "Resale", bedrooms: "2" },
    )).toEqual([
      { label: "Apartments for resale in Coimbatore", href: "/apartments-for-resale-in-coimbatore" },
      { label: "Saravanampatti", href: "/apartments-for-resale-in-saravanampatti-coimbatore" },
      { label: "2 BHK" },
    ]);
  });

  it("uses a non-BHK step's label", () => {
    expect(crumbs(
      { ...resaleInit, initialPropertyType: "farmland", initialSizeStep: "1-acre-to-2-acres" },
      { propertyCondition: "Resale", sizeStep: "1-acre-to-2-acres" },
    )).toEqual([
      { label: "Farmlands for resale in Coimbatore", href: "/farmlands-for-resale-in-coimbatore" },
      { label: "1–2 Acre" },
    ]);
  });

  it("a plain city page is a single unlinked crumb", () => {
    expect(crumbs(resaleInit, { propertyCondition: "Resale" })).toEqual([
      { label: "Apartments for resale in Coimbatore" },
    ]);
  });

  it("a locality page without a size ends on the locality", () => {
    expect(crumbs({ ...resaleInit, initialLocality: "Saravanampatti" }, { location: "Saravanampatti", propertyCondition: "Resale" })).toEqual([
      { label: "Apartments for resale in Coimbatore", href: "/apartments-for-resale-in-coimbatore" },
      { label: "Saravanampatti" },
    ]);
  });

  it("sale crumbs are unchanged", () => {
    expect(crumbs({ initialListingType: "Sell", initialPropertyType: "apartment", initialCity: "coimbatore", initialLocality: "Saravanampatti" }, { location: "Saravanampatti" })).toEqual([
      { label: "For Sale", href: "/apartments-for-sale-in-coimbatore" },
      { label: "Apartments", href: "/apartments-for-sale-in-coimbatore" },
      { label: "Saravanampatti" },
    ]);
  });
});

describe("reset on resale pages", () => {
  const resaleInit = {
    initialListingType: "Sell" as const, initialPropertyType: "apartment", initialCity: "coimbatore",
    initialLocality: "Saravanampatti", initialBedrooms: 2, initialCondition: "Resale" as const,
  };

  it("keeps the resale condition and lands on the type + city resale page", () => {
    const adapter = createPropertyAdapter(resaleInit);
    expect(adapter.resetFilters.propertyCondition).toBe("Resale");
    expect(adapter.syncUrl({
      filters: adapter.resetFilters, sort: "", pathname: "/2-bhk-apartments-for-resale-in-saravanampatti-coimbatore", searchParams: new URLSearchParams(),
    } as never)).toBe("/apartments-for-resale-in-coimbatore");
  });

  it("sale pages still reset to no condition", () => {
    expect(createPropertyAdapter(cityInit).resetFilters.propertyCondition).toBe("");
  });
});
