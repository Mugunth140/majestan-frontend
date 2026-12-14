import { notFound, permanentRedirect } from "next/navigation";
import { API_BASE_URL } from "@/lib/api";
import { getSeo, getSeoForDetail, type SeoSnapshot } from "@/lib/seo-engine";
import { buildResaleSlug, parsePseoSlug, toLocationSlug } from "@/lib/seo-urls";

// Where a dead URL should go instead of a 404 (Search Console, 2026-12-04):
//
// 1. Old listing URLs whose listing is gone, e.g.
//    /office-shop-space-for-rent-lease-in-ramanathapuram-coimbatore-cs155.
//    Never map by the code: ids were reused, so "-ap106" is a different home
//    today. The slug still says what and where, so send it to that locality's
//    listing page, else the city page for the type.
// 2. Listing pages for a locality we don't know, usually a misspelling
//    ("saravannampatti") or an old area name. Use the nearest real locality,
//    else the city page.

export type KnownLocality = { slug: string; city: string };

const CITIES = ["coimbatore", "bangalore", "chennai"];

// Listing code prefix -> listing-page type slug. Project codes (pa/pv/pp)
// carry the unit type in their second letter.
const CODE_TYPES: Record<string, string> = {
  ap: "apartments",
  pa: "apartments",
  v: "villas",
  pv: "villas",
  p: "plots",
  pp: "plots",
  cs: "commercial-spaces",
  is: "industrial-spaces",
  in: "industrial-spaces",
  ip: "independent-houses",
  pn: "individual-portions",
  cw: "coworking",
  fl: "farmlands",
};

const LISTING_CODE = /-([a-z]{1,3})\d+$/;

/** Edit distance, for spelling variants of the same locality. */
function distance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let previous = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const current = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, previous + (a[i - 1] === b[j - 1] ? 0 : 1));
      previous = current;
    }
  }
  return row[b.length];
}

/**
 * The known locality a slug most likely means: an exact match, else the one
 * clearly nearest in spelling. Different areas can be two letters apart
 * ("thottipalayam" / "chettipalayam"), so a match must start with the same two
 * letters and be 1 edit away (2 for names of 14+ letters); ties give null.
 */
export function closestLocality(slug: string, city: string, known: KnownLocality[]): string | null {
  const names = known.filter((l) => l.city === city).map((l) => l.slug);
  if (names.includes(slug)) return slug;
  const allowed = slug.replace(/-/g, "").length >= 14 ? 2 : 1;
  let best: string | null = null;
  let bestDistance = Infinity;
  let tied = false;
  for (const name of names) {
    if (name.slice(0, 2) !== slug.slice(0, 2)) continue;
    const d = distance(slug.replace(/-/g, ""), name.replace(/-/g, ""));
    if (d < bestDistance) {
      best = name;
      bestDistance = d;
      tied = false;
    } else if (d === bestDistance && name !== best) tied = true;
  }
  return best && bestDistance <= allowed && !tied ? best : null;
}

