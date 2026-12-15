"use client";

import { pgRentBasis } from "@/lib/pg-accommodation";
import { getCoworkingSeatRent } from "@/lib/property-curation-two";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { MapPin, X, Phone, Sparkles, Grid3X3, MapPinned, Images, Share2, Check, BadgeCheck } from "lucide-react";
import { ListingImage } from "@/components/site/listing/ListingImage";
import { ListingConditionBadge } from "@/components/site/listing/ListingConditionBadge";
import listingCardStyles from "@/components/site/listing/listing-card.module.css";
import { getPlaceholderImage } from "@/lib/placeholder-images";
import { searchProperties, type PropertySearchItem } from "@/lib/api";
import {
  getCommercialSpecs,
  getCoworkingSpecs,
  getFloorPlanLabel,
  getIndustrialSpecs,
  hasGroundPlanData,
} from "@/lib/property-sections";
import { WishlistButton } from "@/components/site/wishlist/WishlistButton";
import { emi } from "@/lib/emi";
import { inventoryAvailability } from "@/lib/inventory-availability";
import { PropertyEnquiryActions, type EnquiryPropertyRef } from "@/components/site/property/PropertyEnquiryActions";
import {
  PROPERTY_TYPES,
  buildPseoSlug,
  buildResaleSlug,
  toLocationSlug,
  BEDROOM_PROPERTY_TYPE_SLUGS,
  type PropertyTypeSlug,
} from "@/lib/seo-urls";
import { findSizeStep, resaleBhkBedrooms, resaleSizeStep } from "@/lib/resale-steps";
import { PropertySearchFilters, type FilterValues } from "./PropertySearchFilters";
import type { ListingAdapter } from "./listing-adapter";
import { formatLocationLine } from "@/lib/location-display";
import { ProjectListingCard } from "@/components/projects/ProjectListingCard";

const PROPERTY_DETAIL_SUFFIX: Record<string, string> = {
  apartment:          "ap",
  villa:              "v",
  individual_portion: "ip",
  portion:            "pn",
  "independent-house":"ip",
  plot:               "p",
  farmland:           "fl",
  commercial:         "cs",
  "commercial-space": "cs",
  industrial:         "in",
  "industrial-space": "in",
  coworking:          "cw",
};

const SORT_OPTIONS = [
  { value: "", label: "Sort By" },
  { value: "low_to_high", label: "Price: Low to High" },
  { value: "high_to_low", label: "Price: High to Low" },
  { value: "Area_low_to_high", label: "Area: Small to Large" },
  { value: "Area_high_to_low", label: "Area: Large to Small" },
];

function getDetailPath(item: PropertySearchItem & { canonicalSlug?: string }): string {
  if (item.canonicalSlug) return `/${item.canonicalSlug}`;

  const slug = item.slug_url?.trim() || (typeof item.slug === "string" ? item.slug.trim() : "");

  if (slug) return `/${slug}`;

  // Fallback if no slug
  const suffix = PROPERTY_DETAIL_SUFFIX[item.propertyType] ?? "ap";
  return `/${item.propertyType}-${item.id}-${suffix}${item.id}`;
}

function getPhotoUrl(item: any): string | null {
  // The legacy noproperty.* asset is an error-state illustration ("didn't go
  // as planned") — never render it as a listing photo. Treat it as missing
  // so cards fall back cleanly. Prefers the primary image, then the first
  // usable one, so one poisoned entry doesn't hide real photos.
  const isUsable = (url: unknown): url is string => {
    if (typeof url !== "string") return false;
    const t = url.trim();
    return t !== "" && !/noproperty\.(png|webp)$/i.test(t);
  };
  const pickFrom = (images: any[]): string | null => {
    const ordered = [...images].sort(
      (a: any, b: any) => Number(b?.isPrimary ?? false) - Number(a?.isPrimary ?? false),
    );
    for (const img of ordered) {
      if (isUsable(img?.imageUrl)) return (img.imageUrl as string).trim();
    }
    return null;
  };
  // Support new unified schema
  if (item.images && item.images.length > 0) {
    const found = pickFrom(item.images);
    if (found) return found;
  }
  if (item.propertyImages && item.propertyImages.length > 0) {
    const found = pickFrom(item.propertyImages);
    if (found) return found;
  }

  // Support legacy
  const photo = item.photo1;
  if (!isUsable(photo)) return null;
  return photo.trim();
}

function nzNum(v: unknown): number | null {
  const n = typeof v === "string" ? parseFloat(v) : typeof v === "number" ? v : NaN;
  return !isNaN(n) && n > 0 ? n : null;
}

function fmtArea(v: unknown): string | null {
  const n = nzNum(v);
  return n == null ? null : `${n.toLocaleString("en-IN")} sq.ft`;
}

function getDetails(item: PropertySearchItem): Record<string, any> {
  const raw = (item as any).__propertyDetails__ ?? (item as any).propertyDetails ?? (item as any).details ?? {};
  return typeof raw === "object" && raw !== null ? raw : {};
}

function getArea(item: PropertySearchItem): string | null {
  const d = getDetails(item);
  return (
    fmtArea(d.carpetArea) ??
    fmtArea(d.superBuiltUpArea) ??
    fmtArea(d.areaSqft) ??
    fmtArea((item as any).sq_ft) ??
    fmtArea((item as any).build_up_area) ??
    fmtArea((item as any).buildup_area) ??
    (nzNum((item as any).cents) != null ? `${(item as any).cents} cents` : null) ??
    (nzNum((item as any).acres) != null ? `${(item as any).acres} acres` : null)
  );
}

function getFacing(item: PropertySearchItem): string | null {
  const d = getDetails(item);
  return d.propertyFacing ?? item.facing ?? item.facing_direction ?? null;
}

function getFloor(item: PropertySearchItem): string | null {
  const d = getDetails(item);
  if (d.floorNumber == null || String(d.floorNumber).trim() === "") return null;
  return d.totalFloors ? `${d.floorNumber} of ${d.totalFloors}` : `${d.floorNumber}`;
}

function getAge(item: PropertySearchItem): string | null {
  const d = getDetails(item);
  return d.propertyAge ?? (item as any).property_age ?? (item as any).ageofproperty ?? (item as any).age_of_property ?? null;
}

// Security deposit is a Rent-only, property-level (not details) field.
// Returns null for Sell listings or when no deposit is stored.
function getRentSecurityDeposit(item: PropertySearchItem): string | null {
  if (!isRentListing(item.posttype)) return null;
  const raw = (item as any).securityDeposit;
  if (raw == null) return null;
  const text = String(raw).trim();
  if (text === "") return null;
  if (/^\d+(\.\d+)?$/.test(text)) {
    const n = Number(text);
    if (!Number.isFinite(n) || n <= 0) return null;
    return formatPrice(n);
  }
  return text;
}

