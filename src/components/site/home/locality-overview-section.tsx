import Link from "next/link";
import { MapPin, ArrowRight } from "lucide-react";
import type { Sublocation } from "@/lib/api";
import { buildPseoSlug } from "@/lib/seo-urls";

/** "Medavakkam, Chennai" / "Electronic City," → the bare area name. */
const areaName = (loc: Sublocation) =>
  loc.sublocation
    .trim()
    .replace(/[,\s]+$/, "")
    .replace(new RegExp(`\\s*,\\s*${loc.city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "")
    .trim() || loc.sublocation;

type Props = {
  items: Sublocation[];
};

/**
 * "Overview of {locality}" editorial band. Rendered only when at least one
 * managed sublocation has a description (written in Admin → Sublocations).
 */
export function LocalityOverviewSection({ items }: Props) {
  const withCopy = items.filter((s) => s.description && s.description.trim().length > 0);
  if (withCopy.length === 0) return null;

  const cards = withCopy.slice(0, 3);

  return (
    <section className="py-24! max-md:py-[32px]! bg-white! relative! overflow-hidden!">
      <div className="w-full! max-w-[1400px]! mx-auto! px-4! sm:px-6! md:px-8!">
        {/* Phones: left-aligned like the other home sections, cards in a swipeable row. */}
        <div className="text-center! mb-16! max-md:text-left! max-md:mb-[16px]!">
          <h2 className="font-['Lexend',sans-serif]! text-[#0a0a0a]! leading-[1.1]! tracking-[-0.02em]! font-light! text-[clamp(30px,4vw,50px)]! mb-4! max-md:text-[24px]! max-md:mb-[6px]!">
            Locality Overviews
          </h2>
          <p className="text-lg! font-light! text-gray-500! max-w-2xl! mx-auto! max-md:mx-0! max-md:text-[14px]!">
            Get to know the neighbourhoods — written by our local experts.
          </p>
        </div>

        <ul
          aria-label="Localities"
          className="m-0! p-0! list-none! grid! grid-cols-1! md:grid-cols-3! gap-6! md:gap-8! max-md:flex! max-md:gap-[12px]! max-md:overflow-x-auto! max-md:snap-x! max-md:snap-mandatory! max-md:-mx-4! max-md:px-4! max-md:scroll-px-4! max-md:pb-[4px]! [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {cards.map((loc) => (
            <li
              key={loc.id}
              className="group! flex! flex-col! p-8! max-md:p-[16px]! max-md:w-[78%]! max-md:shrink-0! max-md:snap-start! max-md:rounded-[18px]! rounded-[2rem]! bg-[#f8fafc]! border! border-slate-200/60! transition-all! duration-500! hover:bg-white! hover:shadow-[0_20px_40px_-15px_rgba(39,66,127,0.2)]! hover:-translate-y-2! hover:border-[#27427f]/20!"
            >
              <div className="w-14! h-14! rounded-2xl! bg-white! border! border-slate-200! flex! items-center! justify-center! mb-6! max-md:size-[40px]! max-md:mb-[12px]! max-md:rounded-xl! transition-colors! duration-500! group-hover:bg-[#27427f]! group-hover:border-[#27427f]! shrink-0!">
                <MapPin className="w-6! h-6! max-md:size-[20px]! text-[#27427f]! transition-colors! duration-500! group-hover:text-white!" strokeWidth={1.5} />
              </div>
              <h3 className="text-xl! max-md:text-[17px]! font-semibold! text-slate-900! font-['Lexend',sans-serif]! tracking-tight! leading-tight!">
                Overview of {loc.sublocation}
              </h3>
              <p className="text-[13px]! font-medium! text-[#27427f]/70! mt-1!">
                {loc.city}{loc.state ? `, ${loc.state}` : ""}
              </p>
              <p className="text-slate-500! text-[15px]! leading-relaxed! mt-4! font-light! grow! line-clamp-4! max-md:text-[14px]! max-md:mt-[8px]! max-md:line-clamp-3!">
                {loc.description}
              </p>
              <div className="w-full! h-px! bg-slate-200! my-6! max-md:my-[12px]! transition-colors! duration-500! group-hover:bg-slate-100!"></div>
              <Link
                href={`/${buildPseoSlug("Sell", "properties", loc.city, areaName(loc))}`}
                className="flex! items-center! gap-2! text-sm! font-normal! text-slate-900! hover:text-[#27427f]! transition-colors! duration-300! uppercase! tracking-wide! no-underline! max-md:normal-case! max-md:tracking-normal! max-md:font-medium! max-md:text-[#27427f]!"
              >
                <span>Properties in {loc.sublocation}</span>
                <ArrowRight className="w-4! h-4!" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
