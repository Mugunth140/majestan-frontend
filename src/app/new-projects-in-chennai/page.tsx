import { CityProjectsPage, cityProjectsMetadata, type CityProjectsProps } from "@/components/projects/city-projects-page";

export const dynamic = "force-dynamic";

export function generateMetadata(props: CityProjectsProps) {
  return cityProjectsMetadata("Chennai", props);
}

export default function NewProjectsInChennaiPage(props: CityProjectsProps) {
  return <CityProjectsPage city="Chennai" {...props} />;
}
