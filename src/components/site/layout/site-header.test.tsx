import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { SiteHeader } from "./site-header";
import { useMobileShell } from "@/store/mobileShellStore";

const loc = vi.hoisted(() => ({
  location: "Coimbatore",
  setLocation: vi.fn(),
  cities: [] as { id: number; city: string }[],
  isLoadingCities: false,
  isLocating: false,
  updateLocation: vi.fn(),
}));
vi.mock("@/contexts/LocationContext", () => ({ useLocationContext: () => loc }));
vi.mock("@/components/site/ads/use-ads", () => ({ useAds: () => [] }));
vi.mock("@/components/site/auth/user-auth-modal", () => ({ UserAuthModal: () => null }));

const initial = useMobileShell.getState();

beforeEach(() => {
  useMobileShell.setState(initial, true);
  loc.setLocation = vi.fn();
  loc.updateLocation = vi.fn();
  loc.cities = [];
  globalThis.ResizeObserver ??= class {
    observe() {}
    disconnect() {}
    unobserve() {}
  } as unknown as typeof ResizeObserver;
});
afterEach(cleanup);

describe("SiteHeader on phones", () => {
  it("hides the Menu button below 768px but keeps it for tablets", () => {
    render(<SiteHeader />);
    const menu = screen.getByRole("button", { name: "Open navigation menu" });
    expect(menu.className).toContain("max-md:hidden!");
    expect(menu.className).toContain("lg:hidden!");
  });

  it("shows a phone-only Post Property pill with a FREE badge", () => {
    render(<SiteHeader />);
    const pill = screen
      .getAllByRole("link", { name: "Post Property, free" })
      .find((link) => link.parentElement!.className.includes("md:hidden!"));
    expect(pill).toBeDefined();
    expect(pill).toHaveAttribute("href", "/post-property");
    expect(pill!.parentElement!.textContent).toContain("Free");
    // A bigger tap target that still fits the 56px bar.
    expect(pill!.className).toContain("h-[40px]!");
    expect(pill!.className).toContain("text-[14px]!");
  });

  it("opens the mobile menu panel from the shared shell store", async () => {
    render(<SiteHeader />);
    expect(document.getElementById("mobile-menu")).toBeNull();
    act(() => useMobileShell.getState().openMenu());
    expect(document.getElementById("mobile-menu")).not.toBeNull();
    act(() => useMobileShell.getState().closeMenu());
    // The panel plays an exit animation before it unmounts.
    await waitFor(() => expect(document.getElementById("mobile-menu")).toBeNull());
  });

  it("opens the all-categories menu on phones and keeps the old panel for tablets", () => {
    render(<SiteHeader />);
    act(() => useMobileShell.getState().openMenu());
    const phone = document.getElementById("phone-menu")!;
    expect(phone.className).toContain("md:hidden!");
    expect(document.getElementById("mobile-menu")!.className).toContain("max-md:hidden!");
    act(() => useMobileShell.getState().closeMenu());
  });
});

describe("SiteHeader phone brand and city", () => {
  const phoneCity = () =>
    screen.getAllByRole("button", { name: "City: Coimbatore" }).find((b) => b.className.includes("md:hidden!"))!;

  it("shows the M mark on phones and the full logo from 768px", () => {
    render(<SiteHeader />);
    const home = screen.getByRole("link", { name: "Majestan Realty Home" });
    const [full, mark] = Array.from(home.querySelectorAll("img"));
    expect(full.getAttribute("src")).toBe("/assets/images/logo/logo.png");
    expect(full.className).toContain("max-md:hidden!");
    expect(mark.getAttribute("src")).toBe("/favicon/apple-touch-icon.png");
    expect(mark.className).toContain("md:hidden!");
  });

  it("is a little shorter on phones (56px) and keeps 68px from 768px", () => {
    render(<SiteHeader />);
    const bar = screen.getByRole("link", { name: "Majestan Realty Home" }).closest("[class*='h-[68px]']")!;
    expect(bar.className).toContain("max-md:h-[56px]!");
  });

  it("shows the city as plain text with only a down arrow: no outline, no pin", () => {
    render(<SiteHeader />);
    const city = phoneCity();
    expect(city.className).toContain("border-0!");
    expect(city.className).toContain("text-[18px]!");
    expect(city.querySelectorAll("svg")).toHaveLength(1);
  });

  it("has a phone-only city picker next to the logo", () => {
    loc.cities = [{ id: 1, city: "Coimbatore" }, { id: 2, city: "Chennai" }];
    render(<SiteHeader />);
    fireEvent.click(phoneCity());
    const sheet = screen.getByRole("dialog", { name: "Choose your city" });
    fireEvent.click(within(sheet).getByRole("option", { name: "Chennai" }));
    expect(loc.setLocation).toHaveBeenCalledWith("Chennai");
  });

  it("says so when no Majestan city is near the visitor", async () => {
    loc.updateLocation = vi.fn(async () => null);
    render(<SiteHeader />);
    fireEvent.click(phoneCity());
    const sheet = screen.getByRole("dialog", { name: "Choose your city" });
    fireEvent.click(within(sheet).getByRole("button", { name: /Use my current location/ }));
    expect(await within(sheet).findByRole("status")).toHaveTextContent("We couldn't find a Majestan city near you");
  });
});
