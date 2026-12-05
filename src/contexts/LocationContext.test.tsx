import { act, useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { LocationProvider, useLocationContext } from "./LocationContext";

vi.mock("@/lib/api", () => ({
  getCities: vi.fn(async () => [
    { id: 3, city: "Bangalore", state: "Karnataka", country: "India" },
    { id: 2, city: "Chennai", state: "Tamil Nadu", country: "India" },
    { id: 1, city: "Coimbatore", state: "Tamil Nadu", country: "India" },
  ]),
}));

const ipCity = (city: string) =>
  vi.fn(async (url: string) => ({ ok: true, json: async () => (String(url).includes("nominatim") ? {} : { city, region: "" }) }));

const probe = {} as { ctx: ReturnType<typeof useLocationContext> };
function Probe({ onContext }: { onContext: (value: ReturnType<typeof useLocationContext>) => void }) {
  const ctx = useLocationContext();
  useEffect(() => onContext(ctx));
  return <p data-testid="city">{ctx.location}</p>;
}
const keep = (value: ReturnType<typeof useLocationContext>) => {
  probe.ctx = value;
};
const mount = () => render(<LocationProvider><Probe onContext={keep} /></LocationProvider>);

beforeEach(() => {
  localStorage.clear();
  Object.defineProperty(navigator, "permissions", { configurable: true, value: undefined });
  Object.defineProperty(navigator, "geolocation", { configurable: true, value: undefined });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("LocationProvider city detection", () => {
  it("detects the visitor's city on a first visit without firing the user-pick event", async () => {
    vi.stubGlobal("fetch", ipCity("Chennai"));
    const picked = vi.fn();
    window.addEventListener("majestan-location-changed", picked);
    mount();
    await waitFor(() => expect(screen.getByTestId("city")).toHaveTextContent("Chennai"));
    expect(picked).not.toHaveBeenCalled();
    window.removeEventListener("majestan-location-changed", picked);
  });

  it("keeps a city the user picked and does not detect", async () => {
    localStorage.setItem("majestan-location", "Bangalore");
    const fetchMock = ipCity("Chennai");
    vi.stubGlobal("fetch", fetchMock);
    mount();
    await waitFor(() => expect(screen.getByTestId("city")).toHaveTextContent("Bangalore"));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("is not blocked by the Coimbatore default older versions saved without asking", async () => {
    localStorage.setItem("majestan_city", "Coimbatore");
    vi.stubGlobal("fetch", ipCity("Bengaluru"));
    mount();
    await waitFor(() => expect(screen.getByTestId("city")).toHaveTextContent("Bangalore"));
  });

  it("stays on Coimbatore when the visitor is outside every served city", async () => {
    vi.stubGlobal("fetch", ipCity("Mumbai"));
    mount();
    await waitFor(() => expect(probe.ctx.isLoadingCities).toBe(false));
    await act(async () => {});
    expect(screen.getByTestId("city")).toHaveTextContent("Coimbatore");
  });

  it("detect button: GPS in Bengaluru selects Bangalore and reports success", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ address: { city: "Bengaluru", state_district: "Bengaluru Urban" } }) })));
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: 12.97, longitude: 77.59 } } as GeolocationPosition) },
    });
    localStorage.setItem("majestan-location", "Coimbatore");
    mount();
    await waitFor(() => expect(probe.ctx.isLoadingCities).toBe(false));
    let found: string | null = null;
    await act(async () => { found = await probe.ctx.updateLocation(); });
    expect(found).toBe("Bangalore");
    expect(screen.getByTestId("city")).toHaveTextContent("Bangalore");
  });

  it("detect button: reports null when no served city is near", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ address: { city: "Mumbai" }, city: "Mumbai" }) })));
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: (ok: PositionCallback) => ok({ coords: { latitude: 19.07, longitude: 72.87 } } as GeolocationPosition) },
    });
    localStorage.setItem("majestan-location", "Coimbatore");
    mount();
    await waitFor(() => expect(probe.ctx.isLoadingCities).toBe(false));
    let found: string | null = "x";
    await act(async () => { found = await probe.ctx.updateLocation(); });
    expect(found).toBeNull();
    expect(screen.getByTestId("city")).toHaveTextContent("Coimbatore");
  });
});
