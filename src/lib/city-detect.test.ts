import { afterEach, describe, expect, it, vi } from "vitest";
import { cityFromAddress, detectCityByIp, matchCity } from "./city-detect";
import type { City } from "./api";

const cities: City[] = [
  { id: 3, city: "Bangalore", state: "Karnataka", country: "India" },
  { id: 2, city: "Chennai", state: "Tamil Nadu", country: "India" },
  { id: 1, city: "Coimbatore", state: "Tamil Nadu", country: "India" },
] as City[];

afterEach(() => vi.unstubAllGlobals());

describe("matchCity", () => {
  it("matches the local name a map service returns (Bengaluru → Bangalore)", () => {
    expect(matchCity(["Bengaluru"], cities)?.city).toBe("Bangalore");
  });

  it("matches district and corporation names (Chennai District → Chennai)", () => {
    expect(matchCity([undefined, "Chennai District"], cities)?.city).toBe("Chennai");
    expect(matchCity(["Bengaluru Urban"], cities)?.city).toBe("Bangalore");
  });

  it("is case-insensitive and ignores blanks", () => {
    expect(matchCity(["", null, "  coimbatore "], cities)?.city).toBe("Coimbatore");
  });

  it("returns undefined for cities Majestan does not serve", () => {
    expect(matchCity(["Mumbai", "Mumbai Suburban"], cities)).toBeUndefined();
  });

  it("does not match a city name hidden inside another word", () => {
    expect(matchCity(["Chennaiyur"], cities)).toBeUndefined();
  });
});

describe("cityFromAddress", () => {
  it("lists every place field a reverse geocode can name the city in", () => {
    expect(cityFromAddress({ city: "Bengaluru", county: "Bangalore North", state_district: "Bengaluru Urban" })).toEqual([
      "Bengaluru", undefined, undefined, "Bangalore North", "Bengaluru Urban", undefined,
    ]);
  });
});

describe("detectCityByIp", () => {
  it("uses the second provider when the first one fails", async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ ok: false, status: 429, json: async () => ({}) })
      .mockResolvedValueOnce({ ok: true, json: async () => ({ city: "Chennai", region: "Tamil Nadu" }) });
    vi.stubGlobal("fetch", fetchMock);
    expect(await detectCityByIp()).toEqual(["Chennai", "Tamil Nadu"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("returns no names when every provider fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("offline")));
    expect(await detectCityByIp()).toEqual([]);
  });
});
