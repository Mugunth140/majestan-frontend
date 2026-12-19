import { toLocationSlug } from "@/lib/seo-urls";

/** Internal routes the proxy rewrites public URLs to; the server may see these. */
const INTERNAL_PREFIX = /^\/(?:detail-render|detail-section|seo-route|seo-section|listing-render|project-status-render)(?=\/)/;
/** A listing or project detail URL ends in its code: "…-pallavaram-chennai-pa0350". */
const DETAIL_CODE = /-[a-z]{1,3}\d{3,6}$/;

/**
 * The city a page is about, from its URL, so the header, filters and footer
 * of a Chennai page name Chennai in the server HTML instead of the visitor's
 * default city. Listing URLs end in the city ("apartments-for-sale-in-
 * pallavaram-chennai"); detail URLs carry it before their code. Null when the
 * URL names none of `cities`.
 */
export function cityFromPath(pathname: string | null | undefined, cities: readonly string[]): string | null {
  if (!pathname) return null;
  const segment = pathname.replace(INTERNAL_PREFIX, "").split("/")[1] ?? "";
  const known = cities
    .map((name) => ({ name, slug: toLocationSlug(name) }))
    .filter((c) => c.slug)
    // "bangalore-north" before "bangalore".
    .sort((a, b) => b.slug.length - a.slug.length);

  // Project hubs: "new-projects-in-chennai", "ready-to-move-projects-in-kalapatti-coimbatore".
  const hub = segment.match(/^(?:new|new-launch|under-construction|ready-to-move)-projects-in-([a-z0-9-]+)$/);
  if (hub) return known.find((c) => hub[1] === c.slug || hub[1].endsWith(`-${c.slug}`))?.name ?? null;
  const listing = segment.match(/-for-(?:sale|rent|resale)-in-([a-z0-9-]+)$/);
  if (listing) {
    const tail = listing[1];
    return known.find((c) => tail === c.slug || tail.endsWith(`-${c.slug}`))?.name ?? null;
  }
  if (DETAIL_CODE.test(segment)) {
    const words = `-${segment.replace(DETAIL_CODE, "")}-`;
    let best: { name: string; at: number } | null = null;
    for (const c of known) {
      const at = words.lastIndexOf(`-${c.slug}-`);
      if (at >= 0 && (!best || at > best.at)) best = { name: c.name, at };
    }
    return best?.name ?? null;
  }
  return null;
}
