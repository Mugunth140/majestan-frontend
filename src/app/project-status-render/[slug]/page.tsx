import { ProjectStatusPage, projectStatusMetadata } from "@/components/projects/project-status-page";

// The proxy rewrites /new-launch-projects-in-…, /under-construction-projects-in-…
// and /ready-to-move-projects-in-… here.
export const dynamic = "force-dynamic";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params, searchParams }: Props) {
  return projectStatusMetadata({ path: `/${(await params).slug}`, searchParams });
}

export default async function ProjectStatusRoute({ params, searchParams }: Props) {
  return <ProjectStatusPage path={`/${(await params).slug}`} searchParams={searchParams} />;
}
