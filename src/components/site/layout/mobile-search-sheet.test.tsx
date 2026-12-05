import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MobileSearchSheet } from "./mobile-search-sheet";
import { useMobileShell } from "@/store/mobileShellStore";
import { RECENT_SEARCHES_KEY } from "@/lib/recent-searches";

const getSearchFilters = vi.hoisted(() => vi.fn());
vi.mock("@/lib/search-filters", () => ({ getSearchFilters }));
const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/contexts/LocationContext", () => ({
  useLocationContext: () => ({ location: "Coimbatore", setLocation: vi.fn() }),
}));

const initial = useMobileShell.getState();
const townhall = { id: 1, sublocation: "Townhall", cityId: 1, city: "Coimbatore", state: "TN", postalCode: null };

beforeEach(() => {
  useMobileShell.setState(initial, true);
  push.mockReset();
  localStorage.clear();
  getSearchFilters.mockReset().mockResolvedValue({ sublocations: [townhall], unitTypes: [] });
  document.body.style.overflow = "";
});
afterEach(cleanup);

const open = () => act(() => useMobileShell.getState().openSearch());

describe("MobileSearchSheet", () => {
  it("renders nothing while closed", () => {
    render(<MobileSearchSheet />);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens a phone-only search dialog with the home search inside", async () => {
    render(<MobileSearchSheet />);
    open();
    const dialog = await screen.findByRole("dialog", { name: "Search properties" });
    expect(dialog.className).toContain("md:hidden!");
    expect(screen.getByPlaceholderText("Search by area, keyword or property ID...")).toHaveFocus();
  });

  it("uses filters the home page already has instead of fetching", () => {
    useMobileShell.getState().setSearchFilters({ sublocations: [townhall], unitTypes: [] });
    render(<MobileSearchSheet />);
    open();
    expect(getSearchFilters).not.toHaveBeenCalled();
  });

  it("fetches filters on the first open only", async () => {
    render(<MobileSearchSheet />);
    open();
    await waitFor(() => expect(getSearchFilters).toHaveBeenCalledTimes(1));
    act(() => useMobileShell.getState().closeSearch());
    open();
    await screen.findByRole("dialog");
    expect(getSearchFilters).toHaveBeenCalledTimes(1);
  });

  it("still offers keyword search when filters fail to load", async () => {
    getSearchFilters.mockResolvedValue({ sublocations: [], unitTypes: [] });
    render(<MobileSearchSheet />);
    open();
    expect(await screen.findByPlaceholderText("Search by area, keyword or property ID...")).toBeInTheDocument();
  });

  it("closes on the close button and on Escape", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Close search" }));
    expect(useMobileShell.getState().searchOpen).toBe(false);
    open();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(useMobileShell.getState().searchOpen).toBe(false);
  });

  it("returns focus to the control that opened it", async () => {
    render(<><button type="button">Search</button><MobileSearchSheet /></>);
    const opener = screen.getByRole("button", { name: "Search" });
    opener.focus();
    open();
    await screen.findByRole("dialog");
    act(() => useMobileShell.getState().closeSearch());
    expect(opener).toHaveFocus();
  });

  it("keeps Tab inside the sheet", async () => {
    render(<MobileSearchSheet />);
    open();
    const dialog = await screen.findByRole("dialog");
    const focusables = dialog.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])');
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    last.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(first).toHaveFocus();
    first.focus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(last).toHaveFocus();
  });

  it("locks page scroll while open", async () => {
    render(<MobileSearchSheet />);
    open();
    await screen.findByRole("dialog");
    expect(document.body.style.overflow).toBe("hidden");
    act(() => useMobileShell.getState().closeSearch());
    expect(document.body.style.overflow).not.toBe("hidden");
  });
});

