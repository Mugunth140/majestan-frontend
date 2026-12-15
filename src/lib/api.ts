import { searchText, searchChoice, searchPage, searchLimit } from "./search-query";
import { trackSiteEvent, siteAnalyticsContext } from './site-analytics';
import { sanitizePublicAreas } from "./seo-quality";
import { getSublocation, type LocationRecord } from "./location-display";
import type { ProjectListItem } from "./api/projects";
import { useUserAuthStore } from "@/store/userAuthStore";

export class ApiRequestError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "ApiRequestError";
  }
}

export type Sublocation = {
  id: number;
  sublocation: string;
  cityId: number;
  city: string;
  state: string;
  postalCode: string | null;
  description?: string | null;
};

export type City = {
  id: number;
  city: string;
  state: string;
  country: string;
};

export type UnitType = {
  id: number;
  unittype: string;
};

export type HomeBanner = {
  id: number;
  image: string;
  href: string | null;
};

export type FeaturedProperty = {
  id: number;
  /** Any listing type: apartment, villa, plot, commercial… */
  propertyType: string;
  detailPath: string;
  slugUrl: string | null;
  propertyName: string | null;
  sublocation: string | null;
  photo: string | null;
  postType: string | null;
  expectedSalePrice: string | number | null;
  monthlyRent: string | number | null;
  pricePerSqft: string | number | null;
  bedrooms: number | null;
  areaSqft: string | null;
  facing: string | null;
  propertyCondition: string | null;
  possession: string | null;
};

export type GoogleReview = {
  authorName: string;
  authorUrl: string | null;
  photoUrl: string | null;
  rating: number;
  text: string;
  relativeTime: string;
  time: number;
};

/** Live from Majestan Realty's Google Business listing; null when unavailable. */
export type GoogleReviews = {
  rating: number;
  total: number;
  url: string | null;
  writeReviewUrl: string;
  reviews: GoogleReview[];
};

export type HomePageData = {
  filters: {
    sublocations: Sublocation[];
    unitTypes: UnitType[];
  };
  banners: HomeBanner[];
  /** Curated in the CRM (Showcases); the newest apartments until curated. */
  handpickedProperties: FeaturedProperty[];
  /** Curated in the CRM (Showcases); the newest projects until curated. */
  featuredProjects: ProjectListItem[];
  googleReviews: GoogleReviews | null;
};

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

const DEFAULT_API_BASE_URL = "http://localhost:5000/api/v1";
// NEXT_PUBLIC_API_BASE_URL may be a same-origin path (e.g. "/site-api") for
// browsers — never use a relative value server-side (Node fetch needs absolute).
const isAbsoluteUrl = (u: string | undefined) => !!u && /^https?:\/\//i.test(u);
const SERVER_API_BASE_URL =
  (isAbsoluteUrl(process.env.API_BASE_URL) && process.env.API_BASE_URL as string) ||
  (isAbsoluteUrl(process.env.NEXT_PUBLIC_API_BASE_URL) && process.env.NEXT_PUBLIC_API_BASE_URL as string) ||
  DEFAULT_API_BASE_URL;

// Browser calls must stay same-origin: the /site-api middleware proxy forwards
// to the backend server-side. Absolute backend URLs break in browsers
// (localhost unreachable, cross-origin port blocked, mixed-content on https).
const BROWSER_API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL
  || '/site-api';

export const API_BASE_URL =
  typeof window === "undefined" ? SERVER_API_BASE_URL : BROWSER_API_BASE_URL;

