import { redirect } from "next/navigation";
// Listing pages are automatic; their SEO has no admin screen.
export default function Page() {
  redirect("/admin/projects/seo");
}
