import { PublicStyles } from "@/components/site/layout/public-styles";
import { Suspense } from 'react';
import { SiteAnalytics } from '@/components/site/analytics/site-analytics';
import { seoFetch,jsonLd } from '@/lib/seo-engine';
/* eslint-disable @next/next/no-css-tags */
import type { Metadata, Viewport } from "next";
import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/pagination";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.majestanrealty.com"),
  title: {
    default: "Majestan Realty | Properties in Coimbatore, Chennai & Bangalore",
    template: "%s | Majestan Realty",
  },
  description:
    "Buy, rent, and sell apartments, villas, plots, commercial spaces, and industrial properties in Coimbatore, Chennai and Bangalore with Majestan Realty.",
  applicationName: "Majestan Realty",
  // Every page inherits these: they name all three cities, so a Chennai or
  // Bangalore page doesn't claim Coimbatore keywords.
  keywords: [
    "Majestan Realty",
    "real estate in Coimbatore",
    "real estate in Chennai",
    "real estate in Bangalore",
  ],
  icons: {
    icon: [
      { url: "/favicon/favicon-16x16.png", sizes: "16x16", type: "image/png" },
      { url: "/favicon/favicon-32x32.png", sizes: "32x32", type: "image/png" },
    ],
    apple: [
      { url: "/favicon/apple-touch-icon.png" },
    ],
    other: [
      { rel: "shortcut icon", url: "/favicon/favicon.ico" },
    ],
  },
  openGraph: {
    type: "website",
    locale: "en_IN",
    url: "https://www.majestanrealty.com",
    siteName: "Majestan Realty",
    title: "Majestan Realty | Properties in Coimbatore, Chennai & Bangalore",
    description:
      "Trusted real estate partner for buying, renting, and selling properties in Coimbatore, Chennai and Bangalore.",
    images: [
      {
        url: "/assets/images/logo/logo.png",
        width: 1200,
        height: 630,
        alt: "Majestan Realty",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Majestan Realty | Properties in Coimbatore, Chennai & Bangalore",
    description:
      "Browse verified property listings and services in Coimbatore, Chennai and Bangalore with Majestan Realty.",
    images: ["/assets/images/logo/logo.png"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

import { QueryProvider } from "@/providers/query-provider";
import { LocationProvider } from "@/contexts/LocationContext";
import { GlobalWhatsAppEnquiry } from "@/components/site/enquiry/whatsapp-enquiry-popup";
import { MobileTabBar } from "@/components/site/layout/mobile-tab-bar";
import { MobileSearchSheet } from "@/components/site/layout/mobile-search-sheet";
import { PopularSearchesProvider } from "@/providers/popular-searches-provider";
import { fetchProjectInventory, fetchPseoInventorySnapshot } from "@/lib/pseo-inventory";
import { aggregateInventory, projectInventoryRows } from "@/lib/popular-searches";


export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // Footer "Popular Searches" counts. Cached snapshot (see pseo-inventory);
  // aggregated here so pages ship counts, not one row per listing.
  const [inventorySnapshot, projectInventory, organization] = await Promise.all([
    fetchPseoInventorySnapshot(),
    fetchProjectInventory(),
    seoFetch("organization"),
  ]);
  // Projects count too: listing pages show them, and some cities have no
  // individual listings at all.
  const inventoryCounts = aggregateInventory([
    ...(inventorySnapshot ?? []),
    ...projectInventoryRows(projectInventory),
  ]);
  const inventoryCities = [...new Set(inventoryCounts.map((c) => c.c))];

  const defaultOrgJsonLd = {
    "@context": "https://schema.org",
    "@type": "RealEstateAgent",
    "@id": "https://www.majestanrealty.com#organization",
    name: "Majestan Realty",
    url: "https://www.majestanrealty.com",
    logo: "https://www.majestanrealty.com/assets/images/logo/logo.png",
    image: "https://www.majestanrealty.com/assets/images/logo/logo.png",
    address: {
      "@type": "PostalAddress",
      streetAddress: "Coimbatore",
      addressLocality: "Coimbatore",
      addressRegion: "Tamil Nadu",
      addressCountry: "IN",
    },
    areaServed: ["Coimbatore", "Chennai", "Bangalore"].map((name) => ({ "@type": "City", name })),
    // The profiles linked in the site footer (no LinkedIn page is linked there).
    sameAs: [
      "https://www.facebook.com/share/1Bz4FQeYEu/",
      "https://www.instagram.com/majestanrealty",
      "https://www.youtube.com/@MajestanRealty",
    ],
  };

  const orgJsonLd = organization || defaultOrgJsonLd;

  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": "https://www.majestanrealty.com#website",
    url: "https://www.majestanrealty.com",
    name: "Majestan Realty",
    publisher: { "@id": "https://www.majestanrealty.com#organization" },

  };

  return (
    <html lang="en-IN" suppressHydrationWarning data-scroll-behavior="smooth">
      <head>
        <PublicStyles />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lexend:wght@300..700&family=Manrope:wght@400..700&family=Mulish:wght@400..700&family=Poppins:wght@300;400;500;600;700&display=swap" />
        <link rel="preconnect" href="https://cdn.jsdelivr.net" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://prismarkcrm.in" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://cdn.majestanrealty.com" crossOrigin="anonymous" />
        {/* Font Awesome (cdnjs) removed 2026-11-23: no live page uses fa-* icons,
            and it was a third-party render-blocking stylesheet on every page. */}
        <link rel="shortcut icon" href="/favicon/favicon.ico" />
        <link rel="icon" type="image/png" sizes="32x32" href="/favicon/favicon-32x32.png" />
        <link rel="icon" type="image/png" sizes="16x16" href="/favicon/favicon-16x16.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/favicon/apple-touch-icon.png" />
      </head>
      <body className="theme-color-3 majestan-app-root" suppressHydrationWarning>
        <Suspense fallback={null}>
          <SiteAnalytics />
        </Suspense>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(orgJsonLd) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd) }}
        />
        <QueryProvider>
          <LocationProvider pageCities={inventoryCities}>
            <PopularSearchesProvider counts={inventoryCounts}>
              {children}
              <GlobalWhatsAppEnquiry />
              <MobileTabBar />
              <MobileSearchSheet />
            </PopularSearchesProvider>
          </LocationProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
