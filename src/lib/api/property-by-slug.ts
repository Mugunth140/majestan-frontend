import { INVENTORY_TAG, listingCodeTags } from "@/lib/public-cache-tags";
import type { PropertyCurationDetails } from "@/lib/property-curation-two";
import { sanitizePublicAreas } from "@/lib/seo-quality";
import { withoutStreetAddress } from "@/lib/location-display";
import {getSeo,withSeo} from '@/lib/seo-engine';
import { cache } from "react";
import { API_BASE_URL } from "@/lib/api";

type ApiEnvelope<T> = {
  success: boolean;
  data: T;
};

export type SeoPropertyDetails = {
  curationDetails?: PropertyCurationDetails | null;
  measurementUnits?: Record<string, string> | null;
  plotFacing?: string | null;
  hasGroundFloor?: boolean | null;
  numberOfPortions?: number | null;
  fundedBy?: string | null;
  specialPurpose?: string | null;
  containerAccess?: string | null;
  laborRooms?: number | null;
  toilets?: number | null;
  boreWellCount?: number | null;
  plotBoundaries?: { direction: string; length: number | null; unit: string }[] | null;
  bedrooms: number;
  bathrooms: number;
  areaSqft: string;
  parking: number;
  // Nullable since the unknown-preserving backend change: NULL means never
  // specified (row hides); TRUE/FALSE are explicit choices.
  furnished: boolean | null;
  // propertyDetails.furnishingStatus from the API (DB `furnishing_status`):
  // BARESHELL / SEMI FURNISHED / FULLY FURNISHED / UNFURNISHED. Absent from
  // older payloads, so optional — display falls back to the `furnished` flag.
  furnishingStatus?: string | null;
  // property_details.floor_number/total_floors, already carried by the
  // payload. Optional: rows predate the fields.
  floorNumber?: string | null;
  totalFloors?: number | null;
  // propertyDetails.propertyFacing from the API (DB `property_facing`). Absent
  // from older payloads, so optional — rows hide when it is missing.
  propertyFacing?: string | null;
  // Land fields (DB `property_details` plot/farmland columns). Only stored
  // for land listings — rows hide when absent.
  plotArea?: string | null;
  plotSizeCents?: string | null;
  areaUnit?: string | null;
  plotLength?: string | number | null;
  plotWidth?: string | number | null;
  plotNos?: number | null;
  dimension?: string | null;
  openSides?: number | null;
  boundaryWall?: boolean | null;
  roadWidth?: string | null;
  suitableFor?: string | null;
  plotType?: string | null;
  zoning?: string | null;
  approvals?: string | null;
  landType?: string | null;
  topography?: string | null;
  soilType?: string | null;
  irrigation?: string | null;
  fencing?: string | null;
  cropSuitability?: string | null;
  existingPlantation?: string | null;
  boreWell?: boolean | null;
  storageTank?: boolean | null;
  waterSources?: string | null;
  // Commercial / industrial / coworking fields (DB `property_details`
  // columns). Only stored for those types — rows hide when absent.
  superBuiltUpArea?: string | null;
  carpetArea?: string | null;
  builtUpArea?: string | null;
  coveredArea?: string | null;
  openArea?: string | null;
  ceilingHeightFt?: string | null;
  floorType?: string | null;
  powerSupplyHp?: string | null;
  heavyVehicleAccess?: boolean | null;
  truckParking?: number | null;
  carParking?: number | null;
  bikeParking?: number | null;
  hasPantry?: boolean | null;
  hasCentralAc?: boolean | null;
  powerBackup?: boolean | null;
  minSeats?: number | null;
  rentPerSeat?: string | number | null;
  privateCabins?: number | null;
  meetingRooms?: number | null;
  availableWorkstations?: number | null;
  hasRestroom?: boolean | null;
  floorsOccupied?: string[] | null;
  // Industrial connectivity (DB `property_details` columns). Display-only:
  // no site inputs exist, rows hide when absent.
  nearestHighway?: string | null;
  nearestRailway?: string | null;
  nearestPort?: string | null;
  nearestAirport?: string | null;
  labourAvailability?: string | null;
  truckTrailerAccess?: boolean | null;
  craneAvailable?: boolean | null;
  sfNumber?: string | null;
  propertyUse?: string | null;
  propertyAge?: string | null;
  // Additional public specifications already returned by the CRM-backed detail endpoint.
  balconies?: number | null;
  parkingType?: string | null;
  floorFacing?: string | null;
  possessionStatus?: string | null;
  waterSupply?: string | null;
  guestParking?: boolean | null;
  udsArea?: string | null;
  unitNumber?: string | null;
  unitType?: string | null;
  numberOfFlats?: number | null;
  towerNos?: number | null;
  poojaRoom?: boolean | null;
  studyRoom?: boolean | null;
  architecturalStyle?: string | null;
  availablePortion?: string | null;
  amenities?: string | null;
  outdoorSpaces?: string | null;
  utilitiesProvided?: string | null;
  neighborhoodHighlights?: string | null;
  communityFacilities?: string | null;
  buildingType?: string | null;
  numberOfBays?: number | null;
  numberOfCabins?: number | null;
  fireSafety?: boolean | null;
  loadingBays?: number | null;
  warehouseRacks?: number | null;
  workerFacilities?: string | null;
  powerSupply2?: string | null;
  powerSupply3?: string | null;
  ownershipProofVerified?: string | null;
  buildingApprovalCert?: string | null;
  pollutionClearance?: string | null;
  blueprintLayout?: string | null;
  otherLegalClearance?: string | null;
  otherLegalDetails?: string | null;
  publicTransportAccess?: string | null;
  truckTrailerCount?: number | null;
  advanceRent?: string | null;
  leaseTerm?: string | null;
  incrementalRent?: string | null;
  electricityCharges?: string | null;
  highSpeedWifi?: boolean | null;
  airConditioning?: boolean | null;
  cctvSurveillance?: boolean | null;
  elevatorAccess?: boolean | null;
  securityStaff?: boolean | null;
  furnitureProvided?: string | null;
  accessibility?: string | null;
  roomDimensions?: { name: string; dimensions: string }[];
  floorPlanImages?: { title: string; imageUrl: string; imageKey: string }[];
} | null;

