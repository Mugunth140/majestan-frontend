"use client";

import Link from "next/link";
import {
  LayoutDashboard,
  Sparkles,
  Grid3X3,
  MapPinned,
  Images,
} from "lucide-react";
import { getFloorPlanLabel } from "@/lib/property-sections";

export const PROJECT_SECTIONS = [
  { id: "overview", label: "Overview", icon: <LayoutDashboard className="w-4! h-4!" /> },
  { id: "amenities", label: "Amenities", icon: <Sparkles className="w-4! h-4!" /> },
  { id: "floor-plans", label: "Floor Plan", icon: <Grid3X3 className="w-4! h-4!" /> },
  { id: "locality", label: "Locality", icon: <MapPinned className="w-4! h-4!" /> },
  { id: "photos", label: "Photos", icon: <Images className="w-4! h-4!" /> },
];

/**
 * Multi-page project navigation — mirrors PropertyNavigation pages mode.
 * Every tab is a real sub-page URL (/{slug}, /{slug}/amenities,
 * /{slug}/floor-plans, /{slug}/locality, /{slug}/photos) for all three
 * project types; `activeSection` (""/overview for the overview page)
 * drives the highlight.
 */
export function ProjectNavigation({
  slug,
  activeSection = "",
  projectType,
  sections,
}: {
  slug: string;
  activeSection?: string;
  projectType?: string;
  /** Sub-page ids to show (overview always stays); empty tabs redirect to the overview. */
  sections?: string[];
}) {
  const planLabel = projectType ? getFloorPlanLabel(projectType) : "Floor Plan";

  return (
    <div className="m-0! p-0! bg-white! backdrop-blur-md! sticky! top-[var(--site-header-h)]! z-40! border-b! border-gray-200/80! shadow-xs! transition-[background-color,box-shadow]! duration-300! font-manrope">
      <div className="max-w-7xl! mx-auto! px-4! sm:px-6! lg:px-8!">
        <nav className="flex! items-center! gap-6! md:gap-8! overflow-x-auto! hide-scrollbar!" aria-label="Project sections">
          {PROJECT_SECTIONS.filter((s) => s.id === "overview" || !sections || sections.includes(s.id)).map((s) => {
            const isActive = activeSection === s.id || (s.id === "overview" && activeSection === "");
            const label = s.id === "floor-plans" ? planLabel : s.label;
            const href = s.id === "overview" ? `/${slug}` : `/${slug}/${s.id}`;
            return (
              <Link
                key={s.id}
                href={href}
                className={`section-navigation-link group! relative! flex! items-center! gap-2! whitespace-nowrap! py-3.5! text-[14px]! font-medium! transition-colors! duration-300! shrink-0! no-underline! ${
                  isActive
                    ? "text-[#1645bf]!"
                    : "text-gray-500! hover:text-gray-900!"
                }`}
                aria-current={isActive ? "page" : undefined}
              >
                <span className={`transition-colors! duration-300! ${isActive ? "text-[#1645bf]!" : "text-gray-400! group-hover:text-gray-500!"}`}>
                  {s.icon}
                </span>
                {label}
                {isActive && (
                  <div className="absolute! bottom-0! left-0! right-0! h-0.5! bg-[#1645bf]! rounded-t-full!" />
                )}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
