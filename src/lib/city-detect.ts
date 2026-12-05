// Works out which of Majestan's cities a visitor is in. Map and IP services
// name places their own way ("Bengaluru", "Chennai District", "Bengaluru
// Urban"), so names are matched word by word against each city and its
// common alternatives instead of compared exactly.

import type { City } from "./api";

/** Other names services use for a city, keyed by Majestan's own name. */
const ALIASES: Record<string, string[]> = {
  bangalore: ["bengaluru", "bangaluru"],
  chennai: ["madras"],
  coimbatore: ["kovai"],
};

const words = (value: string) => value.toLowerCase().split(/[^a-z]+/).filter(Boolean);

/** The first served city any of these place names refers to. */
export function matchCity(names: (string | null | undefined)[], cities: City[]): City | undefined {
  for (const name of names) {
    if (!name?.trim()) continue;
    const nameWords = words(name);
    const found = cities.find((item) => {
      const key = item.city.toLowerCase();
      return [key, ...(ALIASES[key] ?? [])].some((alias) => {
        const aliasWords = words(alias);
        // The alias must appear as whole words, in order.
        return nameWords.some((_, i) => aliasWords.every((w, j) => nameWords[i + j] === w));
      });
    });
    if (found) return found;
  }
  return undefined;
}

type ReverseAddress = Partial<Record<"city" | "town" | "village" | "county" | "state_district" | "city_district", string>>;

/** Place names from a reverse-geocoded address, most specific first. */
export function cityFromAddress(address: ReverseAddress | undefined): (string | undefined)[] {
  const a = address ?? {};
  return [a.city, a.town, a.village, a.county, a.state_district, a.city_district];
}

/** Place names for coordinates, from OpenStreetMap's reverse geocoder. */
export async function reverseGeocode(latitude: number, longitude: number): Promise<(string | undefined)[]> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=json&zoom=10&lat=${latitude}&lon=${longitude}`,
  );
  if (!res.ok) return [];
  const data = await res.json();
  return cityFromAddress(data?.address);
}

// Free, keyless, CORS-enabled IP lookups, tried in order (ipapi.co, used
// before, now answers 429 to most visitors).
const IP_PROVIDERS = ["https://get.geojs.io/v1/ip/geo.json", "https://ipwho.is/"];

/** Place names for the visitor's IP address; empty when every lookup fails. */
export async function detectCityByIp(): Promise<string[]> {
  for (const url of IP_PROVIDERS) {
    try {
      const res = await fetch(url);
      if (!res.ok) continue;
      const data = await res.json();
      const names = [data?.city, data?.region].filter((n): n is string => typeof n === "string" && n.trim() !== "");
      if (names.length > 0) return names;
    } catch {
      // Try the next provider.
    }
  }
  return [];
}
