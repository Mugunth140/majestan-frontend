import Link from "next/link";
import { Building2, House, KeyRound, LandPlot, Palmtree, Store, type LucideIcon } from "lucide-react";
import { buildPseoSlug } from "@/lib/seo-urls";

/**
 * The phone home page's category shortcuts, right under the search bar: one
 * swipeable row of plain pills in a single tone (white, hairline border,
 * navy icon), so they read as quick filters for the search above.
 */
export function PhoneShortcuts({ city }: { city: string }) {
  const items: [label: string, href: string, Icon: LucideIcon][] = [
    ["Buy", `/${buildPseoSlug("Sell", "properties", city)}`, House],
    ["Rent", `/${buildPseoSlug("Rent", "properties", city)}`, KeyRound],
    ["Projects", "/projects", Building2],
    ["Plots", `/${buildPseoSlug("Sell", "plots", city)}`, LandPlot],
    ["Villas", `/${buildPseoSlug("Sell", "villas", city)}`, Palmtree],
    ["Commercial", `/${buildPseoSlug("Sell", "commercial-spaces", city)}`, Store],
  ];

  return (
    <nav
      aria-label="Browse"
      className="flex! snap-x! gap-[8px]! overflow-x-auto! scroll-px-[16px]! px-[16px]! pt-[14px]! pb-[2px]! [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:hidden!"
    >
      {items.map(([label, href, Icon]) => (
        <Link
          key={label}
          href={href}
          className="inline-flex! h-[38px]! shrink-0! snap-start! items-center! gap-[7px]! rounded-full! border! border-solid! border-[#e4e7ec]! bg-white! py-0! pr-[14px]! pl-[12px]! text-[14px]! font-medium! leading-none! whitespace-nowrap! text-[#344054]! no-underline! transition-colors! duration-150! active:bg-[#f2f5fb]!"
        >
          <Icon size={16} strokeWidth={2} aria-hidden="true" className="shrink-0! text-[#27427f]!" />
          {label}
        </Link>
      ))}
    </nav>
  );
}
