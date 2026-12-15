/** Availability is based only on the inventory status, never on dates or SEO settings. */
export function inventoryAvailability(status: unknown): string | null {
  const value = String(status || "")
    .trim()
    .toLowerCase()
    .replace(/[ -]+/g, "_");
  if (!value || value === "available" || value === "published") return null;
  if (value === "booked") return "Sold Out";
  if (
    ["sold", "sold_out", "soldout", "unavailable", "archived"].includes(value)
  )
    return "Sold Out";
  if (value === "rented") return "Sold Out";
  return "Unavailable";
}

/**
 * Sent as the enquiry's note from an off-market listing, so the lead keeps
 * the listing it came from and says the visitor wants available alternatives.
 */
export const OFF_MARKET_ENQUIRY_NOTE =
  "Listing no longer active: visitor wants similar available options.";

/**
 * A unit is on sale only while its project is. A booked project's units keep
 * their stored status, but none of them counts as available.
 */
export function unitOnSale(projectStatus: unknown, unitStatus: unknown): boolean {
  return !inventoryAvailability(projectStatus) && unitStatus === "available";
}

/**
 * The unit status to show: open stock in an off-market project reads as
 * unavailable. Never "sold": that would claim a sale no unit record holds.
 */
export function displayUnitStatus(projectStatus: unknown, unitStatus: string): string {
  return inventoryAvailability(projectStatus) &&
    (unitStatus === "available" || unitStatus === "reserved")
    ? "unavailable"
    : unitStatus;
}
