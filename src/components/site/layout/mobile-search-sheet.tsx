"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { HomeSearch } from "@/components/site/home/home-search";
import { useLockBodyScroll } from "@/components/site/shared/use-lock-body-scroll";
import { getSearchFilters, type SearchFilters } from "@/lib/search-filters";
import { useMobileShell } from "@/store/mobileShellStore";

const FOCUSABLE = 'button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])';

/** Full-screen search on phones, opened from the tab bar or the home search bar. */
export function MobileSearchSheet() {
  const searchOpen = useMobileShell((s) => s.searchOpen);
  const closeSearch = useMobileShell((s) => s.closeSearch);
  const pageFilters = useMobileShell((s) => s.searchFilters);
  const [fetched, setFetched] = useState<SearchFilters | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  useLockBodyScroll(searchOpen);

  const filters = pageFilters ?? fetched;

  useEffect(() => {
    if (!searchOpen || filters) return;
    let live = true;
    void getSearchFilters().then((f) => {
      if (live) setFetched(f);
    });
    return () => {
      live = false;
    };
  }, [searchOpen, filters]);

  useEffect(() => {
    if (!searchOpen) return;
    const opener = document.activeElement as HTMLElement | null;
    rootRef.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeSearch();
      if (e.key !== "Tab" || !rootRef.current) return;
      // aria-modal: keep Tab inside the sheet.
      const items = rootRef.current.querySelectorAll<HTMLElement>(FOCUSABLE);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || !rootRef.current.contains(active))) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (active === last || !rootRef.current.contains(active))) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      // Back to whatever opened the sheet (the Search tab or the home search bar).
      if (opener?.isConnected) opener.focus();
    };
  }, [searchOpen, closeSearch]);

  if (!searchOpen) return null;

  return (
    <div
      ref={rootRef}
      role="dialog"
      aria-modal="true"
      aria-label="Search properties"
      className="font-manrope-page fixed! inset-0! z-[10004]! flex! flex-col! overflow-y-auto! bg-[#f7f8fb]! md:hidden!"
    >
      <div className="sticky! top-0! z-10! flex! h-14! shrink-0! items-center! gap-2! border-0! border-b! border-solid! border-[#eaecf0]! bg-white! px-2!">
        <button
          type="button"
          onClick={closeSearch}
          aria-label="Close search"
          className="inline-flex! size-10! items-center! justify-center! rounded-full! border-0! bg-transparent! p-0! text-[#101828]! cursor-pointer!"
        >
          <ArrowLeft size={22} aria-hidden="true" />
        </button>
        <span className="font-['Lexend',sans-serif]! text-[17px]! font-medium! text-[#101828]!">Search properties</span>
      </div>
      <HomeSearch
        variant="phone"
        sublocations={filters?.sublocations ?? []}
        unitTypes={filters?.unitTypes ?? []}
        onNavigate={closeSearch}
      />
    </div>
  );
}
