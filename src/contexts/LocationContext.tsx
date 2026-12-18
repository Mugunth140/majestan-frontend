"use client";

import React, { createContext, useCallback, useContext, useState, ReactNode, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { cityFromPath } from "@/lib/city-from-path";
import { getCities, type City } from "@/lib/api";
import { detectCityByIp, matchCity, reverseGeocode } from "@/lib/city-detect";

interface LocationContextType {
  location: string;
  setLocation: (city: string) => void;
  /**
   * Adopt a city the page itself is about (e.g. from a listing URL) without
   * firing "majestan-location-changed" — that event means the USER picked a
   * city, and listing pages navigate on it.
   */
  adoptCity: (city: string) => void;
  cities: City[];
  isLoadingCities: boolean;
  isLocating: boolean;
  /** "Detect my location": the city found, or null when no served city is near. */
  updateLocation: () => Promise<string | null>;
}

const LocationContext = createContext<LocationContextType | undefined>(undefined);

/** A city the user picked (or a listing page adopted). Only this one is never overridden. */
const CHOSEN_KEY = "majestan-location";
/** The city found automatically, so later page views skip the lookup. */
const DETECTED_KEY = "majestan-city-detected";
/** Written by older versions, including the Coimbatore default nobody chose; kept in sync, never trusted. */
const LEGACY_KEY = "majestan_city";
const DEFAULT_CITY = "coimbatore";

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (entries: Record<string, string>) => {
  try {
    for (const [key, value] of Object.entries(entries)) localStorage.setItem(key, value);
  } catch {}
};

/** Coordinates, only when the visitor already allowed location: never a surprise prompt on load. */
async function grantedPosition(): Promise<GeolocationPosition | null> {
  try {
    if (!navigator.geolocation || !navigator.permissions) return null;
    const status = await navigator.permissions.query({ name: "geolocation" as PermissionName });
    if (status.state !== "granted") return null;
    return await new Promise((resolve) =>
      navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
        timeout: 10000,
        maximumAge: 600000,
      }),
    );
  } catch {
    return null;
  }
}

export function LocationProvider({
  children,
  pageCities = [],
}: {
  children: ReactNode;
  /** Served city names known on the server, so the page's city can be read from its URL. */
  pageCities?: readonly string[];
}) {
  // A page about a city (a Chennai listing URL) starts in that city, so the
  // server HTML of its header, filters and footer doesn't name the default one.
  const pageCity = cityFromPath(usePathname(), pageCities);
  const [location, setLocation] = useState(pageCity ?? "Coimbatore");
  // Read once, when the city list arrives; later pages adopt their own city.
  const firstPageCity = useRef(pageCity);
  const [cities, setCities] = useState<City[]>([]);
  const [isLoadingCities, setIsLoadingCities] = useState(true);
  const [isLocating, setIsLocating] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    async function detect(availableCities: City[]) {
      const position = await grantedPosition();
      let names: (string | undefined)[] = [];
      if (position) {
        names = await reverseGeocode(position.coords.latitude, position.coords.longitude).catch(() => []);
      }
      let found = matchCity(names, availableCities);
      if (!found) found = matchCity(await detectCityByIp(), availableCities);
      if (!found || controller.signal.aborted) return;
      // A pick made while the lookup ran wins.
      if (matchCity([read(CHOSEN_KEY)], availableCities)) return;
      setLocation(found.city);
      write({ [DETECTED_KEY]: found.city, [LEGACY_KEY]: found.city });
    }

    async function loadCities() {
      try {
        const availableCities = await getCities(controller.signal);
        if (controller.signal.aborted) return;

        setCities(availableCities);

        const chosen = matchCity([read(CHOSEN_KEY)], availableCities);
        const detected = matchCity([read(DETECTED_KEY)], availableCities);
        const defaultCity =
          availableCities.find((item) => item.city.toLowerCase() === DEFAULT_CITY) ?? availableCities[0];

        // The page's own city wins; listing pages then adopt it as the chosen one.
        const page = matchCity([firstPageCity.current], availableCities);
        const start = page ?? chosen ?? detected ?? defaultCity;
        if (start) setLocation(start.city);
        if (!page && !chosen && !detected && availableCities.length > 0) void detect(availableCities);
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
        console.error("Failed to load cities", error);
      } finally {
        if (!controller.signal.aborted) setIsLoadingCities(false);
      }
    }

    loadCities();
    return () => {
      controller.abort();
    };
  }, []);

  const handleSetLocation = (city: string) => {
    const configuredCity = cities.find(
      (item) => item.city.toLowerCase() === city.trim().toLowerCase(),
    );
    const nextCity = configuredCity?.city ?? city.trim();
    if (!nextCity) return;

    setLocation(nextCity);
    write({ [LEGACY_KEY]: nextCity, [CHOSEN_KEY]: nextCity });
    try {
      window.dispatchEvent(
        new CustomEvent("majestan-location-changed", { detail: nextCity }),
      );
    } catch {}
  };

  const adoptCity = useCallback((city: string) => {
    const configuredCity = cities.find(
      (item) => item.city.toLowerCase() === city.trim().toLowerCase(),
    );
    if (!configuredCity) return;
    setLocation(configuredCity.city);
    write({ [LEGACY_KEY]: configuredCity.city, [CHOSEN_KEY]: configuredCity.city });
  }, [cities]);

  const updateLocation = async (): Promise<string | null> => {
    setIsLocating(true);
    try {
      let names: (string | undefined)[] = [];
      if (navigator.geolocation) {
        const position = await new Promise<GeolocationPosition | null>((resolve) => {
          try {
            navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
              timeout: 15000,
              enableHighAccuracy: false,
              maximumAge: 300000,
            });
          } catch {
            resolve(null);
          }
        });
        if (position) {
          names = await reverseGeocode(position.coords.latitude, position.coords.longitude).catch(() => []);
        }
      }
      // No permission, no fix, or nowhere served: the IP is the fallback.
      const found = matchCity(names, cities) ?? matchCity(await detectCityByIp(), cities);
      if (!found) return null;
      handleSetLocation(found.city);
      return found.city;
    } finally {
      setIsLocating(false);
    }
  };

  return (
    <LocationContext.Provider
      value={{
        location,
        setLocation: handleSetLocation,
        adoptCity,
        cities,
        isLoadingCities,
        isLocating,
        updateLocation,
      }}
    >
      {children}
    </LocationContext.Provider>
  );
}

export function useLocationContext() {
  const context = useContext(LocationContext);
  if (context === undefined) {
    throw new Error("useLocationContext must be used within a LocationProvider");
  }
  return context;
}

/** The selected city, or null outside a LocationProvider (e.g. isolated tests). */
export function useSelectedCity(): string | null {
  return useContext(LocationContext)?.location ?? null;
}
