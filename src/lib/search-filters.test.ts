import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchApi = vi.hoisted(() => vi.fn());
vi.mock("./api", () => ({ fetchApi }));

import { getSearchFilters, resetSearchFiltersCache } from "./search-filters";

const sublocations = [{ id: 1, sublocation: "Townhall", cityId: 1, city: "Coimbatore", state: "TN", postalCode: null }];
const unitTypes = [{ id: 2, unittype: "2 BHK" }];

beforeEach(() => {
  fetchApi.mockReset();
  resetSearchFiltersCache();
});

describe("getSearchFilters", () => {
  it("loads localities and unit types once and caches them", async () => {
    fetchApi.mockImplementation(async (path: string) =>
      path === "/metadata/sublocations" ? sublocations : unitTypes,
    );
    await expect(getSearchFilters()).resolves.toEqual({ sublocations, unitTypes });
    await getSearchFilters();
    expect(fetchApi).toHaveBeenCalledTimes(2);
    expect(fetchApi.mock.calls.map(([path]) => path).sort()).toEqual([
      "/metadata/sublocations",
      "/metadata/unittypes",
    ]);
  });

  it("resolves empty lists on failure and retries next time", async () => {
    fetchApi.mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce(unitTypes);
    await expect(getSearchFilters()).resolves.toEqual({ sublocations: [], unitTypes: [] });
    fetchApi.mockImplementation(async (path: string) =>
      path === "/metadata/sublocations" ? sublocations : unitTypes,
    );
    await expect(getSearchFilters()).resolves.toEqual({ sublocations, unitTypes });
  });
});
