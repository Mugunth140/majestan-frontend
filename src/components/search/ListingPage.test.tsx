import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { ListingShell } from "./ListingPage";
import type { ListingAdapter } from "./listing-adapter";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/apartments-for-resale-in-coimbatore",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@/components/site/ads/use-ads", () => ({ useAds: () => [] }));
vi.mock("@/components/site/enquiry/whatsapp-enquiry-popup", () => ({ WhatsAppPopup: () => null }));
vi.mock("./LocalityMap", () => ({ LocalityMap: () => null }));
beforeEach(() => {
  vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }));
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

type Filters = { minPrice: string };
type Item = { id: number };

const adapter: ListingAdapter<Filters, Item> = {
  limit: 12,
  sortOptions: [{ value: "", label: "Sort By" }],
  fetchItems: async () => ({ items: [], total: 0, limit: 12 }),
  getItemKey: (item) => item.id,
  renderCard: (item) => <div key={item.id}>card {item.id}</div>,
  renderFilters: ({ values, onChange }) => (
    <button type="button" onClick={() => onChange({ ...values, minPrice: "100" })}>
      set min price
    </button>
  ),
  renderActiveChips: () => null,
  buildTitle: () => "Apartments",
  buildBreadcrumbs: () => [{ label: "Apartments" }],
  mapCity: () => "coimbatore",
  emptyTitle: "No properties found",
  emptyHint: () => "Try adjusting your filters.",
  resetFilters: { minPrice: "" },
  syncUrl: ({ pathname }) => pathname,
  filtersFromParams: () => ({}),
};

function renderShell(emptyState?: ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ListingShell
        adapter={adapter}
        initialFilters={{ minPrice: "" }}
        initialData={{ items: [], total: 0, limit: 12 }}
        emptyState={emptyState}
      />
    </QueryClientProvider>,
  );
}

describe("listing empty state slot", () => {
  it("replaces the standard empty card on the page as served", () => {
    renderShell(<p>No resale apartments here yet</p>);
    expect(screen.getByText("No resale apartments here yet")).toBeInTheDocument();
    expect(screen.queryByText("No properties found")).not.toBeInTheDocument();
  });

  it("shows the standard empty card once the user changes filters", async () => {
    renderShell(<p>No resale apartments here yet</p>);
    fireEvent.click(screen.getAllByText("set min price")[0]);
    expect(await screen.findByText("No properties found")).toBeInTheDocument();
    expect(screen.queryByText("No resale apartments here yet")).not.toBeInTheDocument();
  });

  it("keeps the standard empty card without a slot", () => {
    renderShell();
    expect(screen.getByText("No properties found")).toBeInTheDocument();
  });
});
