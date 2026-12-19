import { CityProjectsPage, cityProjectsMetadata, type CityProjectsProps } from "@/components/projects/city-projects-page";

export const dynamic = "force-dynamic";

export function generateMetadata(props: CityProjectsProps) {
  return cityProjectsMetadata("Bangalore", props);
}

export default function NewProjectsInBangalorePage(props: CityProjectsProps) {
  return <CityProjectsPage city="Bangalore" {...props} />;
}
