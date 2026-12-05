import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RECENT_SEARCHES_KEY,
  readRecentSearches,
  recentSearchLabel,
  saveRecentSearch,
} from "./recent-searches";

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("recentSearchLabel", () => {
  it.each([
    [{ listingType: "Rent" as const, locality: "Peelamedu" }, "Rent in Peelamedu"],
    [{ listingType: "Sell" as const, propertyLabel: "Villa", locality: "Kalapatti" }, "Villa for sale in Kalapatti"],
    [{ listingType: "Sell" as const, keyword: "3bhk" }, "\"3bhk\""],
    [{ listingType: "Sell" as const, projects: true, keyword: "Avelon" }, "Projects: Avelon"],
    [{ listingType: "Sell" as const }, "Buy"],
  ])("%j → %s", (input, label) => {
    expect(recentSearchLabel(input)).toBe(label);
  });
});

describe("recent search storage", () => {
  it("round-trips, newest first", () => {
    saveRecentSearch({ label: "A", href: "/a" });
    saveRecentSearch({ label: "B", href: "/b" });
    expect(readRecentSearches()).toEqual([
      { label: "B", href: "/b" },
      { label: "A", href: "/a" },
    ]);
  });

  it("moves a repeated href to the front instead of duplicating it", () => {
    saveRecentSearch({ label: "A", href: "/a" });
    saveRecentSearch({ label: "B", href: "/b" });
    saveRecentSearch({ label: "A again", href: "/a" });
    expect(readRecentSearches()).toEqual([
      { label: "A again", href: "/a" },
      { label: "B", href: "/b" },
    ]);
  });

  it("keeps the six newest", () => {
    for (let i = 1; i <= 8; i++) saveRecentSearch({ label: `S${i}`, href: `/s${i}` });
    expect(readRecentSearches().map((s) => s.label)).toEqual(["S8", "S7", "S6", "S5", "S4", "S3"]);
  });

  it("returns nothing for corrupt or foreign data", () => {
    localStorage.setItem(RECENT_SEARCHES_KEY, "{bad");
    expect(readRecentSearches()).toEqual([]);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify([{ label: 1 }, { label: "ok", href: "https://evil.example" }, { label: "fine", href: "/x" }]));
    expect(readRecentSearches()).toEqual([{ label: "fine", href: "/x" }]);
  });

  it("survives storage that throws", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("private mode");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    expect(readRecentSearches()).toEqual([]);
    expect(() => saveRecentSearch({ label: "A", href: "/a" })).not.toThrow();
  });
});
