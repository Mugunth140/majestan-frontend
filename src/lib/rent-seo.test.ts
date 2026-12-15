import { describe, expect, it } from "vitest";
import type { SeoProperty } from "./api/property-by-slug";
import { generateRentFaqs, rentExploreLinks, rentListingName, rentSectionHeadings } from "./rent-seo";
import { getSinglePageFaqs } from "./property-sections";

const rent = {
  id: 2417,
  propertyCode: "AP2417",
  slug: "x-ap2417",
  title: "Ravi",
  description: "",
  price: "25000",
  securityDeposit: "100000",
  maintenanceCharges: "2000",
  propertyType: "apartment",
  listingType: "Rent",
  status: "available",
  roadName: "Avinashi Road",
  city: "Coimbatore",
  state: "Tamil Nadu",
  country: "India",
  ownerId: 1,
  createdAt: "",
  updatedAt: "",
  availableFrom: "2020-01-01",
  details: { bedrooms: 2, bathrooms: 2, areaSqft: "1100", parking: 1, furnished: null, furnishingStatus: "SEMI FURNISHED" },
  images: [],
  amenities: [],
  faqs: [],
  locations: [{ localityData: null, sublocation: { localityName: "Peelamedu" } }],
  requestedSlug: "x",
  canonicalSlug: "x",
  shouldRedirect: false,
  seo: null,
} as unknown as SeoProperty;

describe("rentListingName", () => {
  it("describes the listing instead of using an owner-name title", () => {
    expect(rentListingName(rent)).toBe("this 2 BHK apartment in Peelamedu");
  });
  it("uses the building name for flats", () => {
    expect(rentListingName({ ...rent, projectName: "Mayflower Caladium" })).toBe("Mayflower Caladium");
  });
  it("never uses commercial project names (often the owner)", () => {
    expect(
      rentListingName({
        ...rent,
        propertyType: "commercial",
        projectName: "VIGNESH",
        details: { ...rent.details, propertyUse: "office" },
      } as SeoProperty),
    ).toBe("this office space in Peelamedu");
  });
});

describe("generateRentFaqs", () => {
  it("answers rent, deposit, furnishing, availability, parking and location from data", () => {
    const faqs = generateRentFaqs(rent);
    expect(faqs.map((f) => f.question)).toEqual([
      "What is the monthly rent for this 2 BHK apartment in Peelamedu?",
      "How much security deposit is required for this 2 BHK apartment in Peelamedu?",
      "Is this 2 BHK apartment in Peelamedu furnished?",
      "When is this 2 BHK apartment in Peelamedu available for rent?",
      "Does this 2 BHK apartment in Peelamedu have parking?",
      "Where is this 2 BHK apartment in Peelamedu located?",
    ]);
    expect(faqs[0].answer).toBe(
      "The rent for this 2 BHK apartment in Peelamedu is ₹25,000 per month, plus ₹2,000 maintenance.",
    );
    expect(faqs[1].answer).toContain("about 4 months' rent");
    expect(faqs[5].answer).toBe(
      "This 2 BHK apartment in Peelamedu is located in Peelamedu, Avinashi Road, Coimbatore.",
    );
    expect(faqs.every((f) => f.id < 0 && f.section === "overview")).toBe(true);
  });

  it("skips topics a hand-written FAQ already covers", () => {
    const faqs = generateRentFaqs({
      ...rent,
      faqs: [{ id: 1, question: "What is the monthly rent of Sunshine Apartment?", answer: "A", section: "overview", sortOrder: 0 }],
    });
    expect(faqs.some((f) => /monthly rent/.test(f.question))).toBe(false);
    expect(faqs.some((f) => /deposit/.test(f.question))).toBe(true);
  });

  it("says nothing it does not know", () => {
    const faqs = generateRentFaqs({
      ...rent,
      securityDeposit: null,
      availableFrom: null,
      details: { bedrooms: 2, bathrooms: 0, areaSqft: "", parking: 0, furnished: null },
    } as unknown as SeoProperty);
    expect(faqs.map((f) => f.question).join(" ")).not.toMatch(/deposit|available|parking|furnished/);
  });

  it("never claims a rented listing is available", () => {
    expect(
      generateRentFaqs({ ...rent, status: "rented" }).some((f) => /available/.test(f.question)),
    ).toBe(false);
  });

  it("is empty for sale listings", () => {
    expect(generateRentFaqs({ ...rent, listingType: "Sell" })).toEqual([]);
  });

  it("joins the single FAQ block after hand-written FAQs", () => {
    const faqs = getSinglePageFaqs({
      ...rent,
      faqs: [{ id: 9, question: "Is it near the airport?", answer: "Yes", section: "overview", sortOrder: 0 }],
    });
    expect(faqs[0].question).toBe("Is it near the airport?");
    expect(faqs.length).toBe(7);
  });
});

