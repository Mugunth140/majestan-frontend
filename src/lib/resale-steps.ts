// Resale size steps. Mirrors majestan-backend
// src/modules/properties/resale-filters.ts (keys, kinds, labels) minus SQL helpers.

export type SizeStep = {
  key: string;
  kind: "bhk" | "acre" | "cent" | "sqft";
  label: string;
};

const BHK_TYPES = ["apartment", "villa", "individual_portion", "portion", "farm_house"];

const fmt = (n: number) => n.toLocaleString("en-US");

function rangeSteps(
  kind: SizeStep["kind"],
  bounds: number[],
  slug: (n: number) => string,
  unitLabel: string,
  numLabel: (n: number) => string
): SizeStep[] {
  const steps: SizeStep[] = [
    { key: `below-${slug(bounds[0])}`, kind, label: `Below ${numLabel(bounds[0])} ${unitLabel}` },
  ];
  for (let i = 0; i < bounds.length - 1; i++) {
    const a = bounds[i];
    const b = bounds[i + 1];
    steps.push({ key: `${slug(a)}-to-${slug(b)}`, kind, label: `${numLabel(a)}–${numLabel(b)} ${unitLabel}` });
  }
  const last = bounds[bounds.length - 1];
  steps.push({ key: `above-${slug(last)}`, kind, label: `Above ${numLabel(last)} ${unitLabel}` });
  return steps;
}

const BHK_STEPS: SizeStep[] = [1, 2, 3, 4].map((n) => ({
  key: `${n}-bhk`,
  kind: "bhk" as const,
  label: `${n} BHK`,
}));
const ACRE_STEPS = rangeSteps("acre", [1, 2, 5, 10], (n) => `${n}-acre${n === 1 ? "" : "s"}`, "Acre", String);
const CENT_STEPS = rangeSteps("cent", [3, 5, 10], (n) => `${n}-cents`, "Cent", String);
const SQFT_STEPS = rangeSteps("sqft", [1000, 2000, 5000, 10000], (n) => `${n}-sq-ft`, "Sq Ft", fmt);

export function sizeStepsFor(apiType: string): SizeStep[] {
  if (BHK_TYPES.includes(apiType)) return BHK_STEPS;
  if (apiType === "farmland") return ACRE_STEPS;
  if (apiType === "plot") return CENT_STEPS;
  if (apiType === "commercial" || apiType === "industrial") return SQFT_STEPS;
  return [];
}

/**
 * Bedrooms filter for a resale BHK step: "4-bhk" means 4 and above, which the
 * search API reads as "4+" (a bare "4" is an exact match).
 */
export function resaleBhkBedrooms(bedrooms: number): string {
  return bedrooms >= 4 ? "4+" : String(bedrooms);
}

export function findSizeStep(apiType: string, key: string): SizeStep | null {
  return sizeStepsFor(apiType).find((s) => s.key === key) ?? null;
}

/**
 * Size step a listing is filtered by. Only resale pages use steps. A slug
 * step (any kind) wins over `?sizeStep=`; BHK steps travel as bedrooms, so
 * they yield "". Without a slug step, a query step valid for the type is used.
 */
export function resaleSizeStep(
  apiType: string,
  isResale: boolean,
  slugStep: string | undefined,
  queryStep: string | null | undefined
): string {
  if (!isResale) return "";
  if (slugStep) {
    const step = findSizeStep(apiType, slugStep);
    return step && step.kind !== "bhk" ? step.key : "";
  }
  return queryStep && findSizeStep(apiType, queryStep) ? queryStep : "";
}
