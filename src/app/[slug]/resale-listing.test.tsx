import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { searchProperties } from "@/lib/api";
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
const empty = { items: [], total: 0, page: 1, limit: 12 };
const item = { id: 9, propertyType: "apartment", legacyPropertyType: "apartment", propertyname: "Lake View Flat", city: "Coimbatore", slug_url: "lake-view-flat-pa0009" };

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [{ sublocation: "Saravanampatti", city: "Coimbatore" }] }));
});
afterEach(() => {
  vi.unstubAllGlobals();
  search.mockReset();
});

function find(node: ReactNode, match: (el: ReactElement<any>) => boolean): ReactElement<any> | null {
  if (Array.isArray(node)) {
    for (const child of node) {
      const hit = find(child, match);
      if (hit) return hit;
    }
    return null;
  }
  if (!isValidElement(node)) return null;
  const el = node as ReactElement<any>;
  if (match(el)) return el;
  return find(el.props.children, match);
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
    search.mockResolvedValue({ ...empty, items: [item], total: 1 } as any);
    const out = await renderListing("2-bhk-apartments-for-resale-in-saravanampatti-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ listingType: "Sell", propertyType: "apartment", propertyCondition: "Resale", bedrooms: "2", location: "Saravanampatti" });
    expect(search.mock.calls[0][0].includeProjects).toBeFalsy();
    expect(search).toHaveBeenCalledTimes(1);
    const shell = find(out, (el) => !!el.props?.adapterInit);
    expect(shell?.props.initialFilters).toMatchObject({ propertyCondition: "Resale", bedrooms: "2", sizeStep: "" });
    expect(shell?.props.adapterInit).toMatchObject({ initialCondition: "Resale", initialBedrooms: 2 });
    const script = find(out, (el) => el.type === "script");
    expect(script?.props.dangerouslySetInnerHTML.__html).toContain("2 BHK Apartments for Resale in Saravanampatti, Coimbatore");
    expect(find(out, (el) => el.type === ResaleFallbackSection)).toBeNull();
  });

  it("lets the slug's BHK step win over ?bedrooms= and ?sizeStep=", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 } as any);
    const out = await renderListing("2-bhk-apartments-for-resale-in-saravanampatti-coimbatore", { bedrooms: "3", sizeStep: "3-bhk" });
    expect(search.mock.calls[0][0]).toMatchObject({ bedrooms: "2", sizeStep: undefined });
    expect(find(out, (el) => !!el.props?.adapterInit)?.props.initialFilters).toMatchObject({ bedrooms: "2", sizeStep: "" });
  });

  it("seeds a 4-bhk resale page as 4 and above", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 } as any);
    const out = await renderListing("4-bhk-apartments-for-resale-in-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ propertyCondition: "Resale", bedrooms: "4+" });
    expect(find(out, (el) => !!el.props?.adapterInit)?.props.initialFilters).toMatchObject({ bedrooms: "4+" });
  });

  it("keeps a 4-bhk sale page on an exact 4", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 } as any);
    await renderListing("4-bhk-apartments-for-sale-in-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ bedrooms: "4" });
  });

  it("sends a farmland size step and no bedrooms", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 } as any);
    const out = await renderListing("1-acre-to-2-acres-farmlands-for-resale-in-coimbatore");
    const params = search.mock.calls[0][0];
    expect(params).toMatchObject({ listingType: "Sell", propertyType: "farmland", propertyCondition: "Resale", sizeStep: "1-acre-to-2-acres" });
    expect(params.bedrooms).toBeUndefined();
    expect(find(out, (el) => !!el.props?.adapterInit)?.props.initialFilters).toMatchObject({ sizeStep: "1-acre-to-2-acres" });
    expect(find(out, (el) => el.type === "script")?.props.dangerouslySetInnerHTML.__html).toContain("1–2 Acre Farmlands for Resale in Coimbatore");
  });

  it("keeps sale pages on the sale seed", async () => {
    search.mockResolvedValue({ ...empty, items: [item], total: 1 } as any);
    const out = await renderListing("2-bhk-apartments-for-sale-in-coimbatore");
    expect(search.mock.calls[0][0]).toMatchObject({ includeProjects: true, bedrooms: "2", propertyCondition: undefined, sizeStep: undefined });
    expect(find(out, (el) => el.type === "script")?.props.dangerouslySetInnerHTML.__html).toContain("2 BHK Apartments for Sale in Coimbatore");
  });

  it("shows parent-level resale stock on an empty page: drop size, then locality", async () => {
    search
      .mockResolvedValueOnce(empty as any) // the page itself
      .mockResolvedValueOnce(empty as any) // apartments in Saravanampatti
      .mockResolvedValueOnce({ ...empty, items: [item], total: 1 } as any); // apartments in Coimbatore
    const out = await renderListing("2-bhk-apartments-for-resale-in-saravanampatti-coimbatore");
    expect(search).toHaveBeenCalledTimes(3);
    expect(search.mock.calls[1][0]).toMatchObject({ propertyCondition: "Resale", propertyType: "apartment", location: "Saravanampatti" });
    expect(search.mock.calls[1][0].bedrooms).toBeUndefined();
    expect(search.mock.calls[2][0]).toMatchObject({ propertyCondition: "Resale", propertyType: "apartment", city: "coimbatore" });
    expect(search.mock.calls[2][0].location).toBeUndefined();
    const fallback = find(out, (el) => el.type === ResaleFallbackSection);
    const html = renderToStaticMarkup(fallback!);
    expect(html).toContain("No resale apartments here yet — nearby resale listings");
    expect(html).toContain("Lake View Flat");
    expect(html).toContain('href="/apartments-for-sale-in-saravanampatti-coimbatore"');
  });

  it("renders only the sale link when the parent levels are empty too", async () => {
    search.mockResolvedValue(empty as any);
    const out = await renderListing("below-3-cents-plots-for-resale-in-saravanampatti-coimbatore");
    expect(search).toHaveBeenCalledTimes(3);
    expect(search.mock.calls[1][0].sizeStep).toBeUndefined();
    const html = renderToStaticMarkup(find(out, (el) => el.type === ResaleFallbackSection)!);
    expect(html).not.toContain("nearby resale listings");
    expect(html).toContain('href="/plots-for-sale-in-saravanampatti-coimbatore"');
  });
});
