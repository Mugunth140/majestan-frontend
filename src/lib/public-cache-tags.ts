// Public data only. Account, admin and enquiry responses must never use these tags.
export const SEO_CONTENT_TAG = "public-seo";
export const SEO_ORGANIZATION_TAG = "public-organization";
export const INVENTORY_TAG = "public-inventory";

/**
 * One listing's cached data, by the code its URLs end in ("...-ap2594"). The
 * CRM knows a listing by an internal slug that differs from its public URL;
 * the code is the part both share.
 */
export function listingCodeTags(slug: string): string[] {
  const code = /-([a-z]{1,6}\d+)$/i.exec(slug)?.[1];
  return code ? [`listing-code:${code.toLowerCase()}`] : [];
}

export function seoPathTags(path: string): string[] {
  const tag = `seo-path:${path}`;
  return [...(tag.length <= 256 ? [tag] : []), ...listingCodeTags(path)];
}

export function seoEndpointTags(endpoint: string): string[] {
  if (endpoint === "organization") return [SEO_ORGANIZATION_TAG];
  const url = new URL(endpoint, "https://seo.internal/");
  const path = url.searchParams.get("path");
  return [SEO_CONTENT_TAG, ...(path ? seoPathTags(path) : [])];
}
