import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { PhoneShortcuts } from "./phone-shortcuts";

afterEach(cleanup);

describe("PhoneShortcuts", () => {
  it("is one horizontally scrollable row", () => {
    render(<PhoneShortcuts city="Coimbatore" />);
    const nav = screen.getByRole("navigation", { name: "Browse" });
    expect(nav.className).toContain("overflow-x-auto!");
    expect(nav.className).toContain("flex!");
    expect(nav.className).not.toContain("grid");
    expect(within(nav).getAllByRole("link")).toHaveLength(6);
  });

  it("links each shortcut to its canonical listing page", () => {
    render(<PhoneShortcuts city="Coimbatore" />);
    const href = (name: string) => screen.getByRole("link", { name }).getAttribute("href");
    expect(href("Buy")).toBe("/properties-for-sale-in-coimbatore");
    expect(href("Rent")).toBe("/properties-for-rent-in-coimbatore");
    expect(href("Projects")).toBe("/projects");
    expect(href("Commercial")).toMatch(/^\/commercial-spaces-for-sale-in-coimbatore/);
  });

  it("uses one tone for every shortcut: same pill, same navy icon", () => {
    render(<PhoneShortcuts city="Coimbatore" />);
    const links = screen.getAllByRole("link");
    expect(new Set(links.map((l) => l.className)).size).toBe(1);
    for (const link of links) {
      expect(link.querySelector("svg")!.getAttribute("class")).toContain("text-[#27427f]!");
    }
  });
});
