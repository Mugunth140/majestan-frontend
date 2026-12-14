import { describe, expect, it } from "vitest";
import { findSizeStep, sizeStepsFor } from "./resale-steps";

describe("sizeStepsFor", () => {
  it("returns BHK steps for home types incl. farm houses", () => {
    for (const t of ["apartment", "villa", "individual_portion", "portion", "farm_house"]) {
      expect(sizeStepsFor(t).map((s) => s.key)).toEqual(["1-bhk", "2-bhk", "3-bhk", "4-bhk"]);
    }
    expect(sizeStepsFor("apartment")[1].label).toBe("2 BHK");
  });
  it("returns acre, cent and sq ft steps", () => {
    expect(sizeStepsFor("farmland").map((s) => s.key)).toEqual([
      "below-1-acre", "1-acre-to-2-acres", "2-acres-to-5-acres", "5-acres-to-10-acres", "above-10-acres",
    ]);
    expect(sizeStepsFor("farmland")[1].label).toBe("1–2 Acre");
    expect(sizeStepsFor("plot").map((s) => s.key)).toEqual([
      "below-3-cents", "3-cents-to-5-cents", "5-cents-to-10-cents", "above-10-cents",
    ]);
    expect(sizeStepsFor("plot")[0].label).toBe("Below 3 Cent");
    for (const t of ["commercial", "industrial"]) {
      expect(sizeStepsFor(t).map((s) => s.key)).toEqual([
        "below-1000-sq-ft", "1000-sq-ft-to-2000-sq-ft", "2000-sq-ft-to-5000-sq-ft",
        "5000-sq-ft-to-10000-sq-ft", "above-10000-sq-ft",
      ]);
    }
    expect(sizeStepsFor("commercial")[1].label).toBe("1,000–2,000 Sq Ft");
    expect(sizeStepsFor("commercial")[4].label).toBe("Above 10,000 Sq Ft");
  });
  it("returns nothing for all types and coworking", () => {
    expect(sizeStepsFor("")).toEqual([]);
    expect(sizeStepsFor("coworking")).toEqual([]);
  });
});

describe("findSizeStep", () => {
  it("finds valid and rejects wrong-type keys", () => {
    expect(findSizeStep("plot", "below-3-cents")?.kind).toBe("cent");
    expect(findSizeStep("plot", "2-bhk")).toBeNull();
  });
});
