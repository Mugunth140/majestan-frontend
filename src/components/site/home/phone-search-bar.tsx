"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Sublocation, UnitType } from "@/lib/api";
import { useMobileShell } from "@/store/mobileShellStore";

const ROTATE_MS = 3000;
const FALLBACK = "area, project or property ID";

/** Example searches for the current city: "3 BHK in Saravanampatti", … */
export function searchExamples(city: string, sublocations: Sublocation[], unitTypes: UnitType[]): string[] {
  const places = sublocations.filter((s) => s.city?.toLowerCase() === city.toLowerCase()).slice(0, 4);
  if (places.length === 0) return [FALLBACK];
  return places.map((place, i) => {
    const unit = unitTypes.length > 0 ? unitTypes[i % unitTypes.length].unittype : "Homes";
    return `${unit} in ${place.sublocation}`;
  });
}

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && typeof window.matchMedia === "function"
    && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * The phone home page's search field: a button that looks like an input and
 * opens the full-screen search sheet.
 */
export function PhoneSearchBar({
  city,
  sublocations,
  unitTypes,
  overlap,
}: {
  city: string;
  sublocations: Sublocation[];
  unitTypes: UnitType[];
  /** Pull the bar up over the bottom edge of the short banner. */
  overlap: boolean;
}) {
  const openSearch = useMobileShell((s) => s.openSearch);
  const examples = useMemo(() => searchExamples(city, sublocations, unitTypes), [city, sublocations, unitTypes]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (examples.length < 2 || prefersReducedMotion()) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % examples.length), ROTATE_MS);
    return () => clearInterval(id);
  }, [examples]);

  const example = examples[index % examples.length];

  return (
    <div className={`relative! z-10! px-[16px]! ${overlap ? "-mt-[24px]!" : "mt-[4px]!"}`}>
      <button
        type="button"
        onClick={openSearch}
        aria-label="Search properties"
        className="flex! h-[56px]! w-full! cursor-pointer! items-center! gap-[10px]! rounded-[16px]! border-[1.5px]! border-solid! border-[#27427f]/30! bg-white! py-0! pr-[7px]! pl-[16px]! text-left! shadow-[0_2px_4px_rgba(22,30,45,0.06),0_16px_32px_-8px_rgba(39,66,127,0.32)]!"
      >
        <span className="min-w-0! flex-1! truncate! text-[15px]! font-medium! text-[#475467]!">
          Search &ldquo;<span key={example} className="motion-safe:animate-fade-in">{example}</span>&rdquo;
        </span>
        {/* The same yellow search button as the desktop search card. */}
        <span
          data-search-go
          aria-hidden="true"
          className="flex! size-[42px]! shrink-0! items-center! justify-center! rounded-full! bg-[#ffc72c]! text-[#101828]! shadow-[0_4px_10px_-4px_rgba(181,71,8,0.45)]!"
        >
          <Search size={19} strokeWidth={2.4} />
        </span>
      </button>
    </div>
  );
}
