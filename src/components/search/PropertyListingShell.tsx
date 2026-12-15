"use client";

import { useEffect, useMemo, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { CachedListingShell, ListingShell } from "./ListingPage";
import { createPropertyAdapter } from "./property-listing-adapter";
import type { FilterValues } from "./PropertySearchFilters";
import type { PropertySearchResponse } from "@/lib/api";
import { useLocationContext } from "@/contexts/LocationContext";
import {
  PROPERTY_TYPES,
  buildPseoSlug,
  buildResaleSlug,
  toLocationSlug,
  type PropertyTypeSlug,
} from "@/lib/seo-urls";

type AdapterInit = { initialListingType: "Sell" | "Rent"; initialPropertyType: string; initialCity: string; initialLocality?: string; initialBedrooms?: number; initialCondition?: "Resale"; initialSizeStep?: string; initialRoad?: string; initialRoadLabel?: string; initialUse?: string };

/**
 * Where a listing page goes when the user picks another city in the navbar:
 * same listing + property type (+ BHK) in the new city, sub-locality dropped
 * (it belongs to the old city), other query filters kept, page reset.
 */
export function cityChangeHref(init: AdapterInit, nextCity: string, search: string): string | null {
  if (!nextCity || toLocationSlug(nextCity) === toLocationSlug(init.initialCity)) return null;
  const ptSlug =
    (Object.entries(PROPERTY_TYPES).find(([, d]) => d.apiValue === init.initialPropertyType)?.[0] as
      | PropertyTypeSlug
      | undefined) ?? "properties";
  const params = new URLSearchParams(search);
  params.delete("page");
  params.delete("location");
  // Resale URLs carry condition and size in the slug, never the query.
  if (init.initialCondition === "Resale") {
    params.delete("propertyCondition");
    params.delete("sizeStep");
  }
  const qs = params.toString();
  const path =
    "/" +
    (init.initialCondition === "Resale"
      ? buildResaleSlug(ptSlug, nextCity, undefined, init.initialSizeStep ?? (init.initialBedrooms ? `${init.initialBedrooms}-bhk` : undefined))
      : buildPseoSlug(init.initialListingType, ptSlug, nextCity, undefined, init.initialBedrooms));
  return qs ? `${path}?${qs}` : path;
}

export function PropertyListingShell({ adapterInit, initialFilters, initialData, cachedPath, emptyState }: {
  adapterInit: AdapterInit;
  initialFilters: FilterValues;
  initialData?: PropertySearchResponse | null;
  /** Public path when this page is served from the ISR cache (no query string). */
  cachedPath?: string;
  /** Replaces the "No properties found" card while the served page has no results. */
  emptyState?: ReactNode;
}) {
  const adapter = useMemo(() => createPropertyAdapter(adapterInit),
    [adapterInit.initialListingType, adapterInit.initialPropertyType, adapterInit.initialCity, adapterInit.initialLocality, adapterInit.initialBedrooms, adapterInit.initialCondition, adapterInit.initialSizeStep, adapterInit.initialRoad, adapterInit.initialRoadLabel, adapterInit.initialUse]);

  const router = useRouter();
  const { adoptCity, isLoadingCities } = useLocationContext();

  // The URL decides the city on a listing page: once the city list has loaded
  // (and the stored city has been restored), adopt the page's city so the
  // navbar and the filter's sub-locality list match the results.
  useEffect(() => {
    if (!isLoadingCities) adoptCity(adapterInit.initialCity);
  }, [isLoadingCities, adoptCity, adapterInit.initialCity]);

  // A navbar pick fires "majestan-location-changed" (adoptCity does not), so
  // a stored city can never bounce a visitor off a shared link.
  const { initialListingType, initialPropertyType, initialCity, initialBedrooms, initialCondition, initialSizeStep } = adapterInit;
  useEffect(() => {
    const onCityChange = (event: Event) => {
      const nextCity = (event as CustomEvent<string>).detail;
      const href = cityChangeHref(
        { initialListingType, initialPropertyType, initialCity, initialBedrooms, initialCondition, initialSizeStep },
        nextCity,
        // Read at pick time: this shell may be rendered from the cache.
        window.location.search,
      );
      if (href) router.push(href);
    };
    window.addEventListener("majestan-location-changed", onCityChange);
    return () => window.removeEventListener("majestan-location-changed", onCityChange);
  }, [router, initialListingType, initialPropertyType, initialCity, initialBedrooms, initialCondition, initialSizeStep]);

  return cachedPath ? (
    <CachedListingShell
      adapter={adapter}
      initialFilters={initialFilters}
      initialData={initialData}
      publicPath={cachedPath}
      emptyState={emptyState}
    />
  ) : (
    <ListingShell adapter={adapter} initialFilters={initialFilters} initialData={initialData} emptyState={emptyState} />
  );
}
