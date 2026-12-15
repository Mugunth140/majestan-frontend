import { Phone } from "lucide-react";
import { inventoryAvailability } from "@/lib/inventory-availability";
import { LISTING_ENQUIRY_BUTTON } from "@/components/site/shared/listing-summary-styles";

/**
 * Takes the place of Enquire / Schedule Visit on an off-market listing. The
 * page stays up for its content; the one action left is an enquiry for
 * similar listings that are still available.
 */
export function InventoryAvailabilityNotice({
  status,
  kind,
  onEnquire,
}: {
  status: unknown;
  kind: "property" | "project";
  onEnquire: () => void;
}) {
  if (!inventoryAvailability(status)) return null;
  return (
    <div className="mt-4! flex! flex-col! gap-2.5!">
      <div
        role="status"
        className="flex! items-start! gap-3! rounded-lg! border! border-red-200! bg-red-50! p-4! text-left!"
      >
        <span className="flex! h-8! w-8! shrink-0! items-center! justify-center! rounded-full! bg-red-100! text-red-600!" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
            <circle cx="12" cy="12" r="9" />
            <path d="m6 6 12 12" />
          </svg>
        </span>
        <div className="min-w-0!">
          <p className="m-0! text-base! font-semibold! text-red-700!">This listing is no longer active.</p>
          <p className="m-0! mt-1! text-sm! font-normal! text-red-800!">
            Enquire and we will share similar {kind === "project" ? "projects" : "properties"} that are still available.
          </p>
        </div>
      </div>
      <button type="button" onClick={onEnquire} className={LISTING_ENQUIRY_BUTTON}>
        <Phone className="w-4! h-4!" />
        Enquire now
      </button>
    </div>
  );
}
