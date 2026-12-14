import { describe, expect, it } from "vitest";
import { legacyCategoryDestination } from "./legacy-category-urls";

describe("legacyCategoryDestination", () => {
  it.each([
    ["/buy-apartments-coimbatore", "/apartments-for-sale-in-coimbatore"],
    ["/rent-co-working-coimbatore", "/coworking-for-rent-in-coimbatore"],
    ["/buy-commercial-space-coimbatore", "/commercial-spaces-for-sale-in-coimbatore"],
    ["/rent-industrials-coimbatore", "/industrial-spaces-for-rent-in-coimbatore"],
    ["/buy-independent-houses-peelamedu", "/independent-houses-for-sale-in-peelamedu-coimbatore"],
    ["/apartment-sell-coimbatore", "/apartments-for-sale-in-coimbatore"],
    ["/apartment-sell-coimbatore/2", "/apartments-for-sale-in-coimbatore"],
    ["/flats-sale-rs-puram", "/apartments-for-sale-in-rs-puram-coimbatore"],
    ["/flats-rent-peelamedu", "/apartments-for-rent-in-peelamedu-coimbatore"],
    ["/villas-sale-peelamedu", "/villas-for-sale-in-peelamedu-coimbatore"],
    ["/commercialspace-rent-sai-baba-colony", "/commercial-spaces-for-rent-in-sai-baba-colony-coimbatore"],
    ["/commercialspace-sale-gandhipuram", "/commercial-spaces-for-sale-in-gandhipuram-coimbatore"],
    ["/villa-sell-whitefield-bangalore", "/villas-for-sale-in-whitefield-bangalore"],
    ["/Flats-Sale-Vadavalli", "/apartments-for-sale-in-vadavalli-coimbatore"],
    ["/2bhk-apartments-for-resale-in-coimbatore", "/2-bhk-apartments-for-resale-in-coimbatore"],
    ["/4-plus-bhk-villas-for-resale-in-coimbatore", "/4-bhk-villas-for-resale-in-coimbatore"],
    ["/resale-flats-in-saravanampatti-coimbatore", "/apartments-for-resale-in-saravanampatti-coimbatore"],
    ["/resale-flats-in-coimbatore", "/apartments-for-resale-in-coimbatore"],
    ["/resale-3-bhk-flats-in-coimbatore", "/3-bhk-apartments-for-resale-in-coimbatore"],
    ["/resale-villas-in-kalapatti-coimbatore", "/villas-for-resale-in-kalapatti-coimbatore"],
    ["/resale-independent-house-in-coimbatore", "/independent-houses-for-resale-in-coimbatore"],
    ["/resale-2-bhk-flats-in-rs-puram-coimbatore", "/2-bhk-apartments-for-resale-in-rs-puram-coimbatore"],
    ["/2bhk-apartments-for-sale-in-coimbatore", "/2-bhk-apartments-for-sale-in-coimbatore"],
  ])("%s -> %s", (path, destination) => {
    expect(legacyCategoryDestination(path)).toBe(destination);
  });

  it.each([
    "/apartments-for-sale-in-peelamedu-coimbatore",
    "/villa-rent-green-acres-v123",
    "/buy-apartments-sunrise-ap318",
    "/flats",
    "/rent-property",
    "/sell-property",
    "/projects",
    "/apartments-for-resale-in-coimbatore",
    "/2-bhk-apartments-for-resale-in-saravanampatti-coimbatore",
    "/4-bhk-villas-for-resale-in-coimbatore",
    "/2bhk-plots-for-resale-in-coimbatore",
    "/resale-9-bhk-flats-in-coimbatore",
    "/resale-flats-in-",
  ])("leaves %s alone", (path) => {
    expect(legacyCategoryDestination(path)).toBeNull();
  });
});