export async function fetchApi<T>(
  path: string,
  init?: RequestInit,
  _retryCount = 0,
): Promise<T> {
  let controller: AbortController | undefined;
  let timeoutId: NodeJS.Timeout | undefined;

  // Add an 8-second timeout to prevent SSR hanging on Docker network issues
  if (!init?.signal) {
    controller = new AbortController();
    timeoutId = setTimeout(() => controller!.abort(), 8000);
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: init?.signal || controller?.signal,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
      next: (init as any)?.next ?? (init?.cache === "no-store" ? undefined : { revalidate: 60 }),
    }).catch((error: unknown) => {
      if (typeof window !== 'undefined' && error instanceof TypeError) trackSiteEvent('api_error', { statusCode: 0 });
      throw error;
    });

    if (response.status === 401) {
      if (typeof window !== "undefined") {
        useUserAuthStore.getState().logout();
      }
      throw new ApiRequestError("Your session expired. Please sign in again.", 401);
    }

    // 429 Too Many Requests — back off and retry once (server-side only).
    // On the client the user can simply refetch; a 1-second delay in the
    // browser would block the UI thread and is not worth the complexity.
    if (response.status === 429 && _retryCount === 0 && typeof window === "undefined") {
      const retryAfterHeader = response.headers.get("Retry-After");
      const delayMs = retryAfterHeader
        ? Math.min(parseInt(retryAfterHeader, 10) * 1000, 5000)
        : 1000;
      await new Promise((resolve) => setTimeout(resolve, delayMs));
      return fetchApi<T>(path, init, 1);
    }

    if (!response.ok) {
      if (typeof window !== 'undefined' && (response.status === 0 || response.status === 429 || response.status >= 500)) trackSiteEvent('api_error', { statusCode: response.status });
      const method = (init?.method || "GET").toUpperCase();
      const error = await response.json().catch(() => null);
      const detail = Array.isArray(error?.message) ? error.message.join(". ") : error?.message;
      throw new ApiRequestError(
        response.status < 500 && typeof detail === "string" ? detail :
          `API request failed: ${response.status} ${response.statusText} for ${method} ${path}`,
        response.status,
      );
    }

    const payload = (await response.json()) as ApiEnvelope<T> | T;

    if (
      typeof payload === "object" &&
      payload !== null &&
      "success" in payload &&
      "data" in payload
    ) {
      return (payload as ApiEnvelope<T>).data;
    }

    return payload as T;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

export async function getHomePageData(): Promise<HomePageData> {
  return fetchApi<HomePageData>("/home");
}

export async function getCities(signal?: AbortSignal): Promise<City[]> {
  return fetchApi<City[]>("/metadata/cities", { next: { revalidate: 3600 }, signal });
}

export async function createEnquiry(payload: {
  name: string;
  email?: string;
  phone: string;
  propertyType?: string;
  listingType?: string;
  message?: string;
  source?: string;
  pageUrl?: string;
  location?: string;
  whatsappOptIn?: boolean;
}) {
  const result = await fetchApi<{ id: number; submitted: boolean }>("/leads/enquiry", {
    method: "POST",
    body: JSON.stringify(payload),
    cache: "no-store",
  });
  if (result.submitted) trackSiteEvent('enquiry_submitted');
  return result;
}

/* ── Property Search ───────────────────────────────────────── */

export type PropertySearchParams = {
  includeProjects?: boolean;
  propertyType?: string;
  listingType?: string;
  location?: string;
  city?: string;
  propertyName?: string;
  minPrice?: string;
  maxPrice?: string;
  minArea?: string;
  maxArea?: string;
  bedrooms?: string;
  facing?: string;
  furnishing?: string;
  propertyAge?: string;
  propertyCondition?: string;
  possession?: string;
  /** Resale size step key, e.g. "2-bhk", "below-3-cents" (resale pages only). */
  sizeStep?: string;
  sort?: string;
  page?: number;
  limit?: number;
  /** Rent road hub: road slug ("avinashi-road"), ORed with `location`. */
  road?: string;
  /** Rent use hub: office | shop | showroom | warehouse. */
  use?: string;
};

export type PropertySearchItem = {
  id: number;
  status?: string;
  listingKind?: 'property' | 'project';
  project?: ProjectListItem;
  propertyType: string;
  legacyPropertyType: string;
  propertyname?: string;
  city?: string;
  sublocation?: string;
  address?: string;
  posttype?: string;
  expectedsaleprice?: string;
  monthly_rent?: string;
  photo1?: string;
  photo2?: string;
  slug_url?: string;
  unittype?: string;
  configuration?: string;
  build_up_area?: string;
  buildup_area?: string;
  carpet_area?: string;
  super_build_up_area?: string;
  plot_area?: string;
  totalarea?: string;
  units?: any[];
  unitsize?: string;
  project_area?: string;
  facing?: string;
  facing_direction?: string;
  floor?: string;
  total_floors?: string;
  furnishing_status?: string;
  property_age?: string;
  ageofproperty?: string;
  age_of_property?: string;
  parking1?: string;
  parking2?: string;
  parking?: string;
  amenities?: string;
  key_highlight?: string;
  apartment_code?: string;
  villa_code?: string;
  [key: string]: unknown;
};

export type PropertySearchResponse = {
  items: PropertySearchItem[];
  total: number;
  page: number;
  limit: number;
};

