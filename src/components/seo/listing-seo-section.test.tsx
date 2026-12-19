import React from "react";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { ListingSeoSection } from "./listing-seo-section";
import type { SeoSnapshot } from "@/lib/seo-engine";

const seo = {
  h1: "Apartments for Sale in Chennai",
  intro_content: "Majestan Realty lists 12 new projects with apartments for sale in Chennai.",
  faqs: [
    { question: "How many apartments are available for sale in Chennai?", answer: "Majestan Realty currently lists 12 matching listings." },
    { question: "What is the price range for apartments for sale in Chennai?", answer: "Asking prices range from ₹45 Lakh to ₹2.1 Cr." },
    { question: "Which localities in Chennai have the most apartments for sale?", answer: "Most listings are in Porur (4)." },
  ],
} as SeoSnapshot;
const related = [{ title: "Other localities", links: [{ label: "Apartments in Porur", href: "/apartments-for-sale-in-porur-chennai" }] }];

describe("ListingSeoSection", () => {
  it("section_renders_visible_faqs", () => {
    const html = renderToStaticMarkup(<ListingSeoSection seo={seo} related={related} />);
    expect(html.match(/<details/g)).toHaveLength(4);
    expect(html).not.toContain("<details open");
    expect(html).toContain("Majestan Realty lists 12 new projects");
    expect(html).toContain("Frequently asked questions");
    expect(html).toContain('aria-label="Related searches"');
    expect(html).toContain('href="/apartments-for-sale-in-porur-chennai"');
  });

  it("section_is_folded_under_one_closed_bar", () => {
    const html = renderToStaticMarkup(<ListingSeoSection seo={seo} related={related} />);
    expect(html.indexOf("<details")).toBeLessThan(html.indexOf("Majestan Realty lists"));
    expect(html).toContain("<span>About Apartments for Sale in Chennai</span>");
    expect(html).not.toMatch(/<details[^>]*\sopen/);
  });

  it("renders_nothing_without_content", () => {
    expect(renderToStaticMarkup(<ListingSeoSection seo={{ faqs: [] } as unknown as SeoSnapshot} related={[]} />)).toBe("");
  });
});
