import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ResaleLinks } from "./ResaleLinks";
import type { ResaleLinks as ResaleLinksData } from "@/lib/api/resale-links";

const data: ResaleLinksData = {
  total: 3,
  steps: [
    { key: "2-bhk", label: "2 BHK", path: "/2-bhk-apartments-for-resale-in-coimbatore", total: 2 },
    { key: "3-bhk", label: "3 BHK", path: "/3-bhk-apartments-for-resale-in-coimbatore", total: 1 },
    { key: "4-bhk", label: "4 BHK", path: "/4-bhk-apartments-for-resale-in-coimbatore", total: 0 },
  ],
  localities: [
    { name: "Saravanampatti", path: "/apartments-for-resale-in-saravanampatti-coimbatore", total: 2 },
    { name: "Peelamedu", path: "/apartments-for-resale-in-peelamedu-coimbatore", total: 0 },
  ],
};
const hrefs = (html: string) => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);

describe("ResaleLinks", () => {
  it("renders one link per step and locality with stock", () => {
    const html = renderToStaticMarkup(<ResaleLinks data={data} />);
    expect(hrefs(html)).toEqual([
      "/2-bhk-apartments-for-resale-in-coimbatore",
      "/3-bhk-apartments-for-resale-in-coimbatore",
      "/apartments-for-resale-in-saravanampatti-coimbatore",
    ]);
    expect(html).toContain("Resale by size");
    expect(html).toContain("Resale in nearby localities");
    expect(html).toContain("2 BHK (2)");
  });

  it("hides the current path", () => {
    const html = renderToStaticMarkup(
      <ResaleLinks data={data} current="/2-bhk-apartments-for-resale-in-coimbatore" />,
    );
    expect(hrefs(html)).not.toContain("/2-bhk-apartments-for-resale-in-coimbatore");
    expect(hrefs(html)).toContain("/3-bhk-apartments-for-resale-in-coimbatore");
  });

  it("renders nothing for null data", () => {
    expect(renderToStaticMarkup(<ResaleLinks data={null} />)).toBe("");
  });

  it("caps nearby localities", () => {
    const many = { ...data, steps: [], localities: Array.from({ length: 20 }, (_, i) => ({ name: `L${i}`, path: `/l${i}`, total: 1 })) };
    expect(hrefs(renderToStaticMarkup(<ResaleLinks data={many} />))).toHaveLength(12);
  });

  it("on a sale page renders only the single resale link", () => {
    const html = renderToStaticMarkup(
      <ResaleLinks data={data} sale={{ href: "/apartments-for-resale-in-coimbatore", label: "Apartments for resale in Coimbatore" }} />,
    );
    expect(hrefs(html)).toEqual(["/apartments-for-resale-in-coimbatore"]);
    expect(html).toContain("Apartments for resale in Coimbatore (3)");
  });

  it("on a sale page renders nothing when there is no resale stock", () => {
    const html = renderToStaticMarkup(
      <ResaleLinks data={{ ...data, total: 0 }} sale={{ href: "/x", label: "X" }} />,
    );
    expect(html).toBe("");
  });
});