describe("MobileSearchSheet phone search screen", () => {
  it("offers Buy, Rent and Projects as one switch", async () => {
    render(<MobileSearchSheet />);
    open();
    const group = await screen.findByRole("radiogroup", { name: "Looking to" });
    const radios = within(group).getAllByRole("radio");
    expect(radios.map((r) => r.textContent)).toEqual(["Buy", "Rent", "Projects"]);
    expect(radios[0]).toHaveAttribute("aria-checked", "true");
    fireEvent.click(radios[1]);
    expect(radios[1]).toHaveAttribute("aria-checked", "true");
  });

  it("searches the listing page for the picked type and locality", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Apartment" }));
    fireEvent.click(await screen.findByRole("button", { name: "Townhall" }));
    expect(screen.getByRole("button", { name: "Townhall" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(screen.getByRole("button", { name: "Search properties" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(push.mock.calls[0][0]).toMatch(/^\/apartments-for-sale-in-townhall/);
    expect(useMobileShell.getState().searchOpen).toBe(false);
  });

  it("adds the picked bedrooms to the listing search", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Apartment" }));
    const beds = screen.getByRole("group", { name: "No. of bedrooms" });
    expect(within(beds).getAllByRole("button").map((b) => b.textContent)).toEqual(["1 BHK", "2 BHK", "3 BHK", "4 BHK", "5+ BHK"]);
    fireEvent.click(within(beds).getByRole("button", { name: "3 BHK" }));
    fireEvent.click(await screen.findByRole("button", { name: "Townhall" }));
    fireEvent.click(screen.getByRole("button", { name: "Search properties" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(push.mock.calls[0][0]).toMatch(/^\/apartments-for-sale-in-townhall[^?]*\?bedrooms=3$/);
  });

  it("searches with bedrooms alone", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "2 BHK" }));
    fireEvent.click(screen.getByRole("button", { name: "Search properties" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(push.mock.calls[0][0]).toMatch(/^\/properties-for-sale-in-[^?]+\?bedrooms=2$/);
  });

  it("hides bedrooms for types without bedrooms", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Plot" }));
    expect(screen.queryByRole("group", { name: "No. of bedrooms" })).toBeNull();
  });

  it("filters projects by bedrooms and construction status", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("radio", { name: "Projects" }));
    const beds = screen.getByRole("group", { name: "No. of bedrooms" });
    expect(within(beds).queryByRole("button", { name: "5+ BHK" })).toBeNull();
    fireEvent.click(within(beds).getByRole("button", { name: "2 BHK" }));
    const status = screen.getByRole("group", { name: "Construction status" });
    fireEvent.click(within(status).getByRole("button", { name: "Ready to move" }));
    fireEvent.click(screen.getByRole("button", { name: "Search properties" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(push.mock.calls[0][0]).toBe("/projects?bhk=2&possession=ready_to_move");
  });

  it("filters a Buy search by construction status on the listing page", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Apartment" }));
    const status = screen.getByRole("group", { name: "Construction status" });
    fireEvent.click(within(status).getByRole("button", { name: "Under construction" }));
    fireEvent.click(within(screen.getByRole("group", { name: "No. of bedrooms" })).getByRole("button", { name: "3 BHK" }));
    fireEvent.click(await screen.findByRole("button", { name: "Townhall" }));
    fireEvent.click(screen.getByRole("button", { name: "Search properties" }));
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(push.mock.calls[0][0]).toMatch(/^\/apartments-for-sale-in-townhall[^?]*\?bedrooms=3&possession=under_construction$/);
  });

  it("offers no construction status for rentals", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("radio", { name: "Rent" }));
    expect(screen.queryByRole("group", { name: "Construction status" })).toBeNull();
    expect(screen.getByRole("group", { name: "No. of bedrooms" })).toBeInTheDocument();
  });

  it("suggests matching localities while typing", async () => {
    render(<MobileSearchSheet />);
    open();
    await screen.findByRole("button", { name: "Townhall" });
    const input = screen.getByPlaceholderText("Search by area, keyword or property ID...");
    fireEvent.change(input, { target: { value: "town" } });
    const list = screen.getByRole("list", { name: "Matching localities" });
    fireEvent.click(within(list).getByRole("button", { name: /Townhall/ }));
    expect(input).toHaveValue("");
    expect(screen.getByRole("button", { name: "Townhall" })).toHaveAttribute("aria-pressed", "true");
  });

  it("lists recent searches", async () => {
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify([{ label: "Rent in Peelamedu", href: "/r" }]));
    render(<MobileSearchSheet />);
    open();
    const recent = await screen.findByRole("list", { name: "Recent searches" });
    expect(within(recent).getByRole("link", { name: /Rent in Peelamedu/ })).toHaveAttribute("href", "/r");
  });

  it("asks for something to search when nothing is picked", async () => {
    render(<MobileSearchSheet />);
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Search properties" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please select");
  });

  it("keeps type light to medium: no semibold or bold", async () => {
    render(<MobileSearchSheet />);
    open();
    const dialog = await screen.findByRole("dialog");
    await screen.findByRole("button", { name: "Townhall" });
    fireEvent.click(screen.getByRole("button", { name: "Search properties" }));
    await screen.findByRole("alert");
    expect(dialog.outerHTML).not.toMatch(/font-(semibold|bold|extrabold)/);
  });
});
