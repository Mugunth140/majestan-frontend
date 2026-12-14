import { SEO_API_BASE } from "@/lib/seo-api-base";

export type ResaleLinkStep = { key: string; label: string; path: string; total: number };
export type ResaleLinkLocality = { name: string; path: string; total: number };
export type ResaleLinks = {
  total: number;
  steps: ResaleLinkStep[];
  localities: ResaleLinkLocality[];
};

/**
 * Resale page links for a type × city × locality ('' type = all types).
 * Public, time-cached and request-independent so pages stay ISR-cacheable.
 * Any failure yields null so callers render nothing.
 */
export async function getResaleLinks(
  type: string,
  city: string,
  locality?: string,
): Promise<ResaleLinks | null> {
  try {
    const qs = new URLSearchParams({ type, city, locality: locality ?? "" });
    const res = await fetch(`${SEO_API_BASE}/seo-engine/resale-links?${qs}`, {
      next: { revalidate: 300 },
      headers: process.env.INTERNAL_API_KEY
        ? { "x-internal-key": process.env.INTERNAL_API_KEY }
        : {},
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const payload = await res.json();
    const data = payload?.data ?? payload;
    if (!data || typeof data.total !== "number") return null;
    return {
      total: data.total,
      steps: Array.isArray(data.steps) ? data.steps : [],
      localities: Array.isArray(data.localities) ? data.localities : [],
    };
  } catch {
    return null;
  }
}
