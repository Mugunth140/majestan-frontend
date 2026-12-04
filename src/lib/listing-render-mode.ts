import { cache } from "react";

/**
 * Per-request flag: true while the cached listing route (app/listing-render)
 * renders. The listing page then hands the client shell the public path and
 * an empty query instead of reading the URL (see CachedListingShell).
 */
export const listingRenderMode = cache(() => ({ cached: false }));