/** Map frontend form values to backend PropertyType DB enum values */
const PROPERTY_TYPE_MAP: Record<string, string> = {
  // wizard/form values → DB enum values
  apartment:          "apartment",
  villa:              "villa",
  plot:               "plot",
  commercial:         "commercial",
  commercialspace:    "commercial",
  "commercial-space": "commercial",
  industrial:         "industrial",
  industrialspace:    "industrial",
  "industrial-space": "industrial",
  individual_portion: "individual_portion",
  independenthouse:   "individual_portion",
  "independent-house":"individual_portion",
  "individual-house": "individual_portion",
  portion:            "portion",
  "individual-portion":"portion",
  individualportion:  "portion",
  farmland:           "farmland",
  farmlands:          "farmland",
  coworking:          "coworking",
};

export async function searchProperties(
  params: PropertySearchParams,
  isrTags?: string[],
  /** Time-based ISR revalidate in seconds (no tags). Use for SSR seed fetches that
   *  must not be dynamic. Ignored when isrTags is set. */
  revalidateSeconds?: number,
): Promise<PropertySearchResponse> {
  const query = new URLSearchParams();

  if (params.includeProjects) query.set("includeProjects", "true");
  if (params.propertyType) {
    const mapped = PROPERTY_TYPE_MAP[params.propertyType] ?? params.propertyType;
    query.set("propertyType", searchText(mapped, 64) ?? "");
  }
  const listingType = searchChoice(params.listingType, ["Sell", "Rent"]);
  if (listingType) query.set("listingType", listingType);
  if (params.location) query.set("location", searchText(params.location, 100) ?? "");
  if (params.city) query.set("city", searchText(params.city, 100) ?? "");
  if (params.propertyName) query.set("propertyName", searchText(params.propertyName, 120) ?? "");
  if (params.minPrice) query.set("minPrice", searchText(params.minPrice, 32) ?? "");
  if (params.maxPrice) query.set("maxPrice", searchText(params.maxPrice, 32) ?? "");
  if (params.minArea) query.set("minArea", searchText(params.minArea, 32) ?? "");
  if (params.maxArea) query.set("maxArea", searchText(params.maxArea, 32) ?? "");
  if (params.bedrooms) query.set("bedrooms", searchText(params.bedrooms, 8) ?? "");
  if (params.facing) query.set("facing", params.facing);
  if (params.furnishing) query.set("furnishing", params.furnishing);
  if (params.propertyAge) query.set("propertyAge", searchText(params.propertyAge, 16) ?? "");
  const condition = searchChoice(params.propertyCondition, ["New", "Resale"]);
  if (condition && listingType !== "Rent") query.set("propertyCondition", condition);
  const possession = searchChoice(params.possession, ["ready_to_move", "under_construction"]);
  if (possession && listingType !== "Rent") query.set("possession", possession);
  if (params.sizeStep && listingType !== "Rent") query.set("sizeStep", searchText(params.sizeStep, 32) ?? "");
  if (params.road && /^[a-z0-9-]{1,60}$/.test(params.road)) query.set("road", params.road);
  const use = searchChoice(params.use, ["office", "shop", "showroom", "warehouse"]);
  if (use) query.set("use", use);
  const sort = searchChoice(params.sort, ["low_to_high", "high_to_low", "Area_low_to_high", "Area_high_to_low"]);
  if (sort) query.set("sort", sort);
  if (params.page) query.set("page", String(searchPage(params.page)));
  if (params.limit) query.set("limit", String(searchLimit(params.limit, 14)));

  // No ISR caching here: every unique query-string permutation would create a
  // separate cache entry in .next/cache (unbounded growth from crawlers/filters).
  let fetchOptions: RequestInit;
  if (isrTags && isrTags.length > 0) {
    // Tag-based ISR — used for property detail pages where granular revalidation matters.
    // NOTE: ISR tag deduplication can cause 429 errors to escape try/catch in some
    // Next.js versions; avoid on high-volume PSEO render paths.
    fetchOptions = { next: { tags: isrTags, revalidate: 3600 } } as any;
  } else if (revalidateSeconds !== undefined) {
    // Time-based ISR with no tags — safe for PSEO SSR seed fetches.
    fetchOptions = { next: { revalidate: revalidateSeconds } } as any;
  } else {
    // Default: fully dynamic, no cache.
    fetchOptions = { cache: "no-store" };
  }

  const res = await fetchApi<PropertySearchResponse>(`/properties?${query.toString()}`, fetchOptions);

  if (res && Array.isArray(res.items)) {
    res.items = res.items.map((item: any) => {
      if (item.listingKind === "project") return item;
      item = sanitizePublicAreas(item);
      // Skip if already mapped
      if (item.propertyname !== undefined && item.propertyname === item.title) return item;
      
      const images = item.propertyImages || item.images || item.__propertyImages__ || [];
      const primaryImage = images.find((i: any) => i.isPrimary) || images[0];
      const details = item.propertyDetails || item.details || item.__propertyDetails__ || {};
      const locations = item.propertyLocations || item.locations || item.__propertyLocations__ || [];
      
      return {
        ...item,
        propertyname: item.title,
        // The address is a street address, not a locality. Prefer an explicit
        // locality field and fall back to the city rather than showing the
        // full address in the listing card.
        sublocation:
          getSublocation(locations[0] as LocationRecord) ||
          locations[0]?.name ||
          item.city ||
          "",
        address: item.city ? `${item.city}, ${item.state || ''}`.replace(/,\s*$/, '') : '',
        posttype: item.listingType || (item.status === 'rented' || item.status?.toLowerCase().includes('rent') ? 'Rent' : 'Sell'),
        expectedsaleprice: item.price,
        monthly_rent: item.price,
        photo1: primaryImage?.imageUrl || null,
        slug_url: item.slug || item.propertyCode,
        sq_ft: details.areaSqft?.toString() || "0",
        build_up_area: details.areaSqft?.toString() || "0",
        unittype: details.bedrooms ? `${details.bedrooms} BHK` : null,
        facing: details.facing || null,
        units: item.propertyUnits || item.units || [],
      };
    });
  }

  return res;
}

