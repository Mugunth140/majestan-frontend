import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, Suspense, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { searchProperties, type PropertySearchItem, type PropertySearchResponse } from "@/lib/api";
import SlugPage from "./page";
import { ResaleFallbackSection } from "./resale-fallback";

vi.mock("next/navigation", async (orig) => ({
  ...(await orig<typeof import("next/navigation")>()),
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "",
}));
vi.mock("@/lib/otp-auth", () => ({ requestLoginOtp: vi.fn(), requestRegisterOtp: vi.fn(), verifyLoginOtp: vi.fn(), verifyRegisterOtp: vi.fn() }));
vi.mock("@/lib/seo-engine", async (orig) => ({
  ...(await orig<typeof import("@/lib/seo-engine")>()),
  getSeo: vi.fn().mockResolvedValue({ scope: "listing", h1: "Resale" }),
  getSeoForDetail: vi.fn().mockResolvedValue({ scope: "listing", h1: "Resale" }),
}));
vi.mock("@/lib/api/property-by-slug", () => ({ getPropertyBySeoSlug: vi.fn().mockResolvedValue(null) }));
vi.mock("@/lib/api/projects", async (orig) => ({
  ...(await orig<typeof import("@/lib/api/projects")>()),
  getProjectBySlugUrl: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/lib/api", async (orig) => ({
  ...(await orig<typeof import("@/lib/api")>()),
  searchProperties: vi.fn(),
}));

const search = vi.mocked(searchProperties);
const empty = { items: [], total: 0, page: 1, limit: 12 } as unknown as PropertySearchResponse;
const item = { id: 9, propertyType: "apartment", legacyPropertyType: "apartment", propertyname: "Lake View Flat", city: "Coimbatore", slug_url: "lake-view-flat-pa0009" } as unknown as PropertySearchItem;

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [{ sublocation: "Saravanampatti", city: "Coimbatore" }] }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  search.mockReset();
});

/** The element props these tests read. */
type Props = {
  children?: ReactNode;
  pseo?: unknown;
  adapterInit?: unknown;
  initialFilters?: unknown;
  emptyState?: ReactNode;
  dangerouslySetInnerHTML?: { __html: string };
};

function find(node: ReactNode, match: (el: ReactElement<Props>) => boolean): ReactElement<Props> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = find(child, match);
      if (hit) return hit;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  const el = node as ReactElement<Props>;
  if (match(el)) return el;
  return find(el.props.children, match);
}

/** The fallback the page hands the listing shell for its empty-results slot. */
function emptySlot(out: ReactNode): ReactElement<Props> | null {
  const slot = find(out, (el) => !!el.props?.adapterInit)?.props.emptyState;
  return isValidElement(slot) ? (slot as ReactElement<Props>) : null;
}

/** Render SlugPage and run its async PSEO listing section. */
async function renderListing(slug: string, query: Record<string, string> = {}) {
  const page = await SlugPage({ params: Promise.resolve({ slug }), searchParams: Promise.resolve(query) });
  const section = find(page, (el) => !!el.props?.pseo);
  if (!section) throw new Error("no PSEO listing section");
  return (section.type as (p: unknown) => Promise<ReactElement>)(section.props);
}

