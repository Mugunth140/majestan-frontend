import SlugPage, { generateMetadata as slugMetadata } from "../../[slug]/page";
import { listingRenderMode } from "@/lib/listing-render-mode";

// Listing pages without a query string (the URLs in the sitemap and in
// Google), cached like detail pages. The proxy sends only those here; filtered,
// sorted and paged URLs keep the per-request route.
export const revalidate = 300;
export const dynamicParams = true;
export async function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ segments: string[] }> };
const noQuery = Promise.resolve({});

export async function generateMetadata({ params }: Props) {
  const { segments } = await params;
  return slugMetadata({ params: Promise.resolve({ slug: segments.join("/") }), searchParams: noQuery });
}

export default async function CachedListingPage({ params }: Props) {
  const { segments } = await params;
  listingRenderMode().cached = true;
  return SlugPage({ params: Promise.resolve({ slug: segments.join("/") }), searchParams: noQuery });
}
