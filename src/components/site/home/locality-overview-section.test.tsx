import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { LocalityOverviewSection } from "./locality-overview-section";

afterEach(cleanup);

const loc = (id: number, sublocation: string) => ({
  id,
  sublocation,
  cityId: 1,
  city: "Coimbatore",
  state: "Tamil Nadu",
  postalCode: null,
  description: `${sublocation} is a growing residential area.`,
});

describe("LocalityOverviewSection on phones", () => {
  it("left-aligns the heading on phones and keeps it centred from 768px", () => {
    render(<LocalityOverviewSection items={[loc(1, "Ondipudur")]} />);
    const head = screen.getByRole("heading", { level: 2, name: "Locality Overviews" }).parentElement!;
    expect(head.className).toContain("text-center!");
    expect(head.className).toContain("max-md:text-left!");
  });

  it("turns the cards into one swipeable row of compact cards", () => {
    render(<LocalityOverviewSection items={[loc(1, "Ondipudur"), loc(2, "Peelamedu")]} />);
    const row = screen.getByRole("list", { name: "Localities" });
    expect(row.className).toContain("max-md:flex!");
    expect(row.className).toContain("max-md:overflow-x-auto!");
    expect(row.className).toContain("max-md:snap-x!");
    const card = screen.getAllByRole("listitem")[0];
    expect(card.className).toContain("max-md:w-[78%]!");
    expect(card.className).toContain("max-md:p-[16px]!");
  });

  it("keeps the link to each locality's listings", () => {
    render(<LocalityOverviewSection items={[loc(1, "Ondipudur")]} />);
    expect(screen.getByRole("link", { name: /Properties in Ondipudur/ })).toHaveAttribute(
      "href",
      "/properties-for-sale-in-ondipudur-coimbatore",
    );
  });
});
