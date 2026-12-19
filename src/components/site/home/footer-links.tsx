"use client";

import Link from "next/link";
import { useSelectedCity } from "@/contexts/LocationContext";
import { footerCityLinks } from "@/lib/popular-searches";
import { useInventoryCounts } from "@/providers/popular-searches-provider";

const company: [string, string][] = [
  ["Home", "/"],
  ["About Us", "/about-us"],
  ["Blogs", "/blogs"],
  ["Contact Us", "/contact-us"],
  ["Privacy Policy", "/privacy-policy"],
  ["Terms and Conditions", "/terms-and-conditions"],
  ["Data Deletion", "/data-deletion"],
];

const services: [string, string][] = [
  ["Property Management", "/services/property-management"],
  ["Liaisoning", "/services/liaisoning"],
  ["Brokerage", "/services/professional-brokerage-services"],
  ["Financial Assistance", "/services/financial-assistance"],
  ["NRI Services", "/services/nri-property-investment"],
];

/**
 * Every city's main pages, the same on every page and in the server HTML, so
 * crawlers reach Chennai and Bangalore from any page (Buy and Rent follow the
 * visitor's city, which the server renders as Coimbatore).
 */
const cities: [string, string][] = [
  ["New Projects in Coimbatore", "/projects"],
  ["New Projects in Chennai", "/new-projects-in-chennai"],
  ["New Projects in Bangalore", "/new-projects-in-bangalore"],
  ["Apartments in Chennai", "/apartments-for-sale-in-chennai"],
  ["Villas in Chennai", "/villas-for-sale-in-chennai"],
  ["Apartments in Bangalore", "/apartments-for-sale-in-bangalore"],
  ["Villas in Bangalore", "/villas-for-sale-in-bangalore"],
];

/** The city the page is about (or the visitor picked), for the footer blurb. */
export function FooterCity() {
  return <>{useSelectedCity() || "Coimbatore"}</>;
}

/**
 * Footer link columns. Buy and Rent link the current city's listing pages: a
 * Chennai page used to link only Coimbatore's.
 */
export function FooterColumns() {
  const city = useSelectedCity() || "Coimbatore";
  const { buy, rent } = footerCityLinks(useInventoryCounts(), city);
  const columns = [
    { title: "Company", links: company },
    { title: "Buy", links: buy },
    { title: "Rent", links: rent },
    { title: "Cities", links: cities },
    { title: "Services", links: services },
  ].filter((column) => column.links.length > 0);
  return (
    <>
      {columns.map((column) => (
        <div key={column.title}>
          <h3 className="text-[13px]! font-medium! text-white! mb-[14px]!">
            {column.title}
          </h3>
          <ul>
            {column.links.map(([text, href]) => (
              <li key={href}>
                {/*
                  The rule wipes in from the left on hover rather than
                  appearing via `hover:underline`, which is a discrete
                  jump. Same intent, but it reads as deliberate rather
                  than as the browser default.
                */}
                <Link
                  href={href}
                  className="group relative! inline-block! py-[5px]! text-[13px]! text-white/70! no-underline! transition-colors! duration-150! hover:text-white!"
                >
                  {text}
                  {/*
                    `transition-scale`, not `transition-transform`:
                    Tailwind v4 emits scale utilities against the CSS
                    `scale` property (`scale: var(--tw-scale-x) ...`),
                    which is a different property from `transform`.
                    Animating `transform` here left the rule snapping
                    between 0 and 100% with no motion.
                  */}
                  <span
                    aria-hidden="true"
                    className="absolute! left-0! bottom-[3px]! h-px! w-full! origin-left! scale-x-0! bg-white! transition-scale! duration-200! ease-out! group-hover:scale-x-100!"
                  />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}

    </>
  );
}
