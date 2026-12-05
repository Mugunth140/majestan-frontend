import { beforeEach, describe, expect, it } from "vitest";
import { useMobileShell } from "./mobileShellStore";

const initial = useMobileShell.getState();

describe("mobile shell store", () => {
  beforeEach(() => useMobileShell.setState(initial, true));

  it("opening search closes the menu", () => {
    useMobileShell.getState().openMenu();
    useMobileShell.getState().openSearch();
    expect(useMobileShell.getState().searchOpen).toBe(true);
    expect(useMobileShell.getState().menuOpen).toBe(false);
  });

  it("opening the menu closes search", () => {
    useMobileShell.getState().openSearch();
    useMobileShell.getState().openMenu();
    expect(useMobileShell.getState().menuOpen).toBe(true);
    expect(useMobileShell.getState().searchOpen).toBe(false);
  });

  it("toggleMenu flips the menu", () => {
    useMobileShell.getState().toggleMenu();
    expect(useMobileShell.getState().menuOpen).toBe(true);
    useMobileShell.getState().toggleMenu();
    expect(useMobileShell.getState().menuOpen).toBe(false);
  });

  it("stores search filters", () => {
    const filters = { sublocations: [], unitTypes: [] };
    expect(useMobileShell.getState().searchFilters).toBeNull();
    useMobileShell.getState().setSearchFilters(filters);
    expect(useMobileShell.getState().searchFilters).toBe(filters);
  });
});
