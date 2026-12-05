import { fetchApi, type Sublocation, type UnitType } from "./api";

export type SearchFilters = { sublocations: Sublocation[]; unitTypes: UnitType[] };

const EMPTY: SearchFilters = { sublocations: [], unitTypes: [] };
let pending: Promise<SearchFilters> | null = null;

/**
 * Locality and unit-type lists for the phone search sheet on pages other
 * than home (home already has them). One request pair per page load; a
 * failure resolves empty lists so keyword search still works, and the next
 * open retries.
 */
export function getSearchFilters(): Promise<SearchFilters> {
  pending ??= Promise.all([
    fetchApi<Sublocation[]>("/metadata/sublocations"),
    fetchApi<UnitType[]>("/metadata/unittypes"),
  ])
    .then(([sublocations, unitTypes]) => ({
      sublocations: Array.isArray(sublocations) ? sublocations : [],
      unitTypes: Array.isArray(unitTypes) ? unitTypes : [],
    }))
    .catch(() => {
      pending = null;
      return EMPTY;
    });
  return pending;
}

/** Test hook. */
export function resetSearchFiltersCache(): void {
  pending = null;
}