// Pricing-row ribbon: only the canonical condition vocabulary gets a badge;
// anything else stays unlabeled rather than printing junk on the card.
function getConditionBadge(item: PropertySearchItem): string | null {
  const d = getDetails(item);
  const raw =
    trimStr(d.propertyCondition) ??
    trimStr((item as any).propertyCondition) ??
    trimStr((item as any).property_condition);
  if (!raw) return null;
  const low = raw.toLowerCase();
  if (low === "resale" || low === "new" || low === "under construction") return raw.toUpperCase();
  return null;
}

function getParking(item: PropertySearchItem): string | null {
  const d = getDetails(item);
  const n = nzNum(d.parking);
  if (n != null) return `${n}`;
  if (d.guestParking) return "Guest Parking";
  return null;
}

// "2026-10-02" → "Oct 2026" for the photo overlay.
function fmtMonthYear(v: unknown): string | null {
  if (typeof v !== "string" || !v.trim()) return null;
  const dt = new Date(v);
  if (isNaN(dt.getTime())) return null;
  const mon = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][dt.getMonth()];
  return `${mon} ${dt.getFullYear()}`;
}

function getAvailableFromLabel(item: PropertySearchItem): string | null {
  const d = getDetails(item);
  // possessionStatus enum wins over date arithmetic when present
  const status = typeof (item as any).possessionStatus === "string"
    ? (item as any).possessionStatus.trim().toLowerCase()
    : "";
  if (status === "ready_to_move") {
    const raw = d.availableFrom ?? (item as any).availableFrom ?? (item as any).available_from;
    const label = fmtMonthYear(raw);
    return label ? `Ready to Move · Since ${label}` : "Ready to Move";
  }
  if (status === "under_construction") {
    const raw = d.availableFrom ?? (item as any).availableFrom ?? (item as any).available_from;
    const label = fmtMonthYear(raw);
    return label ? `Under Construction · Launching ${label}` : "Under Construction";
  }
  // No status or unrecognised — fall back to date comparison
  const raw = d.availableFrom ?? (item as any).availableFrom ?? (item as any).available_from;
  const label = fmtMonthYear(raw);
  if (!label || typeof raw !== "string" || !raw.trim()) return null;
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const target = raw.trim().slice(0, 10);
  return today < target ? `Under Construction · Launching ${label}` : `Ready to Move · Since ${label}`;
}

function getTypeLabel(item: PropertySearchItem): string | null {
  const raw = Object.values(PROPERTY_TYPES).find((p) => p.apiValue === item.propertyType)?.label
    ?? (typeof item.propertyType === "string" ? item.propertyType : "");
  const pretty = raw.replace(/_/g, " ").replace(/\s+/g, " ").trim();
  if (!pretty) return null;
  const titled = pretty.charAt(0).toUpperCase() + pretty.slice(1);
  return titled.length > 3 && titled.endsWith("s") ? titled.slice(0, -1) : titled;
}

function getAreaCell(item: PropertySearchItem): { label: string; value: string } | null {
  const d = getDetails(item);
  if (item.propertyType === "plot") {
    // Cents-only: sqft plotArea never shows on plot cards. Generic Area
    // (kept for plots) falls back under the Plot Area label — never
    // "Built-Up Area".
    const cents = fmtTrimmedNum(d.plotSizeCents);
    if (cents != null) return { label: "Plot Area", value: `${cents} cents` };
    const generic = fmtArea(d.areaSqft);
    if (generic != null) return { label: "Plot Area", value: generic };
    return null;
  }
  if (item.propertyType === "farmland") {
    // Farm Area is always quoted in cents, never sq.ft. plotSizeCents is
    // authoritative; otherwise Total Plot Area carries the cent figure
    // (Acres honored when explicitly chosen as the area unit).
    const cents = fmtTrimmedNum(d.plotSizeCents);
    if (cents != null) return { label: "Farm Area", value: `${cents} cents` };
    if (nzNum(d.plotArea) != null) {
      if (/acre/i.test(String(d.areaUnit ?? ""))) return { label: "Farm Area", value: `${fmtTrimmedNum(d.plotArea)} acres` };
      return { label: "Farm Area", value: `${fmtTrimmedNum(d.plotArea)} cents` };
    }
  }
  if (nzNum(d.superBuiltUpArea) != null) return { label: "Built-Up Area", value: fmtArea(d.superBuiltUpArea)! };
  if (nzNum(d.areaSqft) != null) return { label: "Built-Up Area", value: fmtArea(d.areaSqft)! };
  if (nzNum(d.carpetArea) != null) return { label: "Carpet Area", value: fmtArea(d.carpetArea)! };
  if (nzNum((item as any).cents) != null) return { label: "Plot Area", value: `${(item as any).cents} cents` };
  if (nzNum((item as any).acres) != null) return { label: "Plot Area", value: `${(item as any).acres} acres` };
  return null;
}

function trimNum(n: number): string {
  return String(parseFloat(n.toFixed(2)));
}

// Display a DB decimal without trailing zeros: "4.0000" → "4", "3.50" → "3.5".
function fmtTrimmedNum(v: unknown): string | null {
  if (typeof v !== "string" && typeof v !== "number") return null;
  const n = parseFloat(String(v));
  if (isNaN(n)) return null;
  return String(n);
}

