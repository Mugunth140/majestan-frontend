import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LuxuryFeaturedSection } from "./luxury-featured-section";
import type { FeaturedProperty } from "@/lib/api";

const swiperProps = vi.hoisted(() => ({ current: null as Record<string, unknown> | null }));
vi.mock("swiper/react", () => ({
  Swiper: (props: Record<string, unknown> & { children?: React.ReactNode }) => {
    swiperProps.current = props;
    return <div>{props.children}</div>;
  },
  SwiperSlide: ({ children }: { children?: unknown }) => (
    <div>{typeof children === "function" ? children({ isActive: true }) : (children as React.ReactNode)}</div>
  ),
}));
vi.mock("swiper/modules", () => ({ A11y: {}, Autoplay: {}, Pagination: {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

afterEach(cleanup);

const prop = (id: number): FeaturedProperty => ({
  id,
  propertyType: "apartment",
  detailPath: `/p-${id}`,
  slugUrl: `p-${id}`,
  propertyName: `Home ${id}`,
  sublocation: "Townhall, Coimbatore",
  photo: null,
  postType: "Sell",
  expectedSalePrice: 5000000,
  monthlyRent: null,
  pricePerSqft: "4000",
  bedrooms: 3,
  areaSqft: "1250.00",
  facing: "north",
  propertyCondition: "Resale",
  possession: null,
} as FeaturedProperty);

describe("Handpicked carousel on phones", () => {
  it("lets the next card peek in from the right below 768px, like Featured Projects", () => {
    render(<LuxuryFeaturedSection properties={[1, 2, 3, 4, 5].map(prop)} title="Handpicked Properties" subtitle="" />);
    const p = swiperProps.current!;
    expect(p.slidesPerView).toBe(1.15);
    expect(p.slidesOffsetBefore).toBe(16);
    const bp = p.breakpoints as Record<number, Record<string, unknown>>;
    expect(bp[640].slidesPerView).toBe(1.15);
    // Tablet and desktop keep their layouts and lose the phone inset.
    expect(bp[768]).toMatchObject({ slidesPerView: 2, slidesOffsetBefore: 0, slidesOffsetAfter: 0 });
    expect(bp[1024].slidesPerView).toBe(4);
  });
});