export type SeoPropertyImage = {
  titleText?: string;
  caption?: string;
  altText?: string;
  id: number;
  imageUrl: string;
  imageKey: string;
  isPrimary: boolean;
  createdAt: string;
};

type SeoPageData = {
  title?: string;
  description?: string;
  h1?: string;
  og_title?: string;
  og_description?: string;
  og_image?: string;
  robots?: string;
};

export type SeoPropertyAmenity = {
  id: number;
  amenity: {
    id: number;
    name: string;
    icon?: string;
  } | null;
};

export type SeoPropertyUnit = {
  id: number;
  title: string | null;
  unitType: string;
  sizeSqft?: string | null;
  price?: string | null;
  floorPlanImageUrl?: string | null;
  floorPlanImageKey?: string | null;
};

export type SeoPropertyFurnishing = {
  id: number;
  furnishingItem: {
    id: number;
    name: string;
    icon?: string | null;
  } | null;
};

export type SeoPropertyFloorPlanFile = {
  id?: number;
  title: string | null;
  imageUrl: string;
  imageKey: string;
};

export type SeoPropertyFaq = {
  id: number;
  question: string;
  answer: string;
  section: string;
  sortOrder: number;
};

export type SeoProperty = {
  id: number;
  propertyCode: string | null;
  slug: string | null;
  title: string;
  description: string;
  price: string;
  propertyType: string;
  listingType: string;
  status: string;
  brokerageType?: string;
  brokerageValue?: string;
  // Public listing facts and terms captured in the CRM.
  propertyCondition?: string | null;
  ownershipType?: string | null;
  reraNumber?: string | null;
  builderName?: string | null;
  projectName?: string | null;
  transactionType?: string | null;
  handoverDate?: string | null;
  saleType?: string | null;
  roadAccess?: string | null;
  roadName?: string | null;
  tenantOccupied?: string | null;
  availableFrom?: string | null;
  availableUntil?: string | null;
  maintenanceCharges?: string | null;
  securityDeposit?: string | null;
  bookingAmount?: string | null;
  lockInPeriod?: string | null;
  timeForRegistration?: string | null;
  approvals?: string | null;
  ownerId: number;
  city: string;
  state: string;
  country: string;
  createdAt: string;
  updatedAt: string;
  details: SeoPropertyDetails;
  images: SeoPropertyImage[];
  amenities?: SeoPropertyAmenity[];
  furnishings?: SeoPropertyFurnishing[];
  /** Raw relation retained for older property payloads. */
  propertyFurnishings?: SeoPropertyFurnishing[];
  units?: SeoPropertyUnit[];
  /** Floor-plan uploads (CRM sidebar). Resolved URLs from the backend. */
  floorPlanFiles?: SeoPropertyFloorPlanFile[];
  faqs?: SeoPropertyFaq[];
  locations?: { latitude?: string | number | null; longitude?: string | number | null; localityData?: any }[];
  requestedSlug: string;
  canonicalSlug: string;
  shouldRedirect: boolean;
  seo?: {
    id: number;
    seoData: {
      overview?: SeoPageData;
      amenities?: SeoPageData;
      floor_plan?: SeoPageData;
      locality?: SeoPageData & {
        content_overview?: string;
        content_connectivity?: string;
        content_education?: string;
        content_healthcare?: string;
        content_shopping?: string;
      };
      photos?: SeoPageData;
    };
    verificationStatus?: string;
    approvalStatus?: string;
  } | null;
};