function trimStr(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

// Plot dimensions: explicit "Dimension" field first, else L × W from the
// plotLength / plotWidth numbers (stored unit-less, captured in feet).
function getLandDimension(d: Record<string, any>): string | null {
  const direct = trimStr(d.dimension);
  if (direct) return direct;
  const len = nzNum(d.plotLength);
  const wid = nzNum(d.plotWidth);
  if (len != null && wid != null) return `${trimNum(len)} × ${trimNum(wid)} ft`;
  return null;
}

function formatPrice(value: string | number | undefined | null): string {
  if (!value) return "Price on Request";
  const num = Number(value);
  if (isNaN(num)) return String(value);
  if (num === 0) return "Price on Request";
  if (num >= 10000000) return `₹ ${trimNum(num / 10000000)} Cr`;
  if (num >= 100000) return `₹ ${trimNum(num / 100000)} Lakh`;
  return `₹ ${num.toLocaleString("en-IN")}`;
}

function isReraVerified(item: PropertySearchItem): boolean {
  const v = (item as any).reraNumber;
  if (typeof v !== "string") return false;
  const t = v.trim().toLowerCase();
  return t !== "" && t !== "not applicable" && t !== "n/a" && t !== "na" && t !== "none" && t !== "-";
}

  function getLocationLabel(item: PropertySearchItem): string {
    return formatLocationLine({
      sublocation: item.sublocation,
      city: item.city,
    });
  }

function getPricePerSqft(item: PropertySearchItem, priceDisplay: string): string | null {
  if (item.propertyType === "coworking" || (item.propertyType === "pg_service_apartment" && pgRentBasis(getDetails(item).curationDetails?.pgDetails)) || priceDisplay.includes("-")) return null;
  const rawPrice = item.posttype === "Sell" ? (item as any).expectedsaleprice : (item as any).monthly_rent;
  const price = nzNum(rawPrice);
  if (price == null) return null;
  const d = getDetails(item);
  if (item.propertyType === "plot" || item.propertyType === "farmland") {
    // Land is priced per cent, never per sqft. plotSizeCents is authoritative;
    // areaSqft counts only when explicitly stored in cents.
    const cents =
      nzNum(d.plotSizeCents) ??
      (/cent/i.test(String(d.areaUnit ?? "")) ? nzNum(d.areaSqft) : null);
    if (cents == null) return null;
    return `₹ ${Math.round(price / cents).toLocaleString("en-IN")}/cent`;
  }
  const area = nzNum(d.builtUpArea);
  if (area == null) return null;
  return `₹ ${Math.round(price / area).toLocaleString("en-IN")}/sqft`;
}

export type CardSpecCell = { label: string; value: React.ReactNode };

/**
 * Spec table cells per property type. Apartments, villas, individual
 * houses and `other` keep the generic cells; land keeps its curated cells
 * (capped at 4); commercial/industrial/coworking reuse the detail-page
 * spec helpers (first 4 rows = the sidebar picks).
 */
export function getCardSpecCells(item: PropertySearchItem): CardSpecCell[] {
  const specCells: CardSpecCell[] = [];
  const d = getDetails(item);
  const areaCell = getAreaCell(item);
  const facing = getFacing(item);

  if (item.propertyType === "plot") {
    // Plot buyers decide on size, orientation, dimensions, type and legal
    // clarity — plus boundary/open-sides which signal development readiness.
    // Details-only reads: no legacy item-level fallbacks on land cards.
    if (areaCell) specCells.push({ label: areaCell.label, value: areaCell.value });
    const plotFacing = trimStr(d.propertyFacing);
    if (plotFacing) specCells.push({ label: "Facing", value: plotFacing });
    const dimension = getLandDimension(d);
    if (dimension) specCells.push({ label: "Dimension", value: dimension });
    const plotType = trimStr(d.plotType);
    if (plotType) specCells.push({ label: "Plot Type", value: plotType });
    // Approvals lives on the property row, not details — read both shapes.
    const approvals = trimStr(d.approvals) ?? trimStr((item as any).approvals);
    if (approvals) specCells.push({ label: "Approvals", value: approvals });
    // No possession fallback: the photo strip already shows availability,
    // and a move-in date is noise on a land card.
    if (d.boundaryWall) specCells.push({ label: "Boundary Wall", value: "Yes" });
    else {
      const openSides = nzNum(d.openSides);
      if (openSides != null) specCells.push({ label: "Open Sides", value: String(openSides) });
    }
    return specCells.slice(0, 4);
  }

  if (item.propertyType === "farmland") {
    // Farmland carries richer agronomy data: soil, water and crop suitability
    // take precedence; facing is the fallback when crop data is absent.
    if (areaCell) specCells.push({ label: areaCell.label, value: areaCell.value });
    const water = trimStr(d.waterSources) ?? trimStr(d.irrigation);
    if (water) specCells.push({ label: trimStr(d.waterSources) ? "Water Sources" : "Irrigation", value: water });
    const crop = trimStr(d.cropSuitability);
    if (crop) specCells.push({ label: "Crop Suitability", value: crop });
    else if (facing) specCells.push({ label: "Facing", value: facing });
    if (d.boundaryWall) specCells.push({ label: "Fencing", value: "Yes" });
    const age = getAge(item);
    if (age) specCells.push({ label: "Property Age", value: age });
    return specCells.slice(0, 4);
  }

  if (item.propertyType === "commercial") {
    // Rent commercials skip Property Age (deposit takes its attention).
    // Floors Occupied is off cards entirely (detail page keeps it).
    const isRent = isRentListing(item.posttype);
    const cells: CardSpecCell[] = getCommercialSpecs(d)
      .filter((c) => c.label !== "Floors Occupied")
      .filter((c) => !(isRent && c.label === "Property Age"))
      .slice(0, 4);
    const deposit = getRentSecurityDeposit(item);
    if (deposit) cells.push({ label: "Security Deposit", value: deposit });
    return cells;
  }

  if (item.propertyType === "industrial") {
    const cells: CardSpecCell[] = getIndustrialSpecs(d)
      .filter((c) => c.label !== "Covered Area")
      .slice(0, 4);
    const deposit = getRentSecurityDeposit(item);
    if (deposit) cells.push({ label: "Security Deposit", value: deposit });
    return cells;
  }

  if (item.propertyType === "coworking") {
    return getCoworkingSpecs(d).slice(0, 4);
  }

  const unitSpec = (() => {
    const meta = item as unknown as {
      isProject?: boolean;
      ranges?: { unitsCount?: number; bhk?: string[] };
    };
    if (meta.isProject && (meta.ranges?.unitsCount ?? 0) >= 2) {
      const bhk = meta.ranges?.bhk;
      if (bhk && bhk.length > 0) return `${bhk.join(", ")} BHK`;
      return `${meta.ranges?.unitsCount} Plans`;
    }
    if (item.units && item.units.length >= 2) return `${item.units.length} Plans`;
    if (item.unittype) return item.unittype;
    return null;
  })();
  if (unitSpec) specCells.push({ label: "BHK", value: unitSpec });
  if (areaCell) specCells.push({ label: areaCell.label, value: areaCell.value });
  if (facing) specCells.push({ label: "Facing", value: facing });
  const age = getAge(item);
  if (age) specCells.push({ label: "Property Age", value: age });
  return specCells;
}

export type CardSectionLink = { href: string; label: string; icon: React.ReactNode };

/**
 * Section links per property type. Non-land types link all four sections
 * (plan label follows the detail page: Floor/Site/Ground Plan). Land hides
 * Amenities (list responses carry no amenity data) and shows the plan link
 * only when plan data exists — mirroring the detail-page visibility gate.
 */
/** Rent listings are one page: section links jump to anchors on it. */
export function getCardSectionHref(item: PropertySearchItem, detailPath: string, section: string): string {
  return isRentListing(item.posttype) ? `${detailPath}#${section}` : `${detailPath}/${section}`;
}

export function getCardSectionLinks(item: PropertySearchItem, detailPath: string): CardSectionLink[] {
  const href = (section: string) => getCardSectionHref(item, detailPath, section);
  const links: CardSectionLink[] = [
    { href: href("amenities"), label: "Amenities", icon: <Sparkles className="w-3.5! h-3.5!" /> },
    { href: href("floor-plan"), label: getFloorPlanLabel(item.propertyType), icon: <Grid3X3 className="w-3.5! h-3.5!" /> },
    { href: href("locality"), label: "Locality", icon: <MapPinned className="w-3.5! h-3.5!" /> },
    { href: href("photos"), label: "Photos", icon: <Images className="w-3.5! h-3.5!" /> },
  ];
  const isLandCard = item.propertyType === "plot" || item.propertyType === "farmland";
  if (!isLandCard) return links;
  const d = getDetails(item);
  const showPlan = hasGroundPlanData(
    d,
    item.units as { floorPlanImageUrl?: string | null }[] | undefined
  );
  return links.filter((link) => {
    if (link.label === "Amenities") return false;
    if (link.href === href("floor-plan")) return showPlan;
    return true;
  });
}

/** Rent listings quote periodic prices — cards suffix them like detail pages do. */
export function isRentListing(posttype: unknown): boolean {
  return (
    typeof posttype === "string" && posttype.trim() !== "" && posttype.toLowerCase() !== "sell"
  );
}

// priority: the first card's photo is usually the LCP element, so it loads
// eagerly with high fetch priority instead of lazily.
export function PropertyListingCard({ item, priority = false }: { item: PropertySearchItem; priority?: boolean }) {
  const router = useRouter();
  const detailPath = getDetailPath(item);
  const photosPath = getCardSectionHref(item, detailPath, "photos");
  const locationLabel = getLocationLabel(item);
  const reraVerified = isReraVerified(item);
  const conditionBadge = isRentListing(item.posttype) ? null : getConditionBadge(item);
  const sectionLinks = getCardSectionLinks(item, detailPath);
  const specCells = getCardSpecCells(item);

  const pgBasis = item.propertyType === "pg_service_apartment" ? pgRentBasis(getDetails(item).curationDetails?.pgDetails) : null;
  const seatRent = item.propertyType === "coworking" ? getCoworkingSeatRent(getDetails(item)) : null;
  const priceDisplay = (() => {
    if (seatRent != null) return formatPrice(seatRent);
    if ((item as any).isProject && (item as any).ranges && (item as any).ranges.unitsCount >= 2) {
      const min = (item as any).ranges.minPrice;
      const max = (item as any).ranges.maxPrice;
      if (min != null && max != null && min !== max) return `${formatPrice(min)} - ${formatPrice(max)}`;
      if (min != null) return formatPrice(min);
    } else if (item.units && item.units.length >= 2) {
      const prices = item.units.map((u) => Number(u.price)).filter((p) => !isNaN(p) && p > 0);
      if (prices.length >= 2) {
        const min = Math.min(...prices);
        const max = Math.max(...prices);
        if (min !== max) return `${formatPrice(min)} - ${formatPrice(max)}`;
      }
    }
    return formatPrice(item.posttype === "Sell" ? item.expectedsaleprice : item.monthly_rent);
  })();

  // EMI floor for outright-buy listings only — same 7.25% / 20y basis as
  // project cards. Rent listings never show it.
  const emiStarts = (() => {
    if (typeof item.posttype !== "string" || item.posttype.toLowerCase() !== "sell") return null;
    let floor: number | null = null;
    if (item.units && item.units.length > 0) {
      const prices = item.units.map((u) => Number(u.price)).filter((p) => !isNaN(p) && p > 0);
      if (prices.length > 0) floor = Math.min(...prices);
    }
    if (floor == null) {
      const p = nzNum((item as any).expectedsaleprice);
      if (p != null && p > 0) floor = p;
    }
    return floor != null && floor > 0 ? emi(floor, 7.25, 20) : null;
  })();

  const [copied, setCopied] = useState(false);
  // External open signal for the enquiry dialog. The backend resolves the
  // property by id and ignores client code/slug, so only id is authoritative.
  const [enquireToken, setEnquireToken] = useState<number | null>(null);
  const enquiryRef: EnquiryPropertyRef = {
    id: item.id,
    propertyCode:
      (item as any).propertyCode ?? (item as any).property_code ??
      item.apartment_code ?? item.villa_code ?? null,
    slug:
      item.slug_url ?? (typeof (item as any).slug === "string" ? (item as any).slug : null),
    title: item.propertyname ?? "Property",
    propertyType: item.propertyType,
    listingType: item.posttype ?? "",
    status: item.status,
    city: item.city ?? item.sublocation ?? "",
  };

  // Photo with a cached per-type placeholder underneath: instant meaningful
  // paint, progressive swap when the real photo decodes, placeholder settle
  // on missing/failed photos (incl. the legacy noproperty.* asset, which
  // getPhotoUrl already filters out).
  const photoUrl = getPhotoUrl(item);
  const placeholderUrl = getPlaceholderImage({ propertyType: item.propertyType });

  const handleShare = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const url = `${window.location.origin}${detailPath}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.propertyname, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* user dismissed */
    }
  };

  return (
    <div className="relative! bg-white! rounded-2xl! border! border-[#e6ebf2]! hover:border-[#cfd9ea]! hover:shadow-[0_24px_48px_-28px_rgba(22,69,191,0.35)]! transition-[box-shadow,border-color]! duration-300! ease-out-quint! flex! flex-col! lg:flex-row! overflow-hidden! min-w-0! group!">

      {/* Image — compact landscape on mobile, with the original
          300px square retained on desktop. */}
      <div className="relative! w-full! aspect-[4/3]! sm:aspect-video! lg:aspect-square! lg:w-[300px]! lg:self-start! shrink-0! overflow-hidden! bg-gray-100!">
        <Link href={photosPath} aria-label={`View photos of ${item.propertyname || "property"}`} className="absolute! inset-0!">
          <ListingImage
            src={photoUrl}
            placeholderSrc={placeholderUrl}
            alt={item.propertyname || "Property"}
            className="w-full! h-full! object-cover! group-hover:scale-105! transition-transform! duration-700! ease-out!"
            eager={priority}
          />
        </Link>
        {/* RERA verified badge — left on mobile, right on desktop */}
        {reraVerified && (
          <span className="absolute! top-3! left-3! lg:left-auto! lg:right-3! z-10! inline-flex! items-center! gap-0.5! bg-white! backdrop-blur-sm! text-[#1645bf]! text-[12px]! font-bold! px-1! pr-1.5! py-0.5! rounded-full! shadow-md!">
          <BadgeCheck className="w-6! h-6! fill-[#2563eb]! text-white! stroke-2!"/>
            RERA
          </span>
        )}
        {/* Available-from strip — slim black-to-transparent gradient over the
            bottom 10% of the photo so the date reads on any image. */}
        {(() => {
            const availableFrom = getAvailableFromLabel(item);
            return availableFrom ? (
              <div className="absolute! inset-x-0! bottom-0! h-[10%]! min-h-[34px]! flex! items-end! justify-center! pb-1.5! bg-gradient-to-t! from-black/85! via-black/40! to-transparent! pointer-events-none!">
                <span className="text-[11px]! font-semibold! tracking-wide! text-white! drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]!">
                  {availableFrom}
                </span>
              </div>
            ) : null;
          })()}
      </div>

      {/* Content — clicking anywhere here goes to the overview page.
          Interactive children (wishlist/share/links/actions) stop propagation. */}
      <div
        className="p-4! lg:px-5! lg:py-3! flex! flex-col! flex-1! min-w-0! justify-center! cursor-pointer!"
        onClick={() => router.push(detailPath)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.target as HTMLElement).tagName !== "A" && (e.target as HTMLElement).tagName !== "BUTTON") {
            router.push(detailPath);
          }
        }}
        role="link"
        tabIndex={0}
        aria-label={`View details of ${item.propertyname || "property"}`}
      >

        {/* On mobile the condition badge sits beside the title; social controls overlay the photo. */}
        <div className="flex! items-start! gap-2! min-w-0!">
          <div className="min-w-0! flex-1!">
            <Link href={detailPath} onClick={(e) => e.stopPropagation()} className="no-underline!">
              <h3 className="m-0! text-lg! font-semibold! tracking-[-0.02em]! text-[#0a0f1c]! line-clamp-2! lg:line-clamp-1! leading-snug! hover:text-[#1645bf]! transition-colors! duration-150!">
                {item.propertyname}
              </h3>
            </Link>
            <p className="flex! items-center! gap-1.5! mt-1! text-[13px]! text-[#465066]! min-w-0!">
              <MapPin className="w-3.5! h-3.5! text-gray-500! shrink-0!" />
              <span className="truncate!">{locationLabel}</span>
            </p>
          </div>
          <ListingConditionBadge label={conditionBadge} className="max-w-none! shrink-0! self-start! lg:hidden!" />
          <div className="absolute! top-3! right-3! z-10! flex! items-center! gap-2! lg:static! lg:z-auto! lg:gap-0!" onClick={(event) => event.stopPropagation()}>
            <WishlistButton propertyId={item.id} propertyType={item.propertyType} className="inline-flex! items-center! justify-center! min-w-[44px]! min-h-[44px]! bg-white/95! shadow-sm! lg:min-w-0! lg:min-h-0! lg:bg-transparent! lg:shadow-none! focus-visible:outline-2! focus-visible:outline-[#1645bf]! focus-visible:outline-offset-2!" />
            <button
              type="button"
              onClick={handleShare}
              aria-label="Share this property"
              className="inline-flex! items-center! justify-center! min-w-[44px]! min-h-[44px]! p-2! bg-white/95! shadow-sm! rounded-full! text-gray-400! hover:text-[#1645bf]! hover:bg-[#eef4ff]! transition-colors! cursor-pointer! shrink-0! lg:min-w-0! lg:min-h-0! lg:bg-transparent! lg:shadow-none! focus-visible:outline-2! focus-visible:outline-[#1645bf]! focus-visible:outline-offset-2!"
            >
              {copied ? <Check className="w-4! h-4! text-green-600!" /> : <Share2 className="w-4! h-4!" />}
            </button>
          </div>
        </div>

        {/* Price — dotted divider above, directly under title/location for prominence */}
        <div className={`mt-3! border-t! border-[#e6ebf2]! pt-3! flex! flex-wrap! items-end! gap-x-4! lg:gap-x-10! gap-y-3! leading-none! ${emiStarts ? "justify-around! lg:justify-start!" : ""}`}>
          <div className="flex! flex-col! gap-1! min-w-0! shrink-0!">
            <span className="text-xl! lg:text-2xl! font-semibold! tracking-[-0.025em]! text-[#0a0f1c]!">
              {priceDisplay}
              {isRentListing(item.posttype) && (
                <span className="text-[13px]! font-medium! text-gray-500!">{pgBasis ? ` /${pgBasis}/mo` : seatRent == null ? " /mo" : " /seat/mo"}</span>
              )}
            </span>
            {(() => {
              const perSqft = getPricePerSqft(item, priceDisplay);
              return perSqft ? (
                <span className="text-[13px]! font-medium! text-[#465066]!">{perSqft}</span>
              ) : null;
            })()}
          </div>
          {emiStarts ? (
            <div className="flex! flex-col! items-end! lg:items-start! text-right! lg:text-left! gap-1! shrink-0!">
              <span className="text-[11px]! font-medium! uppercase! tracking-wide! text-gray-500!">EMI from</span>
              <span className="text-[15px]! font-semibold! text-[#0a0f1c]! tabular-nums!">
                ₹{Math.round(emiStarts).toLocaleString("en-IN")}/mo
              </span>
            </div>
          ) : null}
          <div className={`${listingCardStyles.badgeSlot} ml-auto! shrink-0! self-center! hidden! lg:flex!`}>
            <ListingConditionBadge label={conditionBadge} />
          </div>
        </div>

        {/* Scrollable specifications on mobile; four columns on desktop. */}
        {specCells.length > 0 && (
          <dl className={listingCardStyles.specs} tabIndex={0} aria-label="Property specifications">
            {specCells.map((cell) => (
              <div key={cell.label} className={listingCardStyles.spec}>
                <dt className="m-0! text-[11px]! font-medium! uppercase! tracking-wide! text-gray-500!">{cell.label}</dt>
                <dd className={`${listingCardStyles.specValue} m-0! text-sm! font-semibold! text-[#0a0f1c]! break-words! leading-snug! mt-1!`}>{cell.value}</dd>
              </div>
            ))}
          </dl>
        )}

        {/* Section links — separated by the spec table's bottom dotted line */}
        <div
          className="hidden! lg:flex! flex-wrap! items-center! justify-center! gap-x-7! gap-y-2! mt-3!"
          onClick={(e) => e.stopPropagation()}
        >
          {sectionLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="section-navigation-link flex! items-center! gap-1.5! text-[12px]! font-medium! text-[#465066]! hover:text-[#1645bf]! transition-colors! no-underline! group/link!"
            >
              <span className="text-gray-400! group-hover/link:text-[#1645bf]! transition-colors!">
                {link.icon}
              </span>
              {link.label}
            </Link>
          ))}
        </div>

        {/* Actions */}
        <div
          className="mt-4! lg:mt-3! flex! flex-row! gap-2.5!"
          onClick={(e) => e.stopPropagation()}
        >
          <Link
            href={detailPath}
            className="hidden! lg:flex! flex-1! items-center! justify-center! px-4! py-2.5! rounded-xl! text-sm! font-semibold! text-[#0a0f1c]! bg-white! border! border-[#cfd6e2]! hover:border-[#2563eb]! hover:bg-[#eef4ff]! hover:text-[#1645bf]! active:scale-[0.98]! transition-[border-color,background-color,color,transform]! duration-150! ease-out-quint! no-underline! focus-visible:outline-2! focus-visible:outline-[#1645bf]! focus-visible:outline-offset-2!"
          >
            View Details
          </Link>
          <button
            type="button"
            onClick={() => {
              if (inventoryAvailability(item.status)) router.push(detailPath);
              else setEnquireToken(Date.now());
            }}
            className="flex! flex-1! items-center! justify-center! gap-2! min-h-[44px]! lg:min-h-0! px-4! py-2.5! rounded-xl! text-sm! font-semibold! text-white! bg-[linear-gradient(115deg,#2563eb,#1645bf)]! shadow-[0_8px_20px_-8px_rgba(37,99,235,0.6)]! hover:brightness-110! active:scale-[0.98]! transition-[filter,transform]! duration-150! ease-out-quint! cursor-pointer! focus-visible:outline-2! focus-visible:outline-[#1645bf]! focus-visible:outline-offset-2!"
          >
            <Phone className="w-4! h-4!" />
            Enquire
          </button>
          <PropertyEnquiryActions
            property={enquiryRef}
            hideTriggers
            externalOpen={enquireToken != null ? { intent: "enquire", token: enquireToken } : null}
          />
        </div>
      </div>
    </div>
  );
}


