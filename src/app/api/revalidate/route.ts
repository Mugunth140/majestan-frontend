import { NextRequest, NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
import { INVENTORY_TAG, SEO_CONTENT_TAG, seoPathTags } from "@/lib/public-cache-tags";

/**
 * Pages that merely mention a listing (hubs, similar listings, footer counts,
 * which is every page) keep serving their cached copy and rebuild in the
 * background. Expiring them outright made the next visitor to every page on
 * the site wait for a full render after each CRM save.
 */
function refreshSharedPages(...tags: string[]) {
  for (const tag of new Set([...tags, INVENTORY_TAG, SEO_CONTENT_TAG, "pseo-inventory"]))
    revalidateTag(tag, "max");
}

const SECTION_PATHS = [
  "",
  "/amenities",
  "/floor-plan",
  "/floor-plans",
  "/locality",
  "/photos",
  "/price",
  "/specifications",
  "/videos",
];

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { slug, tag, secret } = body;

    // No hardcoded fallback: it let anyone purge the site's cache.
    const expected = process.env.REVALIDATE_SECRET;
    if (!expected || secret !== expected) {
      return NextResponse.json({ message: "Invalid token" }, { status: 401 });
    }

    // Tag-based revalidation (for listing pages)
    if (tag) {
      refreshSharedPages(tag);
      return NextResponse.json({ revalidated: true, tag });
    }

    if (!slug) {
      return NextResponse.json({ message: "slug or tag is required" }, { status: 400 });
    }

    refreshSharedPages();
    // The listing itself is never served stale: sold and renamed records
    // expire before the next render, by path and by listing code.
    for (const seoTag of seoPathTags(`/${slug}`)) revalidateTag(seoTag, { expire: 0 });
    // Literal paths take no type: with one, the tag matches no cached page.
    revalidatePath(`/detail-render/${slug}`);

    // Slug-based revalidation (for individual property pages)
    for (const section of SECTION_PATHS) {
      revalidatePath(`/${slug}${section}`);
      if (section) revalidatePath(`/detail-section/${slug}${section}`);
    }

    return NextResponse.json({ revalidated: true, slug, sections: SECTION_PATHS.length });
  } catch {
    return NextResponse.json({ message: "Error revalidating" }, { status: 500 });
  }
}
