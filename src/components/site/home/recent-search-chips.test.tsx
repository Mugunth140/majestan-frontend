import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { RecentSearchChips } from "./recent-search-chips";
import { RECENT_SEARCHES_KEY } from "@/lib/recent-searches";

beforeEach(() => localStorage.clear());
afterEach(cleanup);

describe("RecentSearchChips", () => {
  it("renders nothing with no history, so first-time visitors see no gap", () => {
    const { container } = render(<RecentSearchChips />);
    expect(screen.queryByRole("list")).toBeNull();
    expect(container.firstElementChild).toBeNull();
  });

  it("shows up to three chips in their own row below the shortcuts, never over the next section", () => {
    localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify([1, 2, 3, 4].map((n) => ({ label: `Search ${n}`, href: `/s${n}` }))),
    );
    render(<RecentSearchChips />);
    expect(screen.getAllByRole("link")).toHaveLength(3);
    const list = screen.getByRole("list", { name: "Recent searches" });
    expect(list.className).not.toContain("absolute!");
    expect(list.className).toContain("mt-[12px]!");
  });
});