describe("resale listing pages", () => {
  it("seeds a BHK resale page with the resale condition and bedrooms", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 });
    const out = await renderListing("2-bhk-apartments-for-resale-in-saravanampatti-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ listingType: "Sell", propertyType: "apartment", propertyCondition: "Resale", bedrooms: "2", location: "Saravanampatti" });
    expect(search.mock.calls[0][0].includeProjects).toBeFalsy();
    expect(search).toHaveBeenCalledTimes(1);
    const shell = find(out, (el) => !!el.props?.adapterInit);
    expect(shell?.props.initialFilters).toMatchObject({ propertyCondition: "Resale", bedrooms: "2", sizeStep: "" });
    expect(shell?.props.adapterInit).toMatchObject({ initialCondition: "Resale", initialBedrooms: 2 });
    const script = find(out, (el) => el.type === "script");
    expect(script?.props.dangerouslySetInnerHTML?.__html).toContain("2 BHK Apartments for Resale in Saravanampatti, Coimbatore");
    expect(emptySlot(out)).toBeNull();
  });

  it("lets the slug's BHK step win over ?bedrooms= and ?sizeStep=", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 });
    const out = await renderListing("2-bhk-apartments-for-resale-in-saravanampatti-coimbatore", { bedrooms: "3", sizeStep: "3-bhk" });
    expect(search.mock.calls[0][0]).toMatchObject({ bedrooms: "2", sizeStep: undefined });
    expect(find(out, (el) => !!el.props?.adapterInit)?.props.initialFilters).toMatchObject({ bedrooms: "2", sizeStep: "" });
  });

  it("seeds a 4-bhk resale page as 4 and above", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 });
    const out = await renderListing("4-bhk-apartments-for-resale-in-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ propertyCondition: "Resale", bedrooms: "4+" });
    expect(find(out, (el) => !!el.props?.adapterInit)?.props.initialFilters).toMatchObject({ bedrooms: "4+" });
  });

  it("keeps a 4-bhk sale page on an exact 4", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 });
    await renderListing("4-bhk-apartments-for-sale-in-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ bedrooms: "4" });
  });

  it("sends a farmland size step and no bedrooms", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 });
    const out = await renderListing("1-acre-to-2-acres-farmlands-for-resale-in-coimbatore");
    const params = search.mock.calls[0][0];
    expect(params).toMatchObject({ listingType: "Sell", propertyType: "farmland", propertyCondition: "Resale", sizeStep: "1-acre-to-2-acres" });
    expect(params.bedrooms).toBeUndefined();
    expect(find(out, (el) => !!el.props?.adapterInit)?.props.initialFilters).toMatchObject({ sizeStep: "1-acre-to-2-acres" });
    expect(find(out, (el) => el.type === "script")?.props.dangerouslySetInnerHTML?.__html).toContain("1–2 Acre Farmlands for Resale in Coimbatore");
  });

  it("keeps sale pages on the sale seed", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 });
    const out = await renderListing("2-bhk-apartments-for-sale-in-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ includeProjects: true, bedrooms: "2", propertyCondition: undefined, sizeStep: undefined });
    expect(find(out, (el) => el.type === "script")?.props.dangerouslySetInnerHTML?.__html).toContain("2 BHK Apartments for Sale in Coimbatore");
  });

  it("shows parent-level resale stock on an empty page: drop size, then locality", async () => {
    search
      .mockResolvedValueOnce(empty) // the page itself
      .mockResolvedValueOnce(empty) // apartments in Saravanampatti
      .mockResolvedValueOnce({ ...empty, items: [item], total: 1 }); // apartments in Coimbatore
    const out = await renderListing("2-bhk-apartments-for-resale-in-saravanampatti-coimbatore");
    expect(search).toHaveBeenCalledTimes(3);
    expect(search.mock.calls[1][0]).toMatchObject({ propertyCondition: "Resale", propertyType: "apartment", location: "Saravanampatti" });
    expect(search.mock.calls[1][0].bedrooms).toBeUndefined();
    expect(search.mock.calls[2][0]).toMatchObject({ propertyCondition: "Resale", propertyType: "apartment", city: "coimbatore" });
    expect(search.mock.calls[2][0].location).toBeUndefined();
    const fallback = emptySlot(out);
    expect(fallback?.type).toBe(ResaleFallbackSection);
    // Inside the results column, not after the shell.
    expect(find(out, (el) => el.type === ResaleFallbackSection)).toBeNull();
    const html = renderToStaticMarkup(fallback!);
    expect(html).toContain("No resale apartments here yet — nearby resale listings");
    expect(html).toContain("Lake View Flat");
    expect(html).toContain('href="/apartments-for-sale-in-saravanampatti-coimbatore"');
  });

  it("renders only the sale link when the parent levels are empty too", async () => {
    search.mockResolvedValue(empty);
    const out = await renderListing("below-3-cents-plots-for-resale-in-saravanampatti-coimbatore");
    expect(search).toHaveBeenCalledTimes(3);
    expect(search.mock.calls[1][0].sizeStep).toBeUndefined();
    const html = renderToStaticMarkup(emptySlot(out)!);
    expect(html).not.toContain("nearby resale listings");
    expect(html).toContain("No resale plots here yet");
    expect(html).toContain('href="/plots-for-sale-in-saravanampatti-coimbatore"');
  });

  it("does not offer the fallback when query filters made the page empty", async () => {
    search.mockResolvedValue(empty);
    const out = await renderListing("apartments-for-resale-in-coimbatore", { minPrice: "9000000" });
    expect(search).toHaveBeenCalledTimes(1);
    expect(emptySlot(out)).toBeNull();
  });

  it("still offers the fallback when only sort is in the query", async () => {
    search.mockResolvedValue(empty);
    const out = await renderListing("apartments-for-resale-in-coimbatore", { sort: "low_to_high" });
    expect(emptySlot(out)?.type).toBe(ResaleFallbackSection);
  });

  it("streams the resale links behind their own Suspense boundary", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 });
    const out = await renderListing("apartments-for-resale-in-coimbatore");
    const boundary = find(out, (el) => el.type === Suspense && !!find(el.props.children, (c) => typeof c.type === "function" && c.type.name === "ResaleLinksSection"));
    expect(boundary).not.toBeNull();
  });
});
