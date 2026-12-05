import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { HideMobileTabBar, MobileTabBar } from "./mobile-tab-bar";
import { useMobileShell } from "@/store/mobileShellStore";
import { useWishlistStore } from "@/store/wishlistStore";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

let pathname = "/";
vi.mock("next/navigation", () => ({ usePathname: () => pathname }));

const initialShell = useMobileShell.getState();

beforeEach(() => {
  pathname = "/";
  useMobileShell.setState(initialShell, true);
  useWishlistStore.setState({ count: 0 });
});
afterEach(cleanup);

describe("MobileTabBar", () => {
  it("shows five phone-only tabs", () => {
    render(<MobileTabBar />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.className).toContain("md:hidden!");
    for (const name of ["Home", "Search", "Post property", "Shortlist", "Menu"]) {
      expect(screen.getByRole(name === "Search" || name === "Menu" ? "button" : "link", { name: new RegExp(`^${name}`) })).toBeInTheDocument();
    }
  });

  it("keeps the labels off the bottom edge: padding below, at least the safe area", () => {
    render(<MobileTabBar />);
    const nav = screen.getByRole("navigation", { name: "Main" });
    expect(nav.className).toContain("pt-[6px]!");
    expect(nav.className).toContain("pb-[max(8px,env(safe-area-inset-bottom))]!");
  });

  it("marks the current page", () => {
    render(<MobileTabBar />);
    expect(screen.getByRole("link", { name: /^Home/ })).toHaveAttribute("aria-current", "page");
    cleanup();
    pathname = "/wishlist";
    render(<MobileTabBar />);
    expect(screen.getByRole("link", { name: /^Shortlist/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: /^Home/ })).not.toHaveAttribute("aria-current");
  });

  it("fills the active tab's icon and leaves the others outlined", () => {
    render(<MobileTabBar />);
    const svg = (name: RegExp) => screen.getByRole("link", { name }).querySelector("svg")!;
    expect(svg(/^Home/)).toHaveAttribute("fill", "currentColor");
    expect(svg(/^Shortlist/)).toHaveAttribute("fill", "none");
    cleanup();
    pathname = "/wishlist";
    render(<MobileTabBar />);
    expect(svg(/^Shortlist/)).toHaveAttribute("fill", "currentColor");
    expect(svg(/^Home/)).toHaveAttribute("fill", "none");
  });

  it("links to home, post property and the shortlist", () => {
    render(<MobileTabBar />);
    expect(screen.getByRole("link", { name: /^Home/ })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: /^Post property/ })).toHaveAttribute("href", "/post-property");
    expect(screen.getByRole("link", { name: /^Shortlist/ })).toHaveAttribute("href", "/wishlist");
  });

  it("opens search and the menu", () => {
    render(<MobileTabBar />);
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(useMobileShell.getState().searchOpen).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(useMobileShell.getState().menuOpen).toBe(true);
    expect(useMobileShell.getState().searchOpen).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(useMobileShell.getState().menuOpen).toBe(false);
  });

  it("shows the shortlist count only when there is one", () => {
    render(<MobileTabBar />);
    expect(screen.getByRole("link", { name: "Shortlist" })).toBeInTheDocument();
    act(() => useWishlistStore.setState({ count: 3 }));
    expect(screen.getByRole("link", { name: "Shortlist, 3 saved" })).toHaveTextContent("3");
  });

  it("closes the menu and search when the page changes (browser Back included)", () => {
    const { rerender } = render(<MobileTabBar />);
    act(() => useMobileShell.getState().openMenu());
    pathname = "/wishlist";
    rerender(<MobileTabBar />);
    expect(useMobileShell.getState().menuOpen).toBe(false);
    act(() => useMobileShell.getState().openSearch());
    pathname = "/";
    rerender(<MobileTabBar />);
    expect(useMobileShell.getState().searchOpen).toBe(false);
  });

  it("tells assistive tech the Search tab opens a dialog", () => {
    render(<MobileTabBar />);
    expect(screen.getByRole("button", { name: "Search" })).toHaveAttribute("aria-haspopup", "dialog");
  });

  // The post-property wizard keeps the bar (and so no header Menu button);
  // the wizard shell shrinks by the bar's height instead.
  it("stays visible on the post-property wizard", () => {
    pathname = "/post-property/new";
    const { container } = render(<MobileTabBar />);
    expect(container.querySelector("[data-hide-mobile-tabbar]")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Main" })).toBeInTheDocument();
  });

  it.each(["/admin", "/admin/seo", "/login", "/register"])("is replaced by the hide marker on %s", (path) => {
    pathname = path;
    const { container } = render(<MobileTabBar />);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(container.querySelector("[data-hide-mobile-tabbar]")).not.toBeNull();
  });
});

describe("HideMobileTabBar", () => {
  it("renders the marker the CSS uses to hide the bar", () => {
    const { container } = render(<HideMobileTabBar />);
    expect(container.querySelector("[data-hide-mobile-tabbar]")).toHaveAttribute("hidden");
  });
});

describe("phone shell CSS", () => {
  const css = readFileSync(resolve(__dirname, "../../../app/globals.css"), "utf8").replace(/\s+/g, " ");

  it("hides the tab bar under any modal dialog except the menu it controls", () => {
    expect(css).toContain(':root:has([aria-modal="true"]:not(#mobile-menu):not(#phone-menu)) [data-mobile-tabbar] { display: none !important; }');
  });

  it("shows the bar under the open menu even on pages that hide it", () => {
    expect(css).toContain(":root:has(#phone-menu) { --mobile-tabbar-h: calc(55px + max(8px, env(safe-area-inset-bottom))); }");
    expect(css).toContain(":root:has(#phone-menu) [data-mobile-tabbar] { display: grid !important; }");
  });

  it("reserves the padded bar's full height for the page and the chat button", () => {
    expect(css).toContain(":root { --mobile-tabbar-h: calc(55px + max(8px, env(safe-area-inset-bottom))); }");
  });

  it("brings back the header Menu button where the tab bar is hidden", () => {
    expect(css).toContain(":root:has([data-hide-mobile-tabbar]) [data-header-menu-btn] { display: inline-flex !important; }");
    // Logo + Post pill + Menu overflow a 390px header, so the pill steps aside.
    expect(css).toContain(":root:has([data-hide-mobile-tabbar]) [data-header-post-pill] { display: none !important; }");
  });
});
