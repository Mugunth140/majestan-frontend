import type { NextConfig } from "next";

// ---------------------------------------------------------------------------
// NOTE ON REDIRECT STRATEGY (2026-09)
//
// All PSEO URL migration is handled by the old route handlers:
//   /for-sale/[propertyType]/[...location]/page.tsx
//   /for-rent/[propertyType]/[...location]/page.tsx
//
// Those routes call parseListingUrl + buildPseoSlug and issue a 308→301
// to the new canonical slug format.
//
// The redirects below handle OLDER legacy URL patterns that predate the
// /for-sale/... route structure. They redirect directly to the new canonical
// PSEO slug so there is only one redirect hop, never a chain.
//
// Pattern note: Next.js config :param matches a single path segment (no
// slashes), so `:location` here can only be a city name (e.g. "coimbatore").
// Sublocation + city combinations from these old URLs are not possible to
// capture without routing through the old route handler, which is fine for
// the rare cases they occur.
// ---------------------------------------------------------------------------

const nextConfig: NextConfig = {
  // Next reloads clients whose assets belong to an earlier deployment.
  deploymentId: process.env.NEXT_DEPLOYMENT_ID || undefined,
  // Isolated build/test output keeps local verification separate from dev.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Disable Strict Mode to prevent React DevTools crashes during HMR
  reactStrictMode: false,
  // Produce .next/standalone with a minimal server.js — the Docker runner
  // executes this with Node instead of `next start` under Bun (memory retention).
  output: "standalone",
  async redirects() {
    return [
      // ── 0. Retired legacy post-property page → owner self-post wizard ────
      {
        source: "/rent-or-sell-your-property",
        destination: "/post-property",
        permanent: true,
      },
      // ── 0b. Service page aliases → the one canonical URL per service ─────
      {
        source: "/services/professional-brokerage-service",
        destination: "/services/professional-brokerage-services",
        permanent: true,
      },
      {
        source: "/services/nri",
        destination: "/services/nri-property-investment",
        permanent: true,
      },
      // ── 0c. Leftover old-site pages → the page that replaced them ───────
      { source: "/contact", destination: "/contact-us", permanent: true },
      { source: "/about", destination: "/about-us", permanent: true },
      { source: "/privacy_policy", destination: "/privacy-policy", permanent: true },
      { source: "/rent", destination: "/properties-for-rent-in-coimbatore", permanent: true },
      // ── 1. Stale SEO redirect entries ────────────────────────────────────
      // These pointed at old intermediary pages; send directly to new PSEO URLs.
      {
        source: "/seo_redirect/apartment",
        destination: "/apartments-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/seo_redirect/villa",
        destination: "/villas-for-sale-in-coimbatore",
        permanent: true,
      },

      // ── 2–4. Old category URLs (/buy-apartments-…, /apartment-sell-…,
      // /flats-sale-…) are redirected in src/proxy.ts by legacyCategoryDestination(),
      // which also adds the city to bare-locality URLs.

      // ── 5. Fallback MVC Property Directory ────────────────────────────────
      {
        source: "/property/apartment",
        destination: "/apartments-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/property/villa",
        destination: "/villas-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/property/plots",
        destination: "/plots-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/property/industrial",
        destination: "/industrial-spaces-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/property/farmland",
        destination: "/farmlands-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/property/independent-house",
        destination: "/independent-houses-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/property/commercial",
        destination: "/commercial-spaces-for-sale-in-coimbatore",
        permanent: true,
      },
      {
        source: "/property/coworking",
        destination: "/coworking-for-rent-in-coimbatore",
        permanent: true,
      },
    ];
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "cdn.majestanrealty.com", pathname: "/**" },
      { protocol: "https", hostname: "prismarkcrm.in", pathname: "/**" },
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
    ],
    // Uploaded photos never change under the same URL (names carry a timestamp),
    // so keep resized copies for 31 days here, at Cloudflare and in browsers. With
    // one day, most listing visits waited 0.2-1.4 s for their main photo to be
    // resized again.
    minimumCacheTTL: 2678400,
    // Only the widths, quality and format the site uses: any other /_next/image
    // request is refused without resizing. A scraper asking every width up to
    // 3840 px as AVIF for each photo stalled the server (2026-12-18). The
    // largest displayed image is 1400 px wide, so 1920 covers it; WebP encodes
    // far faster than AVIF.
    deviceSizes: [640, 828, 1080, 1200, 1920],
    imageSizes: [64, 128, 256, 384],
    qualities: [75],
    formats: ["image/webp"],
  },
  async headers() {
    return [
      {
        // Type placeholders are content-hashed by design (fixed filenames,
        // replaced — never modified in place), so cache them immutably.
        source: "/assets/placeholder/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
