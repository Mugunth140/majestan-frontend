import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createPropertyAdapter } from "./property-listing-adapter";
import { ProjectListingCard } from "../projects/ProjectListingCard";
import { searchProperties, type PropertySearchItem } from "@/lib/api";
import type { ProjectListItem } from "@/lib/api/projects";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "" }));
vi.mock("@/lib/otp-auth", () => ({ requestLoginOtp: vi.fn(), requestRegisterOtp: vi.fn(), verifyLoginOtp: vi.fn(), verifyRegisterOtp: vi.fn() }));
afterEach(() => vi.unstubAllGlobals());

const project = { id: 7, name: "Emerald Heights", projectType: "apartment", canonicalSlug: "emerald-heights-pa0007", ranges: { minPrice: 9000000, maxPrice: 12000000 } } as ProjectListItem;
const projectEntry: PropertySearchItem = { id: 7, listingKind: "project", propertyType: "apartment", legacyPropertyType: "apartment", canonicalSlug: project.canonicalSlug, project };
const propertyEntry = { id: 7, propertyType: "apartment", title: "Individual apartment", listingType: "Sell", price: "9500000", slug: "individual-apartment", city: "Coimbatore" };
const adapter = () => createPropertyAdapter({ initialListingType: "Sell", initialPropertyType: "apartment", initialCity: "Coimbatore" });

describe("Mixed property listing feed", () => {
  it("requests a single combined filtered page and preserves project card data through normalization", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { items: [projectEntry, propertyEntry], total: 26, page: 2, limit: 12 } }) });
    vi.stubGlobal("fetch", fetcher);
    const listing = adapter();
    const result = await listing.fetchItems({
      filters: { ...listing.resetFilters, location: "Saravanampatti", minPrice: "5000000", maxArea: "2000", bedrooms: "3", facing: "north", furnishing: "semi", keyword: "Emerald" },
      sort: "low_to_high", page: 2,
    });
    const url = new URL(fetcher.mock.calls[0][0], "http://localhost");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({ includeProjects: "true", city: "Coimbatore", propertyType: "apartment", location: "Saravanampatti", minPrice: "5000000", maxArea: "2000", bedrooms: "3", facing: "north", furnishing: "semi", propertyName: "Emerald", sort: "low_to_high", page: "2", limit: "12" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(result.total).toBe(26);
    expect(result.items[0].project).toBe(project);
    expect(result.items[1].propertyname).toBe("Individual apartment");
    const card = listing.renderCard(result.items[0]) as ReactElement<{ item: ProjectListItem }>;
    expect(card.type).toBe(ProjectListingCard);
    expect(card.props.item).toBe(project);
    expect(listing.getItemKey(result.items[0])).toBe("project:7");
    expect(listing.getItemKey(result.items[1])).toBe("property:7");
  });

  it("keeps other API consumers property-only unless they opt in", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, page: 1, limit: 12 }) });
    vi.stubGlobal("fetch", fetcher);
    await searchProperties({ listingType: "Rent", limit: 12 });
    const url = new URL(fetcher.mock.calls[0][0], "http://localhost");
    expect(url.searchParams.has("includeProjects")).toBe(false);
  });
});

describe("Construction status in listing requests and URLs", () => {
  it.each(["ready_to_move", "under_construction"])("passes %s to the API, keeps it in the URL and shows a clear chip", async possession => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, limit: 12 }) });
    vi.stubGlobal("fetch", fetcher);
    const listing = adapter();
    expect(listing.resetFilters.possession).toBe("");
    const filters = { ...listing.resetFilters, possession };
    await listing.fetchItems({ filters, sort: "", page: 1 });
    expect(new URL(fetcher.mock.calls[0][0], "http://localhost").searchParams.get("possession")).toBe(possession);
    const url = listing.syncUrl({ filters, sort: "", pathname: "/apartments-for-sale-in-coimbatore", searchParams: new URLSearchParams() });
    expect(listing.filtersFromParams(new URL(url, "http://localhost").searchParams)).toMatchObject({ possession });
  });

  it("ignores construction status on rent URLs, requests and unknown values", async () => {
    const rent = createPropertyAdapter({ initialListingType: "Rent", initialPropertyType: "apartment", initialCity: "Coimbatore" });
    expect(rent.filtersFromParams(new URLSearchParams("possession=ready_to_move"))).toMatchObject({ possession: "" });
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, limit: 12 }) });
    vi.stubGlobal("fetch", fetcher);
    await rent.fetchItems({ filters: { ...rent.resetFilters, possession: "ready_to_move" }, sort: "", page: 1 });
    expect(new URL(fetcher.mock.calls[0][0], "http://localhost").searchParams.has("possession")).toBe(false);
    expect(adapter().filtersFromParams(new URLSearchParams("possession=soon"))).toMatchObject({ possession: "" });
  });
});

