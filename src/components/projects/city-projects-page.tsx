import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { fetchProjectListing, projectFilters } from "@/lib/project-listing-data";
import { listingMetadata, listingPageNumber } from "@/lib/seo-pagination";
import { SiteHeader } from "@/components/site/layout/site-header";
import { SiteFooter } from "@/components/site/layout/site-footer";
import { ProjectsListingShell } from "@/components/projects/ProjectsListingShell";
import { ListingShellSkeleton } from "@/components/search/ListingPage";
import { ProjectStageLinks } from "@/components/projects/project-status-page";

export type CityProjectsProps = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** "/new-projects-in-chennai": a crawlable hub for a city other than the default one. */
export const cityProjectsPath = (city: string) => `/new-projects-in-${city.toLowerCase()}`;

export async function cityProjectsMetadata(city: string, { searchParams }: CityProjectsProps): Promise<Metadata> {
  const page = listingPageNumber((await searchParams).page);
  return listingMetadata(
    {
      path: cityProjectsPath(city),
      canonical_type: "self",
      robots_index: true,
      robots_follow: true,
      meta_title: `New Projects in ${city} – Apartments & Villas | Majestan Realty`,
      meta_description: `New apartment, villa and plot projects in ${city} with prices, BHK options, floor plans and RERA details. Compare projects and book a site visit with Majestan Realty.`,
    },
    page,
  );
}

/** The projects listing of one city, server-rendered so crawlers see its projects. */
export async function CityProjectsPage({ city, searchParams }: CityProjectsProps & { city: string }) {
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, Array.isArray(value) ? value[0] : value);
  const filters = projectFilters(params, city);
  const page = listingPageNumber(query.page);
  const initialData = await fetchProjectListing(city, filters, params.get("sort") || "", page);
  if (page > Math.max(1, Math.ceil(initialData.total / initialData.limit))) notFound();
  return (
    <div className="min-h-screen! bg-gray-50!">
      <SiteHeader />
      <Suspense fallback={<ListingShellSkeleton />}>
        <ProjectsListingShell initialData={initialData} initialFilters={filters} seedCity={city} />
        <ProjectStageLinks city={city} />
        <SiteFooter />
      </Suspense>
    </div>
  );
}
