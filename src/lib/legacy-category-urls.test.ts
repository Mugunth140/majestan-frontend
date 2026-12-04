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
  ])("leaves %s alone", (path) => {
    expect(legacyCategoryDestination(path)).toBeNull();
  });
});
