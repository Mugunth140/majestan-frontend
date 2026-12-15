import { industrialPowerLabel } from "./property-curation-two";
// Visibility of stacked sections on single-page property overviews.
// A section renders only when it has at least one data item — empty
// "coming soon" cards are never shown. Locality always renders (city map +
// context exist for every listing), so it is always included.

import {
  Bath,
  Box,
  Briefcase,
  Building2,
  Calendar,
  Car,
  Bike,
  Coffee,
  Compass,
  Droplets,
  Expand,
  Fence,
  Hash,
  IndianRupee,
  Info,
  Landmark,
  Layers,
  LayoutGrid,
  Map,
  Milestone,
  Monitor,
  Mountain,
  Maximize2,
  Plug,
  Presentation,
  Ruler,
  Snowflake,
  Sofa,
  Sprout,
  Tag,
  TreePine,
  Truck,
  Users,
  Waves,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { formatFurnishing } from "./property-format";
import { getPropertyFurnishingItems } from "./property-furnishing";
import {
  formatAreaSqft,
  getFloorPlanMeasurements,
  type FloorPlanMeasurement,
} from "./floor-plan-measurements";
import type { SeoProperty } from "./api/property-by-slug";
import { isRentListingType } from "./seo-urls";
import { generateRentFaqs } from "./rent-seo";

export type SingleSectionId = "amenities" | "floor-plan" | "locality" | "photos";

function amenityCount(property: SeoProperty): number {
  return (
    property.amenities?.length ||
    (property as unknown as { propertyAmenities?: unknown[] }).propertyAmenities?.length ||
    0
  );
}

function floorPlanImageCount(property: SeoProperty): number {
  const fromUnits = (property.units ?? []).filter((u) => !!u.floorPlanImageUrl).length;
  return (
    (property.floorPlanFiles?.length || 0) +
    (property.details?.floorPlanImages?.length || 0) +
    fromUnits
  );
}

function hasMeasureData(property: SeoProperty): boolean {
  const d = property.details;
  return !!(d?.areaSqft || d?.bedrooms || d?.bathrooms || d?.parking);
}

/** Land types call the floor plan a ground plan. */
export function isGroundPlanType(propertyType: string): boolean {
  return propertyType === "plot" || propertyType === "farmland";
}

export function getFloorPlanLabel(propertyType: string): string {
  if (isGroundPlanType(propertyType)) return "Ground Plan";
  if (propertyType === "industrial") return "Site Plan";
  return "Floor Plan";
}

/**
 * Workspace override for the amenities SEO description suffix, or null to
 * keep the default ("lifestyle features" fits homes, not workplaces).
 */
export function workspaceAmenitySuffix(propertyType: string): string | null {
  return propertyType === "commercial" ||
    propertyType === "industrial" ||
    propertyType === "coworking"
    ? "including parking, power backup, and workspace facilities."
    : null;
}

function hasFloorPlanData(property: SeoProperty): boolean {
  if (floorPlanImageCount(property) > 0) return true;
  if ((property.details?.roomDimensions?.length || 0) > 0) return true;
  // Land types show the plan section only when a plan is actually
  // presented — bare measurements never render a ground-plan card.
  if (isGroundPlanType(property.propertyType)) return false;
  return hasMeasureData(property);
}

/**
 * Card-side plan gate: list responses carry no CRM plan files, so only
 * detail plan images and unit plan images count. Measures alone never
 * qualify (mirrors the strict ground-plan rule on the detail page).
 */
export function hasGroundPlanData(
  details: LandDetails | null | undefined,
  units?: { floorPlanImageUrl?: string | null }[] | null
): boolean {
  const fromUnits = (units ?? []).filter((u) => !!u?.floorPlanImageUrl).length;
  return (details?.floorPlanImages?.length || 0) + fromUnits > 0;
}

export type LandSpecRow = {
  label: string;
  value: string;
  icon: LucideIcon;
};

type LandDetails = Partial<NonNullable<SeoProperty["details"]>>;

function trimStr(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

function nzNum(v: unknown): number | null {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return !isNaN(n) && n > 0 ? n : null;
}

function trimNum(n: number): string {
  return String(parseFloat(n.toFixed(2)));
}

/** "40" × "60" (stored unit-less, captured in feet) → "40 × 60 ft". */
function landDimension(d: LandDetails): string | null {
  const direct = trimStr((d as Record<string, unknown>).dimension);
  if (direct) return direct;
  const len = nzNum(d.plotLength);
  const wid = nzNum(d.plotWidth);
  if (len != null && wid != null) return `${trimNum(len)} × ${trimNum(wid)} ft`;
  return null;
}

/** areaSqft counts as cents only when explicitly stored in cents. */
function areaSqftInCents(d: LandDetails): number | null {
  return /cent/i.test(String(d.areaUnit ?? "")) ? nzNum(d.areaSqft) : null;
}

/**
 * Plot area with the stored unit honored: the Area Unit selector offers
 * Sq Ft, Sq M, Acres and Cents, so a stored "5.5" can mean cents —
 * never blindly print sq.ft.
 */
export function formatPlotArea(value: unknown, areaUnit?: string | null, canonicalUnit?: string | null): string | null {
  let n = nzNum(value);
  // Per-field metadata marks the new canonical-sqft contract. Without it,
  // retain the legacy interpretation of the stored numeric value and unit.
  const factors: Record<string, number> = { "Sq Ft": 1, "Sq M": 1 / 0.3048 ** 2, Cents: 435.6, Acres: 43560, Grounds: 2400 };
  if (n != null && canonicalUnit && factors[canonicalUnit]) {
    n = Number((n / factors[canonicalUnit]).toFixed(8));
    areaUnit = canonicalUnit;
  }
  if (n == null) return null;
  if (/cent/i.test(String(areaUnit ?? ""))) return `${trimNum(n)} cents`;
  if (/ground/i.test(String(areaUnit ?? ""))) return `${trimNum(n)} grounds`;
  if (/acre/i.test(String(areaUnit ?? ""))) return `${trimNum(n)} acres`;
  if (/^(sq\.?\s*m|sqm|m²|square\s*met)/i.test(String(areaUnit ?? "").trim())) return `${n.toLocaleString("en-IN")} sq.m`;
  return `${n.toLocaleString("en-IN")} sq.ft`;
}

function plotAreaRow(d: LandDetails): LandSpecRow | null {
  if (d.measurementUnits?.landArea) {
    const area = formatPlotArea(d.areaSqft, d.areaUnit, d.measurementUnits.landArea);
    return area ? { label: "Plot Area", value: area, icon: Maximize2 } : null;
  }
  const area = formatPlotArea(d.plotArea, d.areaUnit, d.measurementUnits?.plotArea);
  if (area != null) {
    return { label: "Plot Area", value: area, icon: Maximize2 };
  }
  const cents = nzNum(d.plotSizeCents) ?? areaSqftInCents(d);
  if (cents != null) {
    return { label: "Plot Area", value: `${trimNum(cents)} cents`, icon: Maximize2 };
  }
  return null;
}

function farmAreaRow(d: LandDetails): LandSpecRow | null {
  if (d.measurementUnits?.landArea) {
    const area = formatPlotArea(d.areaSqft, d.areaUnit, d.measurementUnits.landArea);
    return area ? { label: "Farm Area", value: area, icon: Maximize2 } : null;
  }
  // Preserve the chosen display unit while retaining cents for unit pricing.
  const area = d.areaUnit ? formatPlotArea(d.plotArea, d.areaUnit, d.measurementUnits?.plotArea) : null;
  if (area != null) return { label: "Farm Area", value: area, icon: Maximize2 };
  const cents = nzNum(d.plotSizeCents) ?? areaSqftInCents(d);
  if (cents != null) {
    return { label: "Farm Area", value: `${trimNum(cents)} cents`, icon: Maximize2 };
  }
  if (nzNum(d.plotArea) != null) {
    if (/acre/i.test(String(d.areaUnit ?? ""))) {
      return { label: "Farm Area", value: `${trimNum(Number(d.plotArea))} acres`, icon: Maximize2 };
    }
    return { label: "Farm Area", value: `${trimNum(Number(d.plotArea))} cents`, icon: Maximize2 };
  }
  return null;
}

function waterRow(d: LandDetails): LandSpecRow | null {
  const water = trimStr(d.waterSources) ?? trimStr(d.irrigation);
  if (!water) return null;
  return {
    label: trimStr(d.waterSources) ? "Water Sources" : "Irrigation",
    value: water,
    icon: Droplets,
  };
}

function boundaryOrOpenSides(d: LandDetails, boundaryLabel: string): LandSpecRow[] {
  if (d.boundaryWall) return [{ label: boundaryLabel, value: "Yes", icon: Fence }];
  const openSides = nzNum(d.openSides);
  if (openSides != null) return [{ label: "Open Sides", value: String(openSides), icon: Box }];
  return [];
}

/**
 * Plot-relevant rows in priority order. Only stored values appear —
 * building rows (beds/baths/parking/furnishing) are never included.
 */
export function getPlotSpecs(details: LandDetails | null | undefined): LandSpecRow[] {
  if (!details) return [];
  const d = details;
  const rows: (LandSpecRow | null)[] = [
    plotAreaRow(d),
    (() => {
      const dim = landDimension(d);
      return dim ? { label: "Dimension", value: dim, icon: Ruler } : null;
    })(),
    trimStr(d.propertyFacing)
      ? { label: "Facing", value: trimStr(d.propertyFacing) as string, icon: Compass }
      : null,
    trimStr(d.plotType)
      ? { label: "Plot Type", value: trimStr(d.plotType) as string, icon: Tag }
      : null,
    trimStr(d.zoning)
      ? { label: "Zoning", value: trimStr(d.zoning) as string, icon: Landmark }
      : null,
    trimStr(d.roadWidth)
      ? { label: "Road Width", value: trimStr(d.roadWidth) as string, icon: Milestone }
      : null,
    waterRow(d),
    ...boundaryOrOpenSides(d, "Boundary Wall"),
    trimStr(d.suitableFor)
      ? { label: "Suitable For", value: trimStr(d.suitableFor) as string, icon: Info }
      : null,
    trimStr(d.landType)
      ? { label: "Land Type", value: trimStr(d.landType) as string, icon: Map }
      : null,
  ];
  return rows.filter((r): r is LandSpecRow => r !== null);
}

/**
 * Farmland carries richer agronomy data: soil, water and crop suitability
 * take precedence; facing is the fallback when crop data is absent.
 */
export function getFarmlandSpecs(details: LandDetails | null | undefined): LandSpecRow[] {
  if (!details) return [];
  const d = details;
  const crop = trimStr(d.cropSuitability);
  const fence = trimStr(d.fencing);
  const rows: (LandSpecRow | null)[] = [
    farmAreaRow(d),
    waterRow(d),
    crop ? { label: "Crop Suitability", value: crop, icon: Sprout } : null,
    trimStr(d.soilType)
      ? { label: "Soil Type", value: trimStr(d.soilType) as string, icon: Layers }
      : null,
    trimStr(d.landType)
      ? { label: "Land Type", value: trimStr(d.landType) as string, icon: Map }
      : null,
    trimStr(d.topography)
      ? { label: "Topography", value: trimStr(d.topography) as string, icon: Mountain }
      : null,
    trimStr(d.existingPlantation)
      ? {
          label: "Existing Plantation",
          value: trimStr(d.existingPlantation) as string,
          icon: TreePine,
        }
      : null,
    ...(d.boundaryWall
      ? [{ label: "Fencing", value: "Yes", icon: Fence } as LandSpecRow]
      : fence
        ? [{ label: "Fencing", value: fence, icon: Fence } as LandSpecRow]
        : boundaryOrOpenSides(d, "Fencing")),
    trimStr(d.sfNumber)
      ? { label: "SF Number", value: trimStr(d.sfNumber) as string, icon: Hash }
      : null,
    nzNum(d.plotNos) != null
      ? { label: "Plot No", value: String(trimNum(Number(d.plotNos))), icon: Hash }
      : null,
    trimStr(d.plotType)
      ? { label: "Plot Type", value: trimStr(d.plotType) as string, icon: Tag }
      : null,
    trimStr(d.zoning)
      ? { label: "Zoning", value: trimStr(d.zoning) as string, icon: Landmark }
      : null,
    d.boreWell ? { label: "Bore Well", value: "Yes", icon: Waves } : null,
    d.storageTank ? { label: "Storage Tank", value: "Yes", icon: Waves } : null,
    !crop && trimStr(d.propertyFacing)
      ? { label: "Facing", value: trimStr(d.propertyFacing) as string, icon: Compass }
      : null,
    trimStr(d.roadWidth)
      ? { label: "Road Width", value: trimStr(d.roadWidth) as string, icon: Milestone }
      : null,
    trimStr(d.propertyAge)
      ? { label: "Property Age", value: trimStr(d.propertyAge) as string, icon: Calendar }
      : null,
    trimStr(d.suitableFor)
      ? { label: "Suitable For", value: trimStr(d.suitableFor) as string, icon: Info }
      : null,
  ];
  return rows.filter((r): r is LandSpecRow => r !== null);
}

function sqft(value: unknown): string | null {
  const n = nzNum(value);
  return n == null ? null : `${n.toLocaleString("en-IN")} sq.ft`;
}

function countRow(label: string, value: unknown, icon: LucideIcon): LandSpecRow | null {
  const n = nzNum(value);
  return n == null ? null : { label, value: String(trimNum(n)), icon };
}

/**
 * Office-relevant rows in priority order. Washrooms use the commercial
 * vocabulary (the wizard labels bathrooms "Washrooms" for offices).
 */
export function getCommercialSpecs(details: LandDetails | null | undefined): LandSpecRow[] {
  if (!details) return [];
  const d = details;
  const furnishing = formatFurnishing(d);
  const rows: (LandSpecRow | null)[] = [
    nzNum(d.superBuiltUpArea) != null
      ? { label: "Built-Up Area", value: sqft(d.superBuiltUpArea) as string, icon: Maximize2 }
      : nzNum(d.carpetArea) != null
        ? { label: "Carpet Area", value: sqft(d.carpetArea) as string, icon: Maximize2 }
        : nzNum(d.areaSqft) != null
          ? { label: "Built-Up Area", value: sqft(d.areaSqft) as string, icon: Maximize2 }
          : null,
    nzNum(d.bathrooms) != null
      ? { label: "Washrooms", value: String(d.bathrooms), icon: Bath }
      : null,
    d.floorsOccupied?.length
      ? { label: "Floors Occupied", value: d.floorsOccupied.join(", "), icon: Layers }
      : null,
    furnishing ? { label: "Furnishing", value: furnishing, icon: Sofa } : null,
    nzNum(d.totalFloors) != null
      ? { label: "Total Floors", value: String(d.totalFloors), icon: Building2 }
      : null,
    nzNum(d.parking) != null
      ? { label: "Parking", value: `${d.parking} Spaces`, icon: Car }
      : null,
    d.hasPantry ? { label: "Pantry", value: "Yes", icon: Coffee } : null,
    d.hasCentralAc ? { label: "Central AC", value: "Yes", icon: Snowflake } : null,
    d.powerBackup ? { label: "Power Backup", value: "Yes", icon: Zap } : null,
    trimStr(d.propertyAge)
      ? { label: "Property Age", value: trimStr(d.propertyAge) as string, icon: Calendar }
      : null,
  ];
  return rows.filter((r): r is LandSpecRow => r !== null);
}

/**
 * Shed-relevant rows in priority order: areas, ceiling and power first,
 * then access, vehicle parking and road connectivity.
 */
export function getIndustrialSpecs(details: LandDetails | null | undefined): LandSpecRow[] {
  if (!details) return [];
  const d = details;
  const rows: (LandSpecRow | null)[] = [
    nzNum(d.builtUpArea) != null
      ? { label: "Built-Up Area", value: sqft(d.builtUpArea) as string, icon: Maximize2 }
      : nzNum(d.areaSqft) != null
        ? { label: "Built-Up Area", value: sqft(d.areaSqft) as string, icon: Maximize2 }
        : null,
    industrialPowerLabel(d)
      ? { label: "Power Supply", value: industrialPowerLabel(d)!, icon: Plug }
      : null,
    nzNum(d.ceilingHeightFt) != null
      ? { label: "Ceiling Height", value: `${trimNum(Number(d.ceilingHeightFt))} ft`, icon: LayoutGrid }
      : null,
    d.heavyVehicleAccess
      ? { label: "Heavy Vehicle Access", value: "Yes", icon: Truck }
      : null,
    nzNum(d.coveredArea) != null
      ? { label: "Covered Area", value: sqft(d.coveredArea) as string, icon: Box }
      : null,
    nzNum(d.openArea) != null
      ? { label: "Open Area", value: sqft(d.openArea) as string, icon: Expand }
      : null,
    nzNum(d.plotArea) != null
      ? { label: "Plot Area", value: sqft(d.plotArea) as string, icon: Maximize2 }
      : null,
    trimStr(d.floorType)
      ? { label: "Floor Type", value: trimStr(d.floorType) as string, icon: Layers }
      : null,
    d.powerBackup ? { label: "Power Backup", value: "Yes", icon: Zap } : null,
    countRow("Truck Parking", d.truckParking, Truck),
    countRow("Car Parking", d.carParking, Car),
    countRow("Bike Parking", d.bikeParking, Bike),
    trimStr(d.roadWidth)
      ? { label: "Road Width", value: trimStr(d.roadWidth) as string, icon: Milestone }
      : null,
    nzNum(d.bathrooms) != null
      ? { label: "Washrooms", value: String(d.bathrooms), icon: Bath }
      : null,
  ];
  return rows.filter((r): r is LandSpecRow => r !== null);
}

/**
 * Seat-relevant rows in priority order: capacity and per-seat rent first,
 * then rooms, area, floor and facilities.
 */
export function getCoworkingSpecs(details: LandDetails | null | undefined): LandSpecRow[] {
  if (!details) return [];
  const d = details;
  const rows: (LandSpecRow | null)[] = [
    countRow("Seats", d.minSeats, Users),
    nzNum(d.rentPerSeat) != null
      ? { label: "Rent / Seat", value: `₹ ${Number(d.rentPerSeat).toLocaleString("en-IN")}`, icon: IndianRupee }
      : null,
    countRow("Private Cabins", d.privateCabins, Briefcase),
    countRow("Meeting Rooms", d.meetingRooms, Presentation),
    countRow("Workstations", d.availableWorkstations, Monitor),
    nzNum(d.carpetArea) != null
      ? { label: "Total Area", value: sqft(d.carpetArea) as string, icon: Maximize2 }
      : nzNum(d.areaSqft) != null
        ? { label: "Built-Up Area", value: sqft(d.areaSqft) as string, icon: Maximize2 }
        : null,
    trimStr(d.floorNumber)
      ? {
          label: "Floor",
          value:
            nzNum(d.totalFloors) != null
              ? `${trimStr(d.floorNumber)} of ${d.totalFloors}`
              : (trimStr(d.floorNumber) as string),
          icon: Layers,
        }
      : null,
    nzNum(d.parking) != null
      ? { label: "Parking", value: `${d.parking} Spaces`, icon: Car }
      : null,
    d.hasRestroom ? { label: "Restroom", value: "Yes", icon: Bath } : null,
    d.powerBackup ? { label: "Power Backup", value: "Yes", icon: Zap } : null,
    nzNum(d.bathrooms) != null
      ? { label: "Washrooms", value: String(d.bathrooms), icon: Bath }
      : null,
  ];
  return rows.filter((r): r is LandSpecRow => r !== null);
}

/**
 * Key-measurement cards per property type (shared by the floor/site-plan
 * sub-page and the overview teaser). Residential keeps the BHK layout;
 * workspace types get their own decision-relevant four.
 */
export function getTypeMeasurements(
  details: LandDetails | null | undefined,
  propertyType: string
): FloorPlanMeasurement[] {
  if (propertyType === "commercial") {
    const area = nzNum(details?.superBuiltUpArea) ?? nzNum(details?.carpetArea) ?? nzNum(details?.areaSqft);
    const floors = details?.floorsOccupied?.length
      ? details.floorsOccupied.join(", ")
      : nzNum(details?.totalFloors) != null
        ? String(details?.totalFloors)
        : "—";
    return [
      { label: "Total Area", value: area != null ? `${area.toLocaleString("en-IN")} sq.ft` : "—", icon: Maximize2 },
      { label: "Washrooms", value: details?.bathrooms ? `${details.bathrooms} Washrooms` : "—", icon: Bath },
      { label: "Parking", value: details?.parking ? `${details.parking} Spaces` : "—", icon: Car },
      { label: "Floors", value: floors, icon: Layers },
    ];
  }
  if (propertyType === "industrial") {
    return [
      { label: "Built-Up Area", value: formatAreaSqft(details?.builtUpArea ?? details?.areaSqft ?? null), icon: Maximize2 },
      { label: "Covered Area", value: formatAreaSqft(details?.coveredArea ?? null), icon: Box },
      { label: "Open Area", value: formatAreaSqft(details?.openArea ?? null), icon: Expand },
      {
        label: "Power Supply",
        value: industrialPowerLabel(details) ?? "—",
        icon: Plug,
      },
    ];
  }
  if (propertyType === "coworking") {
    return [
      { label: "Seats", value: nzNum(details?.minSeats) != null ? String(details?.minSeats) : "—", icon: Users },
      { label: "Private Cabins", value: nzNum(details?.privateCabins) != null ? String(details?.privateCabins) : "—", icon: Briefcase },
      { label: "Meeting Rooms", value: nzNum(details?.meetingRooms) != null ? String(details?.meetingRooms) : "—", icon: Presentation },
      {
        label: "Total Area",
        value: formatAreaSqft(details?.carpetArea ?? details?.areaSqft ?? null),
        icon: Maximize2,
      },
    ];
  }
  return getFloorPlanMeasurements(
    details as Parameters<typeof getFloorPlanMeasurements>[0]
  );
}

/**
 * Land price-per-unit: per cent when cents are known (plotSizeCents is
 * authoritative; areaSqft counts only when explicitly stored in cents).
 * Null when unknown — the caller falls back to per-sqft.
 */
export function getLandPricePerUnit(
  price: string,
  details: LandDetails | null | undefined,
  propertyType: string
): string | null {
  if (propertyType !== "plot" && propertyType !== "farmland") return null;
  const priceNum = parseFloat(price);
  if (!Number.isFinite(priceNum) || priceNum <= 0) return null;
  const d = details as unknown as Record<string, unknown> | null | undefined;
  const units = d?.measurementUnits as Record<string, string> | undefined;
  const factors: Record<string, number> = { "Sq Ft": 1, "Sq M": 1 / 0.3048 ** 2, Cents: 435.6, Acres: 43560, Grounds: 2400 };
  const labels: Record<string, string> = { "Sq Ft": "sqft", "Sq M": "sqm", Cents: "cent", Acres: "acre", Grounds: "ground" };
  // New CRM records store searchable area in sqft and retain the chosen rate
  // basis separately. Older records retain their existing per-cent fallback.
  if (units?.pricePerSqft && factors[units.pricePerSqft]) {
    const rawArea = nzNum(d?.areaSqft);
    const baseFactor = factors[String(d?.areaUnit || "Sq Ft")];
    if (rawArea && baseFactor) return `₹ ${(priceNum / (rawArea * baseFactor) * factors[units.pricePerSqft]).toLocaleString("en-IN", { maximumFractionDigits: 2 })}/${labels[units.pricePerSqft]}`;
    // Once canonical land area is recorded, a cleared area must not revive
    // an older plot-size value as the price denominator.
    if (units.landArea) return null;
  }
  const cents =
    nzNum(d?.plotSizeCents) ??
    (/cent/i.test(String(d?.areaUnit ?? "")) ? nzNum((d as Record<string, unknown>)?.areaSqft) : null);
  if (cents == null) return null;
  return `₹ ${Math.round(priceNum / cents).toLocaleString("en-IN")}/cent`;
}

export function getVisibleSingleSections(property: SeoProperty): SingleSectionId[] {
  const faqsFor = (section: string) =>
    (property.faqs || []).filter((f) => f.section === section);
  const out: SingleSectionId[] = [];
  if (amenityCount(property) > 0 || getPropertyFurnishingItems(property).length > 0 || faqsFor("amenities").length > 0) {
    out.push("amenities");
  }
  if (hasFloorPlanData(property) || faqsFor("floor-plan").length > 0) {
    out.push("floor-plan");
  }
  out.push("locality");
  if ((property.images?.length || 0) > 0 || faqsFor("photos").length > 0) {
    out.push("photos");
  }
  return out;
}

const FAQ_SECTION_ORDER = ["overview", "amenities", "floor-plan", "locality", "photos"];

/**
 * FAQs for the single FAQ block on a single-page overview. Rent listings have
 * no section sub-pages, so the FAQs of their visible sections are merged in
 * after the overview FAQs (renumbered so the block keeps section order).
 * Data-built FAQs fill topics the hand-written ones leave out.
 * Other single-page types keep overview FAQs only.
 */
export function getSinglePageFaqs(property: SeoProperty): NonNullable<SeoProperty["faqs"]> {
  const faqs = property.faqs || [];
  if (!isRentListingType(property.listingType)) {
    return faqs.filter((f) => f.section === "overview");
  }
  const shown = new Set<string>(["overview", ...getVisibleSingleSections(property)]);
  // Data-built FAQs (rent, deposit, furnishing…) follow the hand-written
  // ones and only cover topics those leave out.
  return [...faqs, ...generateRentFaqs(property)]
    .filter((f) => shown.has(f.section))
    .sort(
      (a, b) =>
        FAQ_SECTION_ORDER.indexOf(a.section) - FAQ_SECTION_ORDER.indexOf(b.section) ||
        a.sortOrder - b.sortOrder,
    )
    .map((f, i) => ({ ...f, sortOrder: i }));
}