describe("rentSectionHeadings", () => {
  it("builds keyword headings for rent and nothing for sale", () => {
    expect(rentSectionHeadings(rent, "Floor Plan")).toEqual({
      amenities: "Amenities of 2 BHK Apartment for Rent in Peelamedu",
      "floor-plan": "Floor Plan of 2 BHK Apartment for Rent in Peelamedu",
      locality: "Places near Peelamedu, Avinashi Road",
      photos: "Photos of 2 BHK Apartment for Rent in Peelamedu",
    });
    expect(rentSectionHeadings({ ...rent, listingType: "Sell" }, "Floor Plan")).toBeNull();
  });
});

describe("place casing", () => {
  it("normalises all-lower and all-upper place names", () => {
    const p = {
      ...rent,
      roadName: "AVINASHI ROAD",
      locations: [{ localityData: null, sublocation: { localityName: "peelamedu" } }],
    } as unknown as SeoProperty;
    expect(rentSectionHeadings(p, "Floor Plan")?.locality).toBe("Places near Peelamedu, Avinashi Road");
  });
});

describe("rentExploreLinks", () => {
  it("links to the rent listing pages around the listing, most specific first", () => {
    expect(rentExploreLinks(rent)).toEqual([
      { href: "/2-bhk-apartments-for-rent-in-peelamedu-coimbatore", label: "2 BHK Apartments for rent in Peelamedu" },
      { href: "/apartments-for-rent-in-peelamedu-coimbatore", label: "Apartments for rent in Peelamedu" },
      { href: "/apartments-for-rent-in-avinashi-road-coimbatore", label: "Apartments for rent on Avinashi Road" },
      { href: "/properties-for-rent-in-peelamedu-coimbatore", label: "All properties for rent in Peelamedu" },
      { href: "/apartments-for-rent-in-coimbatore", label: "Apartments for rent in Coimbatore" },
      { href: "/properties-for-rent-in-coimbatore", label: "All properties for rent in Coimbatore" },
    ]);
  });
  it("links commercial space to its use and road hubs", () => {
    const office = {
      ...rent,
      propertyType: "commercial",
      roadName: "metupalayam road",
      details: { ...rent.details, bedrooms: null, propertyUse: "Office ,shop" },
    } as unknown as SeoProperty;
    expect(rentExploreLinks(office).map((l) => l.href)).toEqual([
      "/commercial-spaces-for-rent-in-peelamedu-coimbatore",
      "/office-spaces-for-rent-in-peelamedu-coimbatore",
      "/shops-for-rent-in-peelamedu-coimbatore",
      "/commercial-spaces-for-rent-in-mettupalayam-road-coimbatore",
      "/office-spaces-for-rent-in-mettupalayam-road-coimbatore",
      "/shops-for-rent-in-mettupalayam-road-coimbatore",
      "/properties-for-rent-in-peelamedu-coimbatore",
      "/office-spaces-for-rent-in-coimbatore",
      "/shops-for-rent-in-coimbatore",
      "/commercial-spaces-for-rent-in-coimbatore",
      "/properties-for-rent-in-coimbatore",
    ]);
    expect(rentExploreLinks(office)[3].label).toBe("Commercial Spaces for rent on Mettupalayam Road");
  });
  it("skips stray road values", () => {
    expect(rentExploreLinks({ ...rent, roadName: "ante" }).some((l) => l.href.includes("ante"))).toBe(false);
  });
});