export async function getPropertyBySlug(slug: string): Promise<any> {
  return fetchApi<any>(`/properties/by-slug/${slug}`, {
    next: { revalidate: 3600 },
  });
}

const pendingListingSubmissions=new Map<string,string>();
function listingSubmission(kind:string,payload:unknown) {
  try{if(!globalThis.crypto?.randomUUID)return {};const fingerprint=kind+JSON.stringify(payload);let id=pendingListingSubmissions.get(fingerprint);if(!id){id=crypto.randomUUID();if(pendingListingSubmissions.size>=100)pendingListingSubmissions.delete(pendingListingSubmissions.keys().next().value!);pendingListingSubmissions.set(fingerprint,id);}return {analyticsSubmissionId:id,...siteAnalyticsContext()};}catch{return {};}
}
export async function createProjectEnquiry(
  payload: {
    projectId: number;
    projectCode?: string | null;
    slug?: string | null;
    name: string;
    email?: string;
    phone: string;
    message?: string;
    intent: "enquiry" | "site_visit";
    visitDate?: string;
    visitSlot?: string;
  },
  token: string,
) {
  // A 401 clears the visitor session; the form resumes after OTP sign-in.
  const result = await fetchApi<{ id: number; submitted: boolean }>("/leads/project-enquiry", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({...payload,...listingSubmission("project",payload)}),
    cache: "no-store",
  });
  if (result.submitted) trackSiteEvent(payload.intent === 'site_visit' ? 'site_visit_requested' : 'enquiry_submitted', { entityId: payload.projectId, entityKind: 'project' });
  if(result.submitted)pendingListingSubmissions.delete("project"+JSON.stringify(payload));
  return result;
}

export async function createPropertyEnquiry(
  payload: {
    propertyId: number;
    propertyCode?: string | null;
    slug?: string | null;
    name: string;
    email?: string;
    phone: string;
    message?: string;
    intent: "enquiry" | "site_visit";
    visitDate?: string;
    visitSlot?: string;
  },
  token: string,
) {
  // A 401 clears the visitor session; the form resumes after OTP sign-in.
  const result = await fetchApi<{ id: number; submitted: boolean }>("/leads/property-enquiry", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({...payload,...listingSubmission("property",payload)}),
    cache: "no-store",
  });
  if (result.submitted) trackSiteEvent(payload.intent === 'site_visit' ? 'site_visit_requested' : 'enquiry_submitted', { entityId: payload.propertyId, entityKind: 'property' });
  if(result.submitted)pendingListingSubmissions.delete("property"+JSON.stringify(payload));
  return result;
}
