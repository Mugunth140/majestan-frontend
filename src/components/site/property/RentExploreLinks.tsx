import Link from "next/link";
import type { SeoProperty } from "@/lib/api/property-by-slug";
import { rentExploreLinks } from "@/lib/rent-seo";
import { Panel } from "@/components/site/project/overview/overview-ui";

/** Links from a rent listing to the rent listing pages around it. */
export function RentExploreLinks({ property }: { property: SeoProperty }) {
  const links = rentExploreLinks(property);
  if (!links.length) return null;
  return (
    <Panel id="explore-rentals" title="Explore more rentals">
      <ul className="m-0! mt-6! pt-6! border-t! border-[#e2e9f4]! p-0! list-none! grid! grid-cols-1! sm:grid-cols-2! gap-3!">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="text-[15px]! font-medium! text-[#1645bf]! no-underline! hover:underline!"
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
