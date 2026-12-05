"use client";
import { trackSiteEvent } from '@/lib/site-analytics';

import { useRouter } from "next/navigation";
import Link from "next/link";
import { FormEvent, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { Sublocation, UnitType } from "@/lib/api";
import { Building2, MapPin, ChevronDown, Search, Home, History, X, ArrowUpRight } from "lucide-react";
import {
  buildPseoSlug,
  type PropertyTypeSlug,
} from "@/lib/seo-urls";
import { propertyIdCandidates } from "@/lib/property-id";
import { readRecentSearches, recentSearchLabel, saveRecentSearch } from "@/lib/recent-searches";

import styles from "./home-search.module.css";
import { POST_PROPERTY_BUTTON, PostPropertyHover } from "@/components/site/shared/brand-cta";

// Map home-search form property type values (API/form slugs) to PSEO URL slugs
// Form value → DB property type, for the search API's propertyType filter.
const API_PROPERTY_TYPE: Record<string, string> = {
  apartment: "apartment",
  villa: "villa",
  independenthouse: "individual_portion",
  plot: "plot",
  commercialspace: "commercial",
  industrialspace: "industrial",
  farmlands: "farmland",
  coworking: "coworking",
};

/**
 * Where a property search hit leads: the property's own page. The index's
 * canonicalUrl for a property is its locality listing (/for-sale/<type>/
 * <city>/<locality>), so searching a property by name landed on a list.
 */
function propertyHitHref(hit: { slug?: unknown; canonicalUrl?: unknown } | undefined): string | null {
  if (!hit) return null;
  if (typeof hit.slug === "string" && /^[a-z0-9][a-z0-9-]*$/i.test(hit.slug)) return `/${hit.slug}`;
  return typeof hit.canonicalUrl === "string" && hit.canonicalUrl.startsWith("/") ? hit.canonicalUrl : null;
}

const HOME_SEARCH_PROPERTY_TYPE_MAP: Record<string, PropertyTypeSlug> = {
  apartment:        "apartments",
  villa:            "villas",
  independenthouse: "independent-houses",
  plot:             "plots",
  commercialspace:  "commercial-spaces",
  industrialspace:  "industrial-spaces",
  farmlands:        "farmlands",
  coworking:        "coworking",
};
import { useLocationContext } from "@/contexts/LocationContext";

const propertyTypeOptions = [
  ["apartment", "Apartment"],
  ["villa", "Villa"],
  ["independenthouse", "Independent House"],
  ["plot", "Plot"],
  ["commercialspace", "Commercial Space"],
  ["industrialspace", "Industrial"],
  ["farmlands", "Farmlands"],
  ["coworking", "Co-Working"],
] as const;

// Types that have bedrooms; the bedroom filter only shows for these.
const BEDROOM_TYPES = new Set(["apartment", "villa", "independenthouse"]);
const BEDROOM_OPTIONS = ["1", "2", "3", "4", "5+"] as const;
// Construction status: the listing and /projects possession filter values.
const POSSESSION_OPTIONS = [
  ["ready_to_move", "Ready to move"],
  ["under_construction", "Under construction"],
] as const;

// Project-mode type options — API values the /projects page understands.
const projectTypeOptions = [
  ["apartment", "Apartment"],
  ["villa", "Villa"],
  ["plot", "Plot"],
] as const;


// Portaled menus stay above the hero and follow their trigger when scrolling.
  function useAnchoredMenu(open: boolean, triggerRef: React.RefObject<HTMLElement | null>) {
    const [rect, setRect] = useState<{ top: number; left: number; width: number } | null>(null);

    useEffect(() => {
      if (!open) return;

      const update = () => {
        const el = triggerRef.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        // Fixed panel width hugging the trigger (floored so narrow triggers
        // still fit content, capped so long names can't blow it wide).
        // Clamp to the viewport so a trigger near the right edge does not push
        // the panel off-screen.
        const width = Math.min(Math.max(r.width, 224), 320);
        const left = Math.min(r.left, document.documentElement.clientWidth - width - 12);
        setRect({ top: r.bottom + 8, left: Math.max(12, left), width });
      };

      const frame = window.requestAnimationFrame(update);
      window.addEventListener("scroll", update, true);
      window.addEventListener("resize", update);
      return () => {
        window.cancelAnimationFrame(frame);
        window.removeEventListener("scroll", update, true);
        window.removeEventListener("resize", update);
      };
    }, [open, triggerRef]);

    return open ? rect : null;
  }

const noSubscribe = () => () => {};

export function HomeSearch({
  sublocations,
  onNavigate,
  variant = "card",
}: {
  sublocations: Sublocation[];
  unitTypes: UnitType[];
  /** Called when a search leaves for its results (the phone sheet closes). */
  onNavigate?: () => void;
  /** "phone": the full-screen layout of the phone search sheet. */
  variant?: "card" | "phone";
}) {
  const router = useRouter();
  const { location: selectedCity } = useLocationContext();
  const [listingType, setListingType] = useState<"Sell" | "Rent">("Sell");
  const [isProjectMode, setIsProjectMode] = useState(false);
  const [propertyType, setPropertyType] = useState("");
  const [locality, setLocality] = useState("");
  const [localityQuery, setLocalityQuery] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [error, setError] = useState("");
  const [isLocalityMenuOpen, setIsLocalityMenuOpen] = useState(false);
  const [isPropertyMenuOpen, setIsPropertyMenuOpen] = useState(false);
  const localityMenuRef = useRef<HTMLDivElement>(null);
  const propertyMenuRef = useRef<HTMLDivElement>(null);

  const [isSearching, setIsSearching] = useState(false);
  const [showAllLocalities, setShowAllLocalities] = useState(false);
  // Phone-only filters: bedrooms ("1".."5+") and a project possession status.
  const [bedrooms, setBedrooms] = useState("");
  const [possession, setPossession] = useState("");
  const bedroomsApply = !propertyType || BEDROOM_TYPES.has(propertyType);
  const possessionApplies = isProjectMode || listingType === "Sell";
  const pickedBedrooms = bedroomsApply && !(isProjectMode && bedrooms === "5+") ? bedrooms : "";
  const pickedPossession = possessionApplies ? possession : "";
  // History lives in localStorage: none on the server, read after hydration.
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  const recentSearches = useMemo(
    () => (hydrated && variant === "phone" ? readRecentSearches().slice(0, 4) : []),
    [hydrated, variant],
  );

  const typeOptions = isProjectMode ? projectTypeOptions : propertyTypeOptions;
  const selectedPropertyLabel =
    typeOptions.find(([value]) => value === propertyType)?.[1] ?? "Select type...";

  const toggleProjectMode = () => {
    setIsProjectMode((on) => !on);
    // Type values differ between modes — never carry a stale selection over.
    setPropertyType("");
    setError("");
  };

  // A locality belongs to one city: drop it when the navbar city changes,
  // or the next search builds "<old-locality>-<new-city>" (a 404).
  const [localityCity, setLocalityCity] = useState(selectedCity);
  if (localityCity !== selectedCity) {
    setLocalityCity(selectedCity);
    setLocality("");
    setLocalityQuery("");
  }

  const filteredSublocations = useMemo(() => {
    const citySublocations = sublocations.filter(
      (item) => item.city.toLowerCase() === selectedCity.toLowerCase(),
    );
    return citySublocations.filter((item) => item.sublocation.toLowerCase().includes(localityQuery.trim().toLowerCase()));
  }, [selectedCity, sublocations, localityQuery]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (isLocalityMenuOpen) localityMenuRef.current?.querySelector("button")?.focus();
      else if (isPropertyMenuOpen) propertyMenuRef.current?.querySelector("button")?.focus();
      setIsLocalityMenuOpen(false);
      setIsPropertyMenuOpen(false);
    };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [isLocalityMenuOpen, isPropertyMenuOpen]);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as HTMLElement | null;

      // The menus render in a portal, so they live outside both trigger refs.
      // Without this guard the mousedown would close a menu before its own click
      // handler ran, making options unselectable.
      if (target?.closest?.("[data-search-menu]")) return;

      if (
        localityMenuRef.current &&
        !localityMenuRef.current.contains(target as Node)
      ) {
        setIsLocalityMenuOpen(false);
      }

      if (
        propertyMenuRef.current &&
        !propertyMenuRef.current.contains(target as Node)
      ) {
        setIsPropertyMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const propertyAnchor = useAnchoredMenu(isPropertyMenuOpen, propertyMenuRef);
  const localityAnchor = useAnchoredMenu(isLocalityMenuOpen, localityMenuRef);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    trackSiteEvent('search');
    setError("");

    // Every result route goes through here so the phone home page can offer
    // the search again as a "recent search" chip.
    const go = (href: string) => {
      saveRecentSearch({
        href,
        label: recentSearchLabel({
          listingType,
          projects: isProjectMode,
          propertyLabel: propertyType ? selectedPropertyLabel : undefined,
          locality: locality || undefined,
          keyword: searchQuery,
        }),
      });
      onNavigate?.();
      router.push(href);
    };

    // Project mode — Meili-first text search, direct /projects fallback.
    if (isProjectMode) {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("keyword", searchQuery.trim());
      if (locality) params.set("location", locality);
      if (propertyType && projectTypeOptions.some(([value]) => value === propertyType)) {
        params.set("projectType", propertyType);
      }
      if (pickedBedrooms && pickedBedrooms !== "5+") params.set("bhk", pickedBedrooms);
      if (pickedPossession) params.set("possession", pickedPossession);
      const qs = params.toString();
      const fallback = () => go(qs ? `/projects?${qs}` : "/projects");

      if (searchQuery.trim()) {
        setIsSearching(true);
        try {
          const res = await fetch("/api/search", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              q: searchQuery.trim(),
              city: selectedCity,
              locality: locality || undefined,
              propertyType: propertyType || undefined,
              scope: "projects",
            }),
          });
          const data = await res.json();
          const topHit = data?.hits?.[0];
          if (topHit?.canonicalUrl) {
            go(topHit.canonicalUrl);
            return;
          }
        } catch {
          // Fall through to fallback
        } finally {
          setIsSearching(false);
        }
      }
      fallback();
      return;
    }

    const city = selectedCity || "coimbatore";
    const listingPath = (typeSlug: PropertyTypeSlug) => {
      const path = `/${buildPseoSlug(listingType, typeSlug, city, locality || undefined)}`;
      const params = new URLSearchParams();
      if (pickedBedrooms) params.set("bedrooms", pickedBedrooms);
      if (pickedPossession) params.set("possession", pickedPossession);
      const qs = params.toString();
      return qs ? `${path}?${qs}` : path;
    };

    // Case 0: Property ID ("AP8471", "#ap 8471", "ID: V012") — open that
    // property directly. Anything that doesn't resolve falls through to the
    // normal search below.
    if (propertyIdCandidates(searchQuery).length > 0) {
      setIsSearching(true);
      try {
        const res = await fetch(`/api/property-id?q=${encodeURIComponent(searchQuery.trim())}`);
        if (res.ok) {
          const data = await res.json();
          if (typeof data?.url === "string" && data.url.startsWith("/")) {
            go(data.url);
            return;
          }
        }
      } catch {
        // Fall through to the regular search
      } finally {
        setIsSearching(false);
      }
    }

    // Case 1: Property type selected — build canonical PSEO URL from Row 1 filters
    if (propertyType && !searchQuery.trim()) {
      go(listingPath(HOME_SEARCH_PROPERTY_TYPE_MAP[propertyType] || "properties"));
      return;
    }

    // Case 2: Only text search — call /api/search and navigate to canonical URL
    if (searchQuery.trim()) {
      setIsSearching(true);
      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            q: searchQuery.trim(),
            city: selectedCity,
            listingType: listingType === "Sell" ? "Sell" : "Rent",
            locality: locality || undefined,
            propertyType: propertyType ? API_PROPERTY_TYPE[propertyType] : undefined,
          }),
        });
        const data = await res.json();
        const href = propertyHitHref(data?.hits?.[0]);
        if (href) {
          go(href);
          return;
        }
      } catch {
        // Fall through to fallback
      } finally {
        setIsSearching(false);
      }
      // Fallback: the listing page for what was picked (Buy/Rent, type,
      // locality), filtered by the keyword. Was always apartments-for-sale.
      const fallbackPath = listingPath(
        propertyType ? HOME_SEARCH_PROPERTY_TYPE_MAP[propertyType] || "properties" : "properties",
      );
      const join = fallbackPath.includes("?") ? "&" : "?";
      go(`${fallbackPath}${join}keyword=${encodeURIComponent(searchQuery.trim())}`);
      return;
    }

    // Case 3: Only a locality, bedrooms or construction status — every property that matches.
    if (locality || pickedBedrooms || pickedPossession) {
      go(listingPath("properties"));
      return;
    }

    // Nothing selected or typed
    setError("Please select a property type, a locality or enter a search term.");
  }

  if (variant === "phone") {
    const mode = isProjectMode ? "Projects" : listingType === "Sell" ? "Buy" : "Rent";
    const pickMode = (next: "Buy" | "Rent" | "Projects") => {
      if ((next === "Projects") !== isProjectMode) toggleProjectMode();
      if (next !== "Projects") setListingType(next === "Buy" ? "Sell" : "Rent");
    };
    const typed = searchQuery.trim().toLowerCase();
    const matches = typed
      ? filteredSublocations.filter((item) => item.sublocation.toLowerCase().includes(typed)).slice(0, 6)
      : [];
    const chips = showAllLocalities ? filteredSublocations : filteredSublocations.slice(0, 10);
    const chip = (on: boolean) =>
      `inline-flex! h-[36px]! cursor-pointer! items-center! rounded-full! border! px-[14px]! text-[14px]! font-medium! transition-colors! ${
        on
          ? "border-[#27427f]! bg-[#27427f]! text-white!"
          : "border-[#e4e7ec]! bg-white! text-[#344054]!"
      }`;
    const heading = "m-0! mb-[10px]! text-[13px]! font-medium! text-[#667085]!";
    // One swipeable row, running to the screen edges.
    const row = "-mx-[16px]! flex! gap-[8px]! overflow-x-auto! px-[16px]! [scrollbar-width:none]! [&::-webkit-scrollbar]:hidden!";

    return (
      <form onSubmit={onSubmit} className="flex! min-h-full! flex-1! flex-col!">
        <div className="flex-1! px-[16px]! pt-[14px]! pb-[24px]!">
          <label className="flex! h-[52px]! items-center! gap-[10px]! rounded-[14px]! border-[1.5px]! border-[#27427f]/25! bg-white! px-[14px]! shadow-[0_4px_14px_-6px_rgba(39,66,127,0.25)]! focus-within:border-[#27427f]!">
            <Search size={20} aria-hidden="true" className="shrink-0! text-[#27427f]!" />
            <input
              type="text"
              enterKeyHint="search"
              placeholder={isProjectMode ? "Search by Project or Builder..." : "Search by area, keyword or property ID..."}
              className="w-full! min-w-0! border-none! bg-transparent! p-0! text-[16px]! font-medium! text-[#101828]! outline-none! placeholder:text-[#98a2b3]!"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery("")}
                className="grid! size-[28px]! shrink-0! cursor-pointer! place-items-center! rounded-full! border-0! bg-[#f2f4f7]! p-0! text-[#475467]!"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </label>

          {matches.length > 0 && (
            <ul aria-label="Matching localities" className="m-0! mt-[8px]! list-none! overflow-hidden! rounded-[14px]! border! border-[#eaecf0]! bg-white! p-0!">
              {matches.map((item) => (
                <li key={item.id} className="border-b! border-[#f2f4f7]! last:border-b-0!">
                  <button
                    type="button"
                    onClick={() => {
                      setLocality(item.sublocation);
                      setSearchQuery("");
                    }}
                    className="flex! w-full! cursor-pointer! items-center! gap-[12px]! border-0! bg-transparent! px-[14px]! py-[12px]! text-left!"
                  >
                    <MapPin size={18} aria-hidden="true" className="shrink-0! text-[#27427f]!" />
                    <span className="min-w-0! flex-1!">
                      <span className="block! text-[15px]! font-medium! text-[#101828]!">{item.sublocation}</span>
                      <span className="block! text-[12px]! text-[#667085]!">{item.city}</span>
                    </span>
                    <ArrowUpRight size={16} aria-hidden="true" className="shrink-0! text-[#98a2b3]!" />
                  </button>
                </li>
              ))}
            </ul>
          )}

          <div role="radiogroup" aria-label="Looking to" className="mt-[18px]! grid! grid-cols-3! gap-[4px]! rounded-full! bg-[#e9ecf2]! p-[4px]!">
            {(["Buy", "Rent", "Projects"] as const).map((id) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={mode === id}
                onClick={() => pickMode(id)}
                className={`h-[38px]! cursor-pointer! rounded-full! border-0! text-[14px]! font-medium! transition-colors! ${
                  mode === id ? "bg-white! text-[#27427f]! shadow-[0_1px_3px_rgba(16,24,40,0.12)]!" : "bg-transparent! text-[#667085]!"
                }`}
              >
                {id}
              </button>
            ))}
          </div>

          <section className="mt-[22px]!">
            <h3 className={heading}>Property type</h3>
            <div className="flex! flex-wrap! gap-[8px]!">
              {typeOptions.map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={propertyType === value}
                  onClick={() => setPropertyType(propertyType === value ? "" : value)}
                  className={chip(propertyType === value)}
                >
                  {label}
                </button>
              ))}
            </div>
          </section>

          {bedroomsApply && (
            <section className="mt-[22px]!">
              <h3 id="phone-search-beds" className={heading}>No. of bedrooms</h3>
              <div role="group" aria-labelledby="phone-search-beds" className={row}>
                {BEDROOM_OPTIONS.filter((n) => !(isProjectMode && n === "5+")).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={bedrooms === n}
                    onClick={() => setBedrooms(bedrooms === n ? "" : n)}
                    className={`${chip(bedrooms === n)} shrink-0!`}
                  >
                    {n} BHK
                  </button>
                ))}
              </div>
            </section>
          )}

          {possessionApplies && (
            <section className="mt-[22px]!">
              <h3 id="phone-search-status" className={heading}>Construction status</h3>
              <div role="group" aria-labelledby="phone-search-status" className={row}>
                {POSSESSION_OPTIONS.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={possession === value}
                    onClick={() => setPossession(possession === value ? "" : value)}
                    className={`${chip(possession === value)} shrink-0!`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </section>
          )}

          {!typed && filteredSublocations.length > 0 && (
            <section className="mt-[22px]!">
              <h3 className={heading}>Localities in {selectedCity}</h3>
              <div className="flex! flex-wrap! gap-[8px]!">
                {chips.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    aria-pressed={locality === item.sublocation}
                    onClick={() => setLocality(locality === item.sublocation ? "" : item.sublocation)}
                    className={chip(locality === item.sublocation)}
                  >
                    {item.sublocation}
                  </button>
                ))}
                {filteredSublocations.length > 10 && (
                  <button
                    type="button"
                    onClick={() => setShowAllLocalities((v) => !v)}
                    className="inline-flex! h-[36px]! cursor-pointer! items-center! border-0! bg-transparent! px-[6px]! text-[14px]! font-medium! text-[#27427f]!"
                  >
                    {showAllLocalities ? "Show fewer" : `All ${filteredSublocations.length}`}
                  </button>
                )}
              </div>
            </section>
          )}

          {recentSearches.length > 0 && (
            <section className="mt-[22px]!">
              <h3 className={heading}>Recent searches</h3>
              <ul aria-label="Recent searches" className="m-0! list-none! overflow-hidden! rounded-[14px]! border! border-[#eaecf0]! bg-white! p-0!">
                {recentSearches.map((item) => (
                  <li key={item.href} className="border-b! border-[#f2f4f7]! last:border-b-0!">
                    <Link
                      href={item.href}
                      onClick={onNavigate}
                      className="flex! items-center! gap-[12px]! px-[14px]! py-[12px]! text-[15px]! text-[#101828]! no-underline!"
                    >
                      <History size={18} aria-hidden="true" className="shrink-0! text-[#98a2b3]!" />
                      <span className="min-w-0! flex-1! truncate!">{item.label}</span>
                      <ArrowUpRight size={16} aria-hidden="true" className="shrink-0! text-[#98a2b3]!" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="sticky! bottom-0! border-t! border-[#eaecf0]! bg-white! px-[16px]! pt-[12px]! pb-[max(12px,env(safe-area-inset-bottom))]!">
          {error && (
            <p role="alert" className="m-0! mb-[10px]! text-[13px]! font-medium! text-[#b42318]!">
              {error}
            </p>
          )}
          <button
            type="submit"
            disabled={isSearching}
            className="inline-flex! h-[50px]! w-full! cursor-pointer! items-center! justify-center! gap-[8px]! rounded-[14px]! border-0! bg-[#ffc72c]! text-[16px]! font-medium! text-[#1a2c55]! disabled:opacity-70!"
          >
            <Search size={18} aria-hidden="true" />
            {isSearching ? "Searching…" : "Search properties"}
          </button>
        </div>
      </form>
    );
  }

  return (
    /* Mobile: the card runs edge-to-edge (no gutters, square corners) so it uses
       the whole screen width. Desktop keeps the inset, rounded card. */
    <div className="w-full! max-w-[960px]! mx-auto! mt-6! relative! z-20! px-0! sm:px-4! text-left!">
      <form
        onSubmit={onSubmit}
        /*
          Three-layer shadow instead of the old single 60px/8% blur, which was so
          diffuse it vanished against a white page:
            - contact  1px/2px, gives the card a crisp edge
            - mid      navy-tinted lift, ties the card to the brand
            - ambient  wide soft drop, separates it from the section below
          The border moves off gray-100 (#f3f4f6, ~invisible on white) to a
          12% navy so the outline reads on both the white hero and the banner.
        */
        className="w-full! bg-white! rounded-[18px]! sm:rounded-3xl! shadow-[0_1px_2px_rgba(22,30,45,0.06),0_10px_24px_-6px_rgba(39,66,127,0.18),0_28px_60px_-20px_rgba(22,30,45,0.20)]! border! border-[#27427f]/12! text-left!"
      >
        {/* ── ROW 1: Toggles & Dropdowns ──────────────────────────
            Mobile: the Buy/Rent toggle stays pinned and the dropdowns scroll
            horizontally in a contained track, so the card keeps its full width
            instead of wrapping. Desktop keeps the original wrap layout. */}
        <div className="flex! flex-nowrap! md:flex-wrap! items-center! gap-3! px-4! py-4! md:px-6! border-b! border-gray-100! overflow-x-auto! md:overflow-visible! [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          
          {/* Buy / Rent — dimmed and inert in Projects mode */}
          <div className="flex! items-center! gap-2! shrink-0!">
            {[
              { value: "Sell", label: "Buy" },
              { value: "Rent", label: "Rent" }
            ].map((tab) => (
              <button
                key={tab.value}
                type="button"
                disabled={isProjectMode}
                onClick={() => setListingType(tab.value as "Sell" | "Rent")}
                className={`px-6! h-[38px]! rounded-full! text-[14px]! font-semibold! leading-none! transition-all! duration-200! whitespace-nowrap! inline-flex! items-center! justify-center! ${
                  isProjectMode
                    ? "bg-gray-50! text-gray-300! border! border-gray-100! cursor-not-allowed!"
                    : listingType === tab.value
                      ? "bg-[#27427f]! text-white! shadow-sm! border! border-transparent!"
                      : "bg-white! text-gray-500! border! border-gray-200! hover:border-gray-300! hover:text-[#27427f]!"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="w-px! h-6! bg-gray-200! mx-1! shrink-0!"></div>

          {/* Property Type Dropdown */}
          <div ref={propertyMenuRef} className="relative! shrink-0!">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isPropertyMenuOpen}
              className="flex! items-center! gap-2! bg-white! border! border-gray-200! hover:border-gray-300! rounded-full! px-5! h-[38px]! transition-colors!"
              onClick={() => { setIsPropertyMenuOpen((open) => !open); setIsLocalityMenuOpen(false); }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setIsPropertyMenuOpen(false);
              }}
            >
              <Home className="text-[#27427f]! shrink-0!" size={16} strokeWidth={2} />
              <span className={`text-[14px]! font-medium! leading-none! whitespace-nowrap! ${propertyType ? "text-gray-700!" : "text-gray-500!"}`}>
                {propertyType ? selectedPropertyLabel : "Property Type"}
              </span>
              {/* Rotates with open state, matching the Locality trigger. */}
              <ChevronDown className={`text-gray-400! shrink-0! transition-transform! duration-200! ${isPropertyMenuOpen ? "rotate-180!" : ""}`} size={16} strokeWidth={2.5} />
            </button>

            {isPropertyMenuOpen && propertyAnchor && createPortal(
              <div
                role="listbox"
                data-search-menu
                style={{ top: propertyAnchor.top, left: propertyAnchor.left, width: propertyAnchor.width }}
                className="fixed! z-[60]! max-h-72! overflow-y-auto! overflow-x-hidden! rounded-2xl! border! border-gray-100! bg-white! p-2! shadow-[0_20px_50px_rgba(0,0,0,0.12)]!"
              >
                {typeOptions.map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    role="option"
                    aria-selected={propertyType === value}
                    className={`w-full! rounded-xl! border-none! px-4! py-2.5! text-left! text-sm! font-medium! transition-colors! ${
                      propertyType === value
                        ? "bg-[#27427f]! text-white!"
                        : "bg-transparent! text-gray-600! hover:bg-gray-50! hover:text-[#27427f]!"
                    }`}
                    onClick={() => {
                      setPropertyType(value);
                      setError("");
                      setIsPropertyMenuOpen(false);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>,
              document.body,
            )}
          </div>

          {/* Locality Dropdown */}
          <div ref={localityMenuRef} className="relative! shrink-0!">
            <button
              type="button"
              aria-haspopup="listbox"
              aria-expanded={isLocalityMenuOpen}
              className="flex! items-center! gap-2! bg-white! border! border-gray-200! hover:border-gray-300! rounded-full! px-5! h-[38px]! transition-colors!"
              onClick={() => { setLocalityQuery(""); setIsLocalityMenuOpen((open) => !open); setIsPropertyMenuOpen(false); }}
              onKeyDown={(event) => {
                if (event.key === "Escape") setIsLocalityMenuOpen(false);
              }}
            >
              <MapPin className="text-[#27427f]! shrink-0!" size={16} strokeWidth={2.5} />
              <span className={`text-[14px]! font-medium! leading-none! whitespace-nowrap! ${locality ? "text-gray-700!" : "text-gray-500!"}`}>
                {locality || "Locality"}
              </span>
              <ChevronDown className={`text-gray-400! shrink-0! transition-transform! ${isLocalityMenuOpen ? "rotate-180!" : ""}`} size={16} strokeWidth={2.5} />
            </button>

            {isLocalityMenuOpen && localityAnchor && createPortal(
              <div
                role="dialog"
                aria-label="Choose locality"
                data-search-menu
                style={{ top: localityAnchor.top, left: localityAnchor.left, width: localityAnchor.width }}
                className="fixed! z-[60]! max-h-72! overflow-y-auto! overflow-x-hidden! rounded-2xl! border! border-gray-100! bg-white! p-2! shadow-[0_20px_50px_rgba(0,0,0,0.12)]!"
              >
                <div className={styles.localitySearch}>
                  <Search size={18} aria-hidden="true" />
                  <input autoFocus type="search" aria-label="Search localities" placeholder="Search localities…"
                    value={localityQuery} onChange={(event) => setLocalityQuery(event.target.value)}
                    onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
                </div>
                <div role="listbox" aria-label="Localities">
                {filteredSublocations.length > 0 ? (
                  filteredSublocations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={locality === item.sublocation}
                      className={`w-full! rounded-xl! border-none! px-4! py-2.5! text-left! text-sm! font-medium! transition-colors! ${
                        locality === item.sublocation
                          ? "bg-[#27427f]! text-white!"
                          : "bg-transparent! text-gray-700! hover:bg-gray-50! hover:text-[#27427f]!"
                      }`}
                      onClick={() => {
                        setLocality(item.sublocation);
                        setIsLocalityMenuOpen(false);
                        localityMenuRef.current?.querySelector("button")?.focus();
                      }}
                    >
                      {item.sublocation}
                    </button>
                  ))
                ) : (
                  <p role="status" className="m-0! px-4! py-2.5! text-sm! font-medium! text-gray-400!">
                    No matching locations
                  </p>
                )}
                </div>
              </div>,
              document.body,
            )}
          </div>

          {/* Projects mode toggle — searches new projects only */}
          <div className="relative! shrink-0!">
            <button
              type="button"
              aria-pressed={isProjectMode}
              title={isProjectMode ? "Searching projects — click for properties" : "Search new projects only"}
              className={`flex! items-center! gap-2! rounded-full! px-5! h-[38px]! transition-colors! border! ${
                isProjectMode
                  ? "bg-[#27427f]! border-transparent! text-white! shadow-sm!"
                  : "bg-white! border-gray-200! hover:border-gray-300! text-gray-500! hover:text-[#27427f]!"
              }`}
              onClick={toggleProjectMode}
            >
              <Building2
                className={`shrink-0! ${isProjectMode ? "text-white!" : "text-[#27427f]!"}`}
                size={16}
                strokeWidth={2}
              />
              <span className="text-[14px]! font-medium! leading-none! whitespace-nowrap!">
                Projects
              </span>
            </button>
          </div>

          <div aria-hidden="true" className="w-px! h-6! bg-gray-200! mx-1! shrink-0!"></div>

          {/* Plain text link (no button chrome) to the projects page */}
          <Link
            href="/projects"
            className="shrink-0! text-[14px]! font-medium! leading-none! whitespace-nowrap! text-gray-500! transition-colors! hover:text-[#27427f]!"
          >
            Explore New Launches
          </Link>
        </div>

        {/* ── ROW 2: Search Bar ──────────────────────────────────
            Mobile drops the leading search glyph and collapses the submit
            button to a square icon so the input keeps the full width.
            Desktop is unchanged. */}
        <div className="flex! items-center! justify-between! p-2! md:p-3! md:pl-6! relative!">
          <div className="flex-1! flex! items-center! gap-3! relative! min-w-0!">
            <Search className="hidden! md:block! text-gray-400! shrink-0!" size={22} strokeWidth={2} />
            <input
              type="text"
              placeholder={isProjectMode ? "Search by Project or Builder..." : "Search by area, keyword or property ID..."}
              className="w-full! min-w-0! outline-none! bg-transparent! text-gray-800! placeholder-gray-400! font-medium! text-[16px]! border-none! p-0! m-0! shadow-none! focus:ring-0! truncate!"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="shrink-0! ml-2! md:ml-4!">
            <button
              type="submit"
              disabled={isSearching}
              aria-label="Search"
              className={`${POST_PROPERTY_BUTTON} gap-2! h-[52px]! disabled:opacity-70! w-[52px]! md:w-auto! md:px-12! py-3.5! md:py-0! text-[15px]! focus-visible:outline-2! focus-visible:outline-offset-2! focus-visible:outline-[#27427f]!`}
            >
              <PostPropertyHover />
              <Search className="md:hidden! shrink-0!" size={20} strokeWidth={2.5} />
              <span className="hidden! md:inline!">{isSearching ? "..." : "Search"}</span>
            </button>
          </div>
        </div>
      </form>

      {error && (
        <div className="mt-5! flex! justify-center! animate-fade-in!">
          <p className="text-red-500! bg-white/95! backdrop-blur-sm! border! border-red-100! shadow-lg! px-5! py-2.5! rounded-full! text-sm! font-semibold! flex! items-center!">
            {error}
          </p>
        </div>
      )}
    </div>
  );
}
