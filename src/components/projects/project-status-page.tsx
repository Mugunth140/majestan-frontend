import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense } from "react";
import { getSeo, jsonLd, type SeoSnapshot } from "@/lib/seo-engine";
import { fetchProjectListing, projectFilters } from "@/lib/project-listing-data";
import { listingMetadata, listingPageNumber } from "@/lib/seo-pagination";
import { SeoHeadingProvider } from "@/components/seo/core-heading";
import { ListingSeoSection } from "@/components/seo/listing-seo-section";
import { SiteHeader } from "@/components/site/layout/site-header";
import { SiteFooter } from "@/components/site/layout/site-footer";
import { ProjectsListingShell } from "@/components/projects/ProjectsListingShell";
import { ListingShellSkeleton } from "@/components/search/ListingPage";

/** "/new-launch-projects-in-chennai", "/ready-to-move-projects-in-kalapatti-coimbatore". */
export const PROJECT_STATUS_PATH = /^\/(new-launch|under-construction|ready-to-move)-projects-in-[a-z0-9-]+$/;

export type ProjectStatusProps = {
  path: string;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type StatusInfo = { status: string; city: string; locality: string; total: number };

async function statusSeo(path: string): Promise<(SeoSnapshot & { project_status: StatusInfo }) | null> {
  if (!PROJECT_STATUS_PATH.test(path)) return null;
  const seo = await getSeo(path);
  return seo?.scope === "project_status" && seo.project_status ? (seo as SeoSnapshot & { project_status: StatusInfo }) : null;
}

export async function projectStatusMetadata({ path, searchParams }: ProjectStatusProps): Promise<Metadata> {
  const seo = await statusSeo(path);
  if (!seo) notFound();
  return listingMetadata(seo, listingPageNumber((await searchParams).page));
}

/**
 * Projects of one possession status in a city or locality, server-rendered,
 * with the engine's intro, FAQs and related stage/locality links (page 1 only).
 */
export async function ProjectStatusPage({ path, searchParams }: ProjectStatusProps) {
  const seo = await statusSeo(path);
  if (!seo) notFound();
  const { status, city, locality } = seo.project_status;
  const query = await searchParams;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, Array.isArray(value) ? value[0] : value);
  const page = listingPageNumber(query.page);
  const hasQueryFilters = [...params.keys()].some((key) => key !== "page");
  const filters = { ...projectFilters(params, city), possession: params.get("possession") ?? status };
  if (locality && !params.get("location")) filters.city = locality;
  const initialData = await fetchProjectListing(city, filters, params.get("sort") || "", page);
  if (page > Math.max(1, Math.ceil(initialData.total / initialData.limit))) notFound();
  const showSeo = !hasQueryFilters && page === 1;
  const faqs: { question: string; answer: string }[] = Array.isArray(seo.faqs) ? seo.faqs : [];
  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ItemList",
        name: seo.h1,
        numberOfItems: initialData.total,
        itemListElement: initialData.items.map((item, i) => ({
          "@type": "ListItem",
          position: (page - 1) * initialData.limit + i + 1,
          url: `https://www.majestanrealty.com/${item.canonicalSlug || item.slug}`,
          name: item.name,
        })),
      },
      ...(showSeo && faqs.length
        ? [{
            "@type": "FAQPage",
            mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })),
          }]
        : []),
    ],
  };
  return (
    <div className="min-h-screen! bg-gray-50!">
      <SiteHeader />
      <SeoHeadingProvider heading={seo.h1}>
        <Suspense fallback={<ListingShellSkeleton />}>
          <ProjectsListingShell initialData={initialData} initialFilters={filters} seedCity={city} />
          {showSeo && <ListingSeoSection seo={seo} related={Array.isArray(seo.related) ? seo.related : []} />}
          <SiteFooter />
        </Suspense>
      </SeoHeadingProvider>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(structured) }} />
    </div>
  );
}

const STAGES = [
  ["new-launch", "New Launch"],
  ["under-construction", "Under Construction"],
  ["ready-to-move", "Ready to Move"],
] as const;

/** Links from a city's projects hub to its stage pages that exist. */
export async function ProjectStageLinks({ city }: { city: string }) {
  const citySlug = city.toLowerCase();
  const found = await Promise.all(
    STAGES.map(async ([slug, label]) => {
      const href = `/${slug}-projects-in-${citySlug}`;
      return (await statusSeo(href).catch(() => null)) ? { href, label: `${label} Projects in ${city}` } : null;
    }),
  );
  const links = found.filter((l): l is { href: string; label: string } => Boolean(l));
  if (!links.length) return null;
  return (
    <nav aria-label="Projects by stage" className="max-w-7xl! mx-auto! px-6! pt-2! pb-6! font-manrope-page">
      <h2 className="text-lg! font-semibold! mb-3!">Projects by stage</h2>
      <ul className="flex! flex-wrap! gap-x-6! gap-y-2!">
        {links.map((link) => (
          <li key={link.href}>
            <a href={link.href} className="text-emerald-700! hover:underline!">{link.label}</a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