/** Ordered listing-page paths to try for a dead URL; the first that exists wins. */
export function planListingFallback(slug: string, known: KnownLocality[]): string[] {
  const s = slug.toLowerCase();
  const pseo = parsePseoSlug(s);
  if (pseo && !LISTING_CODE.test(s)) {
    if (!CITIES.includes(pseo.city)) return [];
    if (pseo.condition === "Resale") {
      // Resale stays resale: same size step, corrected locality, then the city.
      const page = (locality?: string, step?: string) =>
        `/${buildResaleSlug(pseo.propertyTypeSlug, pseo.city, locality, step)}`;
      const step = pseo.sizeStep;
      const out: string[] = [];
      if (pseo.sublocation) {
        const match = closestLocality(pseo.sublocation, pseo.city, known);
        if (match && match !== pseo.sublocation) out.push(page(match, step));
      }
      if (step && pseo.sublocation) out.push(page(pseo.sublocation));
      out.push(page(undefined, step));
      if (step) out.push(page());
      return [...new Set(out)].filter((path) => path !== `/${s}`);
    }
    const bhk = pseo.bedrooms ? `${pseo.bedrooms}-bhk-` : "";
    const mode = pseo.listingType === "Rent" ? "rent" : "sale";
    const base = `${pseo.propertyTypeSlug}-for-${mode}-in-`;
    const out: string[] = [];
    if (pseo.sublocation) {
      const match = closestLocality(pseo.sublocation, pseo.city, known);
      if (match && match !== pseo.sublocation) out.push(`/${bhk}${base}${match}-${pseo.city}`);
    }
    if (bhk && pseo.sublocation) out.push(`/${base}${pseo.sublocation}-${pseo.city}`);
    out.push(`/${bhk}${base}${pseo.city}`);
    if (bhk) out.push(`/${base}${pseo.city}`);
    return [...new Set(out)].filter((path) => path !== `/${s}`);
  }

  const code = LISTING_CODE.exec(s);
  if (!code) return [];
  const type = CODE_TYPES[code[1]];
  if (!type) return [];
  const mode = /-(for-rent|rent|lease)-/.test(`-${s}-`) ? "rent" : "sale";
  const tokens = s.replace(LISTING_CODE, "").split("-");
  const city = CITIES.find((c) => tokens.includes(c)) ?? "coimbatore";
  // The locality sits after the last "in" and before the city, among project
  // names and sizes: "...-in-elysium-casa-del-sol-saravanampatti-coimbatore-2250-sq-ft".
  const lastIn = tokens.lastIndexOf("in");
  const area = tokens
    .slice(lastIn >= 0 ? lastIn + 1 : 0)
    .filter((t) => t !== city && !/^\d+$/.test(t) && !["sq", "ft", "sqft"].includes(t));
  const names = new Set(known.filter((l) => l.city === city).map((l) => l.slug));
  let locality: string | null = null;
  // Prefer the rightmost, longest run of words that is a known locality.
  for (let end = area.length; end > 0 && !locality; end--)
    for (let size = Math.min(3, end); size >= 1 && !locality; size--) {
      const candidate = area.slice(end - size, end).join("-");
      if (names.has(candidate)) locality = candidate;
    }
  if (!locality && area.length) locality = closestLocality(area[area.length - 1], city, known);
  const base = `/${type}-for-${mode}-in-`;
  return [...(locality ? [`${base}${locality}-${city}`] : []), `${base}${city}`];
}

async function knownLocalities(): Promise<KnownLocality[]> {
  try {
    const res = await fetch(`${API_BASE_URL}/metadata/sublocations`, {
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const list: Array<{ sublocation?: string; city?: string }> = Array.isArray(data)
      ? data
      : data.data || data.items || [];
    return list.flatMap((l) => {
      if (!l.sublocation || !l.city) return [];
      const city = toLocationSlug(l.city);
      // Registry names can carry the city ("Medavakkam, Chennai").
      const name = l.sublocation.trim().replace(/[,\s]+$/, "").replace(new RegExp(`,\\s*${l.city}$`, "i"), "");
      return [{ slug: toLocationSlug(name), city }];
    });
  } catch {
    return [];
  }
}

/** A live listing page to send this dead URL to, or null to keep the 404. */
export async function resolveListingFallback(slug: string): Promise<string | null> {
  const candidates = planListingFallback(slug, await knownLocalities()).slice(0, 3);
  for (const path of candidates) {
    const seo = await getSeo(path);
    if (seo && !seo.gone && !seo.redirect && seo.scope === "listing") return path;
  }
  return null;
}

/**
 * Redirect a dead URL to its fallback listing page, else 404. Call it from the
 * page only, not generateMetadata: redirecting from both sent two Location
 * headers. The routes are ISR-cached; a cached 308 keeps its Location (checked
 * on a production build), while connection() here fails the render with
 * DYNAMIC_SERVER_USAGE.
 */
export async function redirectOrNotFound(slug: string): Promise<never> {
  const destination = await resolveListingFallback(slug);
  if (destination) permanentRedirect(destination);
  notFound();
}

/**
 * Strict SEO lookup for a listing-page path: null when the backend rejects the
 * path (Next's not-found signal), but backend errors and timeouts still throw,
 * so an outage renders an error page instead of a cached redirect.
 */
export async function listingSeoOrNull(path: string): Promise<SeoSnapshot | null> {
  try {
    const seo = await getSeoForDetail(path);
    return seo && !seo.gone && seo.scope === "listing" ? seo : null;
  } catch (error) {
    const digest = (error as { digest?: unknown })?.digest;
    if (typeof digest === "string" && digest.startsWith("NEXT_HTTP_ERROR_FALLBACK;404")) return null;
    throw error;
  }
}