const unwrapPayload = async <T>(response: Response): Promise<T> => {
  const payload = (await response.json()) as ApiEnvelope<T> | T;

  if (
    typeof payload === "object" &&
    payload !== null &&
    "success" in payload &&
    "data" in payload
  ) {
    return (payload as ApiEnvelope<T>).data;
  }

  return payload as T;
};

export const getPropertyBySeoSlug = cache(async function getPropertyBySeoSlug(slug: string): Promise<SeoProperty | null> {
  const response = await fetch(`${API_BASE_URL}/properties/by-slug/${encodeURIComponent(slug)}`, {
    next: { revalidate: 300, tags: [INVENTORY_TAG, ...listingCodeTags(slug)] }, // CRM updates expire this listing
  });

  if (response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Property lookup failed: ${response.status} ${response.statusText}`);
  }

  const data = await unwrapPayload<any>(response);

  if (data) {
    // Map backend response fields to frontend expected fields
    data.images = data.images || data.propertyImages || data.__propertyImages__ || [];
    data.details = data.details || data.propertyDetails || data.__propertyDetails__ || null;
    data.locations = data.locations || data.propertyLocations || data.__propertyLocations__ || [];
    data.faqs = data.faqs || data.propertyFaqs || data.__propertyFaqs__ || [];
    // Map amenities from the nested propertyAmenities structure
    const rawAmenities = data.propertyAmenities || data.__propertyAmenities__ || [];
    data.amenities = rawAmenities.map((pa: any) => ({
      id: pa.id,
      amenity: pa.amenity ?? null,
    }));
    data.furnishings = data.propertyFurnishings || data.__propertyFurnishings__ || data.furnishings || [];
    // Map units (for floor plans)
    data.units = (data.propertyUnits || data.__propertyUnits__ || []).map((u: any) => ({
      id: u.id,
      title: u.title ?? null,
      unitType: u.unitType ?? 'other',
      sizeSqft: u.builtupAreaSqft ?? u.carpetAreaSqft ?? null,
      price: u.price ?? null,
      floorPlanImageUrl: u.floorPlanImageUrl ?? null,
      floorPlanImageKey: u.floorPlanImageKey ?? null,
    }));
    // Map CRM-uploaded floor-plan files (resolved URLs from the backend)
    data.floorPlanFiles = (data.propertyFloorPlanFiles || data.__propertyFloorPlanFiles__ || []).map((f: any) => ({
      id: f.id,
      title: f.title ?? null,
      imageUrl: f.imageUrl,
      imageKey: f.imageKey ?? null,
    }));
  }

  const mainSeo=await getSeo('/'+slug);
  const effectiveSeo=mainSeo?.redirect?await getSeo(mainSeo.redirect):mainSeo;
  return withSeo(withSeo(withoutStreetAddress(sanitizePublicAreas(data)) as SeoProperty,effectiveSeo),mainSeo?.redirect ? mainSeo : effectiveSeo);
});
