import { SiteFooter } from "@/components/site/layout/site-footer";
import { SiteHeader } from "@/components/site/layout/site-header";
import { IndexView } from "@/components/site/views/IndexView";
import { getResaleLinks } from "@/lib/api/resale-links";
import { type LegacyViewName, VIEW_COMPONENTS } from "@/lib/site/page-registry";

type SitePageProps = {
  viewName: LegacyViewName;
};

export async function SitePage({ viewName }: SitePageProps): Promise<React.JSX.Element> {
  const ViewComponent = VIEW_COMPONENTS[viewName];
  // The homepage Resale tile shows the live resale count (server-fetched, 300 s ISR).
  const resaleTotal = viewName === "index.php" ? (await getResaleLinks("", "coimbatore"))?.total : undefined;

  return (
    <>
      <SiteHeader />
      {viewName === "index.php" ? <IndexView resaleTotal={resaleTotal} /> : <ViewComponent />}
      <SiteFooter />
    </>
  );
}