const typeSlugOf = (apiType: string): PropertyTypeSlug =>
  (Object.entries(PROPERTY_TYPES).find(([, d]) => d.apiValue === apiType)?.[0] as PropertyTypeSlug | undefined) ||
  "apartments";

/** Resale BHK step for a bedrooms filter ("4+"/"5+" fall in "4-bhk" = 4 and above). */
function bhkStepFor(apiType: string, bedrooms: string): string {
  const n = parseInt(bedrooms, 10);
  const key = n >= 4 ? "4-bhk" : n >= 1 && /^\d+$/.test(bedrooms) ? `${n}-bhk` : "";
  return key && findSizeStep(apiType, key) ? key : "";
}

/** Construction status values the site-api accepts, with their labels. */
const POSSESSION_LABELS: Record<string, string> = { ready_to_move: "Ready to move", under_construction: "Under construction" };
export function createPropertyAdapter(init: {
  initialListingType: "Sell" | "Rent";
  initialPropertyType: string;
  initialCity: string;
  initialLocality?: string;
  initialBedrooms?: number;
  /** Set on `…-for-resale-in-…` pages: the slug pins the resale condition. */
  initialCondition?: "Resale";
  /** Non-BHK size step from a resale slug (BHK steps arrive as initialBedrooms). */
  initialSizeStep?: string;
  /** Rent road hub: every fetch keeps the road; its label names the place. */
  initialRoad?: string;
  initialRoadLabel?: string;
  /** Rent use hub (office, shop, showroom, warehouse): every fetch keeps it. */
  initialUse?: string;
}): ListingAdapter<FilterValues, PropertySearchItem> {
  const isResale = init.initialCondition === "Resale";
  // The resale slug's own step (BHK steps arrive as initialBedrooms).
  const slugStep = isResale
    ? init.initialSizeStep || (init.initialBedrooms ? `${init.initialBedrooms}-bhk` : undefined)
    : undefined;
  // Whole-city is always "" — the URL city ("coimbatore"), the context city
  // ("Coimbatore") and "" used to coexist, and the case-sensitive compare
  // turned "All of Coimbatore" into a /…-in-coimbatore-coimbatore 404.
  const citySlug = toLocationSlug(init.initialCity);
  const normalizeLocation = (location: string | undefined): string =>
    !location || toLocationSlug(location) === citySlug ? "" : location;
  const cityLabel = init.initialCity
    .split(/[-\s]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  const locationLabelOf = (location: string): string => {
    const loc = normalizeLocation(location);
    return loc
      ? loc.replace(/-/g, " ").split(" ").filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ")
      : init.initialRoadLabel || cityLabel;
  };
  // Hub pins hold while the page's own axes (type, place, rent/sale) stay put.
  const onHubPage = (filters: FilterValues) =>
    filters.listingType === init.initialListingType &&
    filters.propertyType === init.initialPropertyType &&
    toLocationSlug(normalizeLocation(filters.location)) === toLocationSlug(normalizeLocation(init.initialLocality));
  const resetFilters: FilterValues = {
    keyword: "", propertyType: init.initialPropertyType, listingType: init.initialListingType, location: "",
    minPrice: "", maxPrice: "", minArea: "", maxArea: "", bedrooms: "", facing: "", furnishing: "", propertyAge: "",
    // Resale pages reset to the type + city resale page, never off resale.
    propertyCondition: isResale ? "Resale" : "", possession: "", sizeStep: ""
  };

  return {
    limit: 12,
    sortOptions: SORT_OPTIONS,
    resetFilters,

    fetchItems: async ({ filters, sort, page }) => {
      return searchProperties({
        // Resale pages never mix in projects; nor do road and use hubs.
        includeProjects: !isResale && !((init.initialRoad || init.initialUse) && onHubPage(filters)),
        city: init.initialCity,
        listingType: filters.listingType,
        propertyType: filters.propertyType,
        location: normalizeLocation(filters.location) || undefined,
        propertyName: filters.keyword,
        minPrice: filters.minPrice,
        maxPrice: filters.maxPrice,
        minArea: filters.minArea,
        maxArea: filters.maxArea,
        bedrooms: filters.bedrooms,
        facing: filters.facing,
        furnishing: filters.furnishing,
        propertyAge: filters.propertyAge,
        propertyCondition: filters.listingType === "Sell" ? filters.propertyCondition : undefined,
        possession: filters.listingType === "Sell" ? filters.possession : undefined,
        sizeStep: filters.sizeStep || undefined,
        road: init.initialRoad && onHubPage(filters) ? init.initialRoad : undefined,
        use: init.initialUse && onHubPage(filters) ? init.initialUse : undefined,
        sort,
        page,
        limit: 12,
      });
    },

    getItemKey: (item) => `${item.listingKind ?? "property"}:${item.id}`,

    renderCard: (item, index) => item.listingKind === "project" && item.project
      ? <ProjectListingCard key={`project:${item.id}`} item={item.project} priority={index === 0} />
      : <PropertyListingCard key={`property:${item.id}`} item={item} priority={index === 0} />,
    adAudience: (filters) => (filters.listingType === "Rent" ? "rent" : "buy"),

    renderFilters: ({ values, onChange, onReset }) => (
      <PropertySearchFilters
        values={values}
        onChange={onChange}
        onReset={onReset}
      />
    ),

    renderActiveChips: (filters, onChange) => {
      const FURNISHING_LABELS: Record<string, string> = { furnished: "Furnished", semi: "Semi-Furnished", unfurnished: "Unfurnished" };
      const AGE_LABELS: Record<string, string> = { new: "New", "1-5": "1–5 Years", "5-10": "5–10 Years", "10+": "10+ Years" };
      const sizeStepLabel = filters.sizeStep ? findSizeStep(filters.propertyType, filters.sizeStep)?.label : undefined;
      if (!(filters.keyword || filters.minPrice || filters.maxPrice || filters.minArea || filters.maxArea || filters.bedrooms || filters.facing || filters.furnishing || filters.propertyAge || filters.propertyCondition || (filters.listingType === "Sell" && filters.possession) || sizeStepLabel)) return null;
      return (
        <div className="bg-white! rounded-2xl! shadow-sm! border! border-gray-200/60! p-5!">
          <h3 className="text-[11px]! font-bold! text-gray-500! uppercase! tracking-wider! mb-2!">Active Filters</h3>
          <div className="flex! flex-wrap! gap-1.5!">
            {filters.listingType === "Sell" && filters.propertyCondition && (
              <button type="button" aria-label={`Clear ${filters.propertyCondition.toLowerCase()} property filter`}
                onClick={() => onChange({ ...filters, propertyCondition: "" })}
                className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold! cursor-pointer!">
                {filters.propertyCondition} properties<X className="w-3! h-3!" aria-hidden="true" />
              </button>
            )}
            {filters.listingType === "Sell" && POSSESSION_LABELS[filters.possession] && (
              <button type="button" aria-label={`Clear ${POSSESSION_LABELS[filters.possession].toLowerCase()} filter`}
                onClick={() => onChange({ ...filters, possession: "" })}
                className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold! cursor-pointer!">
                {POSSESSION_LABELS[filters.possession]}<X className="w-3! h-3!" aria-hidden="true" />
              </button>
            )}
            {sizeStepLabel && (
              <button type="button" aria-label={`Clear ${sizeStepLabel} filter`}
                onClick={() => onChange({ ...filters, sizeStep: "" })}
                className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold! cursor-pointer!">
                {sizeStepLabel}<X className="w-3! h-3!" aria-hidden="true" />
              </button>
            )}
            {filters.keyword && (
              <span className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold!">
                &ldquo;{filters.keyword}&rdquo;
                <X className="w-3! h-3! cursor-pointer! hover:text-red-500! transition-colors!" onClick={() => onChange({...filters, keyword: ""})} />
              </span>
            )}
            {(filters.minPrice || filters.maxPrice) && (
              <span className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold!">
                Price: {filters.minPrice ? `₹${Number(filters.minPrice)/100000}L+` : '0'} to {filters.maxPrice ? `₹${Number(filters.maxPrice)/100000}L` : 'Any'}
                <X className="w-3! h-3! cursor-pointer! hover:text-red-500! transition-colors!" onClick={() => onChange({...filters, minPrice: "", maxPrice: ""})} />
              </span>
            )}
            {(filters.minArea || filters.maxArea) && (
              <span className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold!">
                Area: {filters.minArea || "0"} to {filters.maxArea || "Any"} sq.ft
                <X className="w-3! h-3! cursor-pointer! hover:text-red-500! transition-colors!" onClick={() => onChange({...filters, minArea: "", maxArea: ""})} />
              </span>
            )}
            {filters.bedrooms && (
              <span className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold!">
                {filters.bedrooms} BHK
                <X className="w-3! h-3! cursor-pointer! hover:text-red-500! transition-colors!" onClick={() => onChange({...filters, bedrooms: ""})} />
              </span>
            )}
            {filters.facing && (
              <span className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold!">
                Facing: {filters.facing}
                <X className="w-3! h-3! cursor-pointer! hover:text-red-500! transition-colors!" onClick={() => onChange({...filters, facing: ""})} />
              </span>
            )}
            {filters.furnishing && (
              <span className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold!">
                {FURNISHING_LABELS[filters.furnishing] ?? filters.furnishing}
                <X className="w-3! h-3! cursor-pointer! hover:text-red-500! transition-colors!" onClick={() => onChange({...filters, furnishing: ""})} />
              </span>
            )}
            {filters.propertyAge && (
              <span className="inline-flex! items-center! gap-1.5! bg-[#1645bf]/10! text-[#1645bf]! px-2.5! py-1! rounded-md! text-xs! font-bold!">
                Age: {AGE_LABELS[filters.propertyAge] ?? filters.propertyAge}
                <X className="w-3! h-3! cursor-pointer! hover:text-red-500! transition-colors!" onClick={() => onChange({...filters, propertyAge: ""})} />
              </span>
            )}
          </div>
        </div>
      );
    },

    buildTitle: (filters) => {
      const propertyTypeLabel = Object.values(PROPERTY_TYPES).find(p => p.apiValue === filters.propertyType)?.label || filters.propertyType;
      const listingTypeLabel = filters.listingType === "Rent" ? "Rent" : "Sale";
      const locationLabel = locationLabelOf(filters.location);
      return `${propertyTypeLabel} in ${locationLabel} for ${listingTypeLabel}`;
    },

    buildBreadcrumbs: (filters) => {
      if (isResale) {
        // Home › {Type} for resale in {City} › {Locality} › {Size}; last crumb unlinked.
        const typeSlug = typeSlugOf(filters.propertyType);
        const locality = normalizeLocation(filters.location);
        const sizeLabel = slugStep ? findSizeStep(filters.propertyType, slugStep)?.label : undefined;
        const crumbs: { label: string; href?: string }[] = [
          { label: `${PROPERTY_TYPES[typeSlug].label} for resale in ${cityLabel}`, href: `/${buildResaleSlug(typeSlug, init.initialCity)}` },
        ];
        if (locality) crumbs.push({ label: locationLabelOf(locality), href: `/${buildResaleSlug(typeSlug, init.initialCity, locality)}` });
        if (sizeLabel) crumbs.push({ label: sizeLabel });
        const last = crumbs[crumbs.length - 1];
        crumbs[crumbs.length - 1] = { label: last.label };
        return crumbs;
      }
      const propertyTypeLabel =
        Object.values(PROPERTY_TYPES).find((p) => p.apiValue === filters.propertyType)?.label ||
        filters.propertyType;
      const listingTypeLabel = filters.listingType === "Rent" ? "For Rent" : "For Sale";
      const locationLabel = locationLabelOf(filters.location);

      // Find the URL slug for the property type (e.g. "apartment" → "apartments")
      const ptSlug =
        (Object.entries(PROPERTY_TYPES).find(
          ([, data]) => data.apiValue === filters.propertyType
        )?.[0] as PropertyTypeSlug | undefined) || "apartments";

      // Parent breadcrumb points to the city-level PSEO page
      const parentSlug = buildPseoSlug(
        filters.listingType as "Sell" | "Rent",
        ptSlug,
        init.initialCity
      );

      return [
        { label: listingTypeLabel, href: `/${parentSlug}` },
        { label: propertyTypeLabel, href: `/${parentSlug}` },
        { label: locationLabel },
      ];
    },

    mapCity: (filters) => normalizeLocation(filters.location) || init.initialCity,
    mapLocality: () => init.initialLocality,

    emptyTitle: "No properties found",
    emptyHint: (filters) => {
      const locationLabel = locationLabelOf(filters.location);
      return `We couldn't find any properties matching your current criteria in ${locationLabel}. Try adjusting your filters or exploring a different area.`;
    },

    syncUrl: ({ filters, sort, pathname }) => {
      const params = new URLSearchParams();
      if (filters.keyword) params.set("keyword", filters.keyword);
      if (filters.minPrice) params.set("minPrice", filters.minPrice);
      if (filters.maxPrice) params.set("maxPrice", filters.maxPrice);
      if (filters.minArea) params.set("minArea", filters.minArea);
      if (filters.maxArea) params.set("maxArea", filters.maxArea);
      if (filters.facing) params.set("facing", filters.facing);
      if (filters.furnishing) params.set("furnishing", filters.furnishing);
      if (filters.propertyAge) params.set("propertyAge", filters.propertyAge);
      if (filters.listingType === "Sell" && ["New", "Resale"].includes(filters.propertyCondition)) params.set("propertyCondition", filters.propertyCondition);
      if (filters.listingType === "Sell" && POSSESSION_LABELS[filters.possession]) params.set("possession", filters.possession);
      if (sort) params.set("sort", sort);

      // Resale pages: condition and size live in the slug, never the query,
      // so a reload reproduces what is on screen.
      const typeSlug = typeSlugOf(filters.propertyType);
      if (isResale && filters.listingType === "Sell" && typeSlug !== "coworking") {
        const locality = normalizeLocation(filters.location) || undefined;
        let url: string;
        if (filters.propertyCondition === "Resale") {
          params.delete("propertyCondition");
          const step =
            (filters.sizeStep && findSizeStep(filters.propertyType, filters.sizeStep) ? filters.sizeStep : "") ||
            bhkStepFor(filters.propertyType, filters.bedrooms);
          url = "/" + buildResaleSlug(typeSlug, init.initialCity, locality, step || undefined);
        } else {
          // Resale cleared or "New": the matching sale page. A BHK count
          // becomes the sale slug's prefix; other size steps are dropped.
          // "4+" is the resale 4-bhk step: the sale slug's 4-bhk prefix.
          const n = /^\d+$/.test(filters.bedrooms) ? Number(filters.bedrooms) : filters.bedrooms === "4+" ? 4 : undefined;
          const inSlug = !!n && BEDROOM_PROPERTY_TYPE_SLUGS.includes(typeSlug);
          if (filters.bedrooms && !inSlug) params.set("bedrooms", filters.bedrooms);
          url = "/" + buildPseoSlug("Sell", typeSlug, init.initialCity, locality, inSlug ? n : undefined);
        }
        const qs = params.toString();
        return qs ? `${url}?${qs}` : url;
      }

      // Check if any PSEO-defining axis changed (listingType, propertyType, or
      // location). If so, navigate to the new canonical PSEO URL.
      const newLocality = normalizeLocation(filters.location);
      const currentLocality = normalizeLocation(init.initialLocality);

      if (
        filters.listingType !== init.initialListingType ||
        filters.propertyType !== init.initialPropertyType ||
        toLocationSlug(newLocality) !== toLocationSlug(currentLocality)
      ) {
        // Find the URL slug for the property type
        const ptSlug =
          (Object.entries(PROPERTY_TYPES).find(
            ([, data]) => data.apiValue === filters.propertyType
          )?.[0] as PropertyTypeSlug | undefined) || "apartments";

        // Only include bedrooms in the URL if this is a BHK-supporting type
        // and bedrooms is set. Bedrooms as a user filter appends as a query param.
        const url =
          "/" +
          buildPseoSlug(
            filters.listingType as "Sell" | "Rent",
            ptSlug,
            init.initialCity,
            newLocality || undefined
          );

        // If the user also has a bedrooms filter set, keep it as a query param
        // (not in the PSEO slug) since it wasn't part of the base PSEO definition.
        if (filters.bedrooms) params.set("bedrooms", filters.bedrooms);

        const queryString = params.toString();
        return queryString ? `${url}?${queryString}` : url;
      } else {
        // Only location/listingType/propertyType unchanged — keep current pathname,
        // append bedrooms as query param if set (it's a user filter here)
        if (filters.bedrooms) params.set("bedrooms", filters.bedrooms);
        const queryString = params.toString();
        return queryString ? `${pathname}?${queryString}` : pathname;
      }
    },

    filtersFromParams: (searchParams) => ({
      keyword: searchParams.get("keyword") || "",
      propertyType: init.initialPropertyType,
      listingType: init.initialListingType,
      location: normalizeLocation(searchParams.get("location") || init.initialLocality),
      minPrice: searchParams.get("minPrice") || "",
      maxPrice: searchParams.get("maxPrice") || "",
      minArea: searchParams.get("minArea") || "",
      maxArea: searchParams.get("maxArea") || "",
      // A resale slug with a size step wins over ?bedrooms= (server seed does the same).
      bedrooms: isResale && slugStep
        ? (init.initialBedrooms ? resaleBhkBedrooms(init.initialBedrooms) : "")
        : searchParams.get("bedrooms") || (init.initialBedrooms ? String(init.initialBedrooms) : ""),
      facing: searchParams.get("facing") || "",
      furnishing: searchParams.get("furnishing") || "",
      propertyAge: searchParams.get("propertyAge") || "",
      propertyCondition: isResale ? "Resale" : init.initialListingType === "Sell" && ["New", "Resale"].includes(searchParams.get("propertyCondition") || "") ? searchParams.get("propertyCondition")! : "",
      possession: init.initialListingType === "Sell" && POSSESSION_LABELS[searchParams.get("possession") || ""] ? searchParams.get("possession")! : "",
      sizeStep: resaleSizeStep(init.initialPropertyType, isResale, slugStep, searchParams.get("sizeStep")),
    }),
  };
}