describe("Property condition in listing requests and URLs", () => {
  it.each(["New", "Resale"])("passes %s to the combined API and preserves it on refresh", async propertyCondition => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, limit: 12 }) });
    vi.stubGlobal("fetch", fetcher);
    const listing = adapter();
    const filters = { ...listing.resetFilters, propertyCondition, minPrice: "5000000" };
    await listing.fetchItems({ filters, sort: "low_to_high", page: 1 });
    expect(new URL(fetcher.mock.calls[0][0], "http://localhost").searchParams.get("propertyCondition")).toBe(propertyCondition);
    const url = listing.syncUrl({ filters, sort: "low_to_high", pathname: "/apartments-for-sale-in-coimbatore", searchParams: new URLSearchParams("page=3") });
    const params = new URL(url, "http://localhost").searchParams;
    expect(params.get("page")).toBeNull();
    expect(listing.filtersFromParams(params)).toMatchObject({ propertyCondition, minPrice: "5000000" });
    expect(listing.resetFilters.propertyCondition).toBe("");
  });

  it("ignores buy conditions on rent URLs and requests", async () => {
    const listing = createPropertyAdapter({ initialListingType: "Rent", initialPropertyType: "apartment", initialCity: "Coimbatore" });
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, limit: 12 }) });
    vi.stubGlobal("fetch", fetcher);
    expect(listing.filtersFromParams(new URLSearchParams("propertyCondition=Resale"))).toMatchObject({ propertyCondition: "" });
    await listing.fetchItems({ filters: { ...listing.resetFilters, propertyCondition: "Resale" }, sort: "", page: 1 });
    expect(new URL(fetcher.mock.calls[0][0], "http://localhost").searchParams.has("propertyCondition")).toBe(false);
    expect(listing.syncUrl({ filters: { ...listing.resetFilters, propertyCondition: "Resale" }, sort: "", pathname: "/apartments-for-rent-in-coimbatore", searchParams: new URLSearchParams() })).not.toContain("propertyCondition");
  });
});

describe("Resale pages and size steps", () => {
  const resale = (initialPropertyType = "apartment", initialSizeStep?: string) =>
    createPropertyAdapter({ initialListingType: "Sell", initialPropertyType, initialCity: "Coimbatore", initialCondition: "Resale", initialSizeStep });

  it("keeps a valid sizeStep from the URL and seeds the resale condition from the slug", () => {
    expect(resale().filtersFromParams(new URLSearchParams("sizeStep=2-bhk"))).toMatchObject({ sizeStep: "2-bhk", propertyCondition: "Resale" });
    expect(resale().filtersFromParams(new URLSearchParams("sizeStep=below-3-cents&propertyCondition=New"))).toMatchObject({ sizeStep: "", propertyCondition: "Resale" });
    expect(resale("farmland", "1-acre-to-2-acres").filtersFromParams(new URLSearchParams("sizeStep=above-10-acres"))).toMatchObject({ sizeStep: "1-acre-to-2-acres" });
    expect(resale().resetFilters.sizeStep).toBe("");
  });

  it("sends sizeStep and the resale condition without projects", async () => {
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, limit: 12 }) });
    vi.stubGlobal("fetch", fetcher);
    const listing = resale("farmland", "1-acre-to-2-acres");
    const filters = { ...listing.resetFilters, ...listing.filtersFromParams(new URLSearchParams()) };
    await listing.fetchItems({ filters, sort: "", page: 1 });
    const params = new URL(fetcher.mock.calls[0][0], "http://localhost").searchParams;
    expect(params.get("sizeStep")).toBe("1-acre-to-2-acres");
    expect(params.get("propertyCondition")).toBe("Resale");
    expect(params.has("includeProjects")).toBe(false);
  });

  it("shows the step label as a clearable chip", () => {
    const listing = resale("farmland", "1-acre-to-2-acres");
    const onChange = vi.fn();
    const filters = { ...listing.resetFilters, ...listing.filtersFromParams(new URLSearchParams()) };
    const html = renderToStaticMarkup(listing.renderActiveChips!(filters, onChange) as ReactElement);
    expect(html).toContain("1–2 Acre");
  });

  it("ignores sizeStep on sale pages", async () => {
    expect(adapter().filtersFromParams(new URLSearchParams("sizeStep=2-bhk"))).toMatchObject({ sizeStep: "" });
    const fetcher = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ items: [], total: 0, limit: 12 }) });
    vi.stubGlobal("fetch", fetcher);
    await adapter().fetchItems({ filters: adapter().resetFilters, sort: "", page: 1 });
    const params = new URL(fetcher.mock.calls[0][0], "http://localhost").searchParams;
    expect(params.has("sizeStep")).toBe(false);
    expect(params.get("includeProjects")).toBe("true");
  });
});
