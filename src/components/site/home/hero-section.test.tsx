import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { HeroSection } from "./hero-section";
import { useMobileShell } from "@/store/mobileShellStore";
import { RECENT_SEARCHES_KEY } from "@/lib/recent-searches";

vi.mock("swiper/react", () => ({
  Swiper: ({ children }: { children?: React.ReactNode }) => <div data-testid="swiper-mock">{children}</div>,
  SwiperSlide: ({ children }: { children?: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("swiper/modules", () => ({ Autoplay: {} }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/contexts/LocationContext", () => ({
  useLocationContext: () => ({ location: "Coimbatore", setLocation: vi.fn() }),
}));

const ad = (id: number, image: string) => ({
  id,
  title: `Ad ${id}`,
  desktopImage: image,
  mobileImage: image,
  linkType: "preset" as const,
  linkPreset: "home",
  linkCustom: null,
});
const sublocations = [
  { id: 1, sublocation: "Saravanampatti", cityId: 1, city: "Coimbatore", state: "TN", postalCode: null },
  { id: 2, sublocation: "Kalapatti", cityId: 1, city: "Coimbatore", state: "TN", postalCode: null },
  { id: 3, sublocation: "Anna Nagar", cityId: 2, city: "Chennai", state: "TN", postalCode: null },
];
const unitTypes = [{ id: 1, unittype: "3 BHK" }, { id: 2, unittype: "2 BHK" }];

const initial = useMobileShell.getState();
beforeEach(() => {
  useMobileShell.setState(initial, true);
  localStorage.clear();
});
afterEach(cleanup);

function renderHero(phoneBanners = [ad(9, "https://cdn.example/phone.webp")]) {
  return render(
    <HeroSection
      sublocations={sublocations}
      unitTypes={unitTypes}
      banners={[ad(1, "https://cdn.example/desk.webp")]}
      phoneBanners={phoneBanners}
    />,
  );
}

describe("HeroSection on phones", () => {
  it("keeps exactly one h1", () => {
    renderHero();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("shows the six shortcuts in order with canonical listing links", () => {
    renderHero();
    const nav = screen.getByRole("navigation", { name: "Browse" });
    expect(nav.className).toContain("md:hidden!");
    const links = within(nav).getAllByRole("link");
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Buy", "/properties-for-sale-in-coimbatore"],
      ["Rent", "/properties-for-rent-in-coimbatore"],
      ["Projects", "/projects"],
      ["Plots", "/plots-for-sale-in-coimbatore"],
      ["Villas", "/villas-for-sale-in-coimbatore"],
      ["Commercial", "/commercial-spaces-for-sale-in-coimbatore"],
    ]);
  });

  it("uses the short phone banner and overlaps the search bar onto it", () => {
    const { container } = renderHero();
    const imgs = screen.getAllByRole("img").map((img) => (img as HTMLImageElement).src);
    expect(imgs).toContain("https://cdn.example/phone.webp");
    expect(container.querySelector(".aspect-\\[2\\/1\\]")).not.toBeNull();
    expect(screen.getByRole("button", { name: "Search properties" }).parentElement!.className).toContain("-mt-[24px]!");
  });

  it("falls back to the hero art as a square card on phones, with the search bar overlapping it", () => {
    const { container } = renderHero([]);
    expect(container.querySelector(".aspect-\\[2\\/1\\]")).toBeNull();
    const box = container.querySelector(".aspect-square")!;
    expect(box.className).toContain("md:aspect-[32/9]");
    expect(box.className).toContain("max-md:rounded-2xl");
    expect(screen.getByRole("button", { name: "Search properties" }).parentElement!.className).toContain("-mt-[24px]!");
  });

  it("on phones puts the banner first, then the search bar with the shortcuts right under it", () => {
    const { container } = renderHero([]);
    const banner = container.querySelector(".aspect-square")!.closest("[class*='max-md:order-']")!;
    expect(banner.className).toContain("max-md:order-1");
    const search = screen.getByRole("button", { name: "Search properties" });
    const block = search.closest("[class*='max-md:order-']")!;
    expect(block.className).toContain("max-md:order-2");
    const shortcuts = within(block as HTMLElement).getByRole("navigation", { name: "Browse" });
    expect(search.compareDocumentPosition(shortcuts) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("lets the recent-search chips hang below the hero on phones instead of clipping them", () => {
    renderHero();
    const hero = screen.getByRole("button", { name: "Search properties" }).closest("section")!;
    expect(hero.className).toContain("max-md:overflow-visible!");
  });

  it("makes the phone search bar stand out: navy border and the yellow search button", () => {
    renderHero();
    const bar = screen.getByRole("button", { name: "Search properties" });
    expect(bar.className).toContain("border-[#27427f]/30!");
    expect(bar.querySelector("[data-search-go]")!.className).toContain("bg-[#ffc72c]!");
  });

  it("hides the desktop search card and category strip on phones", () => {
    const { container } = renderHero();
    const desktopSearch = container.querySelector("[data-hero-desktop-search]")!;
    expect(desktopSearch.className).toContain("max-md:hidden!");
  });

  it("opens the search sheet from the phone search bar", () => {
    renderHero();
    fireEvent.click(screen.getByRole("button", { name: "Search properties" }));
    expect(useMobileShell.getState().searchOpen).toBe(true);
  });

  it("suggests searches built from the city's localities and unit types", () => {
    renderHero();
    expect(screen.getByRole("button", { name: "Search properties" })).toHaveTextContent("3 BHK in Saravanampatti");
  });

  it("shows up to three recent searches once mounted", () => {
    localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify([
        { label: "Rent in Peelamedu", href: "/a" },
        { label: "B", href: "/b" },
        { label: "C", href: "/c" },
        { label: "D", href: "/d" },
      ]),
    );
    renderHero();
    const recent = screen.getByRole("list", { name: "Recent searches" });
    expect(within(recent).getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/a", "/b", "/c"]);
  });

  it("shows no recent-search row without history", () => {
    renderHero();
    expect(screen.queryByRole("list", { name: "Recent searches" })).toBeNull();
  });
});

describe("phone search bar placeholder", () => {
  it("rotates suggestions unless reduced motion is requested", () => {
    vi.useFakeTimers();
    renderHero();
    const bar = screen.getByRole("button", { name: "Search properties" });
    expect(bar).toHaveTextContent("3 BHK in Saravanampatti");
    act(() => vi.advanceTimersByTime(3000));
    expect(bar).toHaveTextContent("2 BHK in Kalapatti");
    vi.useRealTimers();
  });
});
