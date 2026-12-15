"use client";

import { inventoryAvailability, OFF_MARKET_ENQUIRY_NOTE } from "@/lib/inventory-availability";
import { InventoryAvailabilityNotice } from "@/components/site/shared/InventoryAvailabilityNotice";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Calendar, Phone, X, Loader2, CheckCircle2, Pencil, Check, Lock, ChevronDown } from "lucide-react";
import { UserAuthModal } from "@/components/site/auth/user-auth-modal";
import { useUserAuthStore } from "@/store/userAuthStore";
import { createPropertyEnquiry } from "@/lib/api";
import { normalizeIndianPhone } from "@/lib/validate-phone";
import { useLockBodyScroll } from "@/components/site/shared/use-lock-body-scroll";
import { isValidVisitDate } from "@/lib/visit-slots";
import { VisitPicker, firstBookableDate } from "@/components/site/project/ProjectEnquiryDialog";
import { LISTING_ENQUIRY_BUTTON, LISTING_VISIT_BUTTON } from "@/components/site/shared/listing-summary-styles";

export type EnquiryPropertyRef = {
  id: number;
  propertyCode: string | null;
  slug: string | null;
  title: string;
  propertyType: string;
  listingType: string;
  city: string;
  status?: string;
};

export type EnquiryIntent = "enquire" | "visit";
type Intent = EnquiryIntent;
type Status = "idle" | "submitting" | "success" | "error";

/** The backend sets this placeholder for OTP-login users who skipped name entry. */
const PLACEHOLDER_NAME = "Majestan User";

function isRealName(name: string | undefined | null): boolean {
  return !!name && name.trim().length > 0 && name.trim() !== PLACEHOLDER_NAME;
}

/** The backend synthesises fake emails for OTP-only users; don't display those. */
function isRealEmail(email: string | undefined | null): boolean {
  if (!email || !email.includes("@")) return false;
  const lower = email.toLowerCase();
  return !lower.endsWith("@user.majestan.local") && !lower.endsWith("@majestan.local");
}

export const inputClass =
  "w-full! px-[13px]! py-[10px]! rounded-[10px]! bg-white! border! border-[#dae4f3]! " +
  "text-[14px]! text-[#111827]! outline-none! transition-colors! duration-150! " +
  "placeholder:text-gray-400! focus:border-[#2563eb]!";

export const labelClass = "block! text-sm! font-medium! text-[#586579]! mb-[4px]!";

// ─── Contact card ───────────────────────────────────────────────────────────
// NOTE: module scope, NOT nested inside PropertyEnquiryActions. A nested
// component definition creates a new function identity on every parent render,
// which makes React unmount and remount the whole subtree on each keystroke —
// the input loses focus, and a Backspace with focus lost triggers browser-back.
export function ContactCard({
  name,
  setName,
  editingName,
  setEditingName,
  nameInputRef,
  displayPhone,
  email,
  bare,
}: {
  name: string;
  setName: (v: string) => void;
  editingName: boolean;
  setEditingName: (v: boolean) => void;
  nameInputRef: React.RefObject<HTMLInputElement | null>;
  displayPhone: string;
  email: string | undefined | null;
  /** Render rows only, for embedding in another card (collapsible section). */
  bare?: boolean;
}) {
  const rows = (
    <>
      {/* Name row */}
      <div>
        <p className={labelClass}>Name</p>
        {editingName ? (
          <div className="flex! items-center! gap-2!">
            <input
              ref={nameInputRef}
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your full name"
              className={inputClass + " flex-1!"}
              onKeyDown={(e) => {
                if (e.key === "Enter" && name.trim().length >= 2) setEditingName(false);
              }}
            />
            <button
              type="button"
              onClick={() => {
                if (name.trim().length >= 2) setEditingName(false);
              }}
              disabled={name.trim().length < 2}
              className="shrink-0! w-8! h-8! rounded-lg! bg-[linear-gradient(115deg,#2563eb,#1645bf)]! text-white! flex! items-center! justify-center! disabled:opacity-40! transition-opacity!"
              aria-label="Save name"
            >
              <Check size={14} />
            </button>
          </div>
        ) : (
          <div className="flex! items-center! justify-between! gap-2!">
            <span className="text-[15px]! font-medium! text-[#111827]! leading-snug!">
              {name || <span className="text-gray-400 italic">Not provided</span>}
            </span>
            <button
              type="button"
              onClick={() => setEditingName(true)}
              className="shrink-0! flex! items-center! gap-1! text-[12px]! text-[#2563eb]! hover:underline! transition-colors!"
              aria-label="Edit name"
            >
              <Pencil size={12} />
              Edit
            </button>
          </div>
        )}
      </div>

      {/* Phone row — always locked */}
      <div>
        <p className={labelClass}>Mobile</p>
        <div className="flex! items-center! gap-2!">
          <span className="text-[15px]! font-medium! text-[#111827]! flex-1! leading-snug!">
            {displayPhone}
          </span>
          <span className="flex! items-center! gap-1! text-[11px]! text-gray-400!">
            <Lock size={11} />
            Verified
          </span>
        </div>
      </div>

      {/* Email row — only when a real email was registered */}
      {isRealEmail(email) && (
        <div>
          <p className={labelClass}>Email</p>
          <span className="text-[15px]! font-medium! text-[#111827]! leading-snug!">
            {email}
          </span>
        </div>
      )}
    </>
  );
  if (bare) return <div className="space-y-3!">{rows}</div>;
  return (
    <div className="rounded-[14px]! bg-white! border! border-[#dae4f3]! p-4! space-y-3! mb-5!">
      <p className="text-sm! font-medium! text-[#586579]!">
        Your contact details
      </p>
      {rows}
    </div>
  );
}

/**
 * Contact details as one collapsible card for the visit dialogs, where date
 * and slots are the primary task. Starts open when contact is incomplete,
 * reopens whenever attention is needed (alertOpen), otherwise stays as the
 * reader left it. The expand animation is motion-gated: instant under
 * reduced motion.
 */
export function ContactDetailsSection({
  summary,
  defaultOpen,
  alertOpen,
  children,
}: {
  summary: string;
  defaultOpen: boolean;
  alertOpen: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  useEffect(() => {
    if (alertOpen) setOpen(true);
  }, [alertOpen]);
  // Flat accordion row, deliberately not a card: the dialog panel is
  // already the card, and a box inside a box reads as clutter.
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={panelId}
        className="flex! w-full! items-center! gap-3! py-1! text-left! cursor-pointer! focus-visible:outline-none! focus-visible:ring-2! focus-visible:ring-[#2563eb]! rounded-lg!"
      >
        <span className="min-w-0! flex-1!">
          <span className="block! text-sm! font-medium! text-[#586579]!">
            Your contact details
          </span>
          <span className="block! truncate! text-[15px]! font-medium! text-[#111827]!">
            {summary}
          </span>
        </span>
        <ChevronDown
          aria-hidden="true"
          className={`w-4! h-4! shrink-0! text-gray-500! transition-transform! duration-200! motion-safe:ease-out-quint! ${
            open ? "rotate-180!" : ""
          }`}
        />
      </button>
      <div
        id={panelId}
        className={`grid! transition-[grid-template-rows]! duration-200! motion-safe:ease-out-quint! ${
          open ? "grid-rows-[1fr]!" : "grid-rows-[0fr]!"
        }`}
      >
        <div className="min-h-0! overflow-hidden!">
          <div className="pt-3!">{children}</div>
        </div>
      </div>
    </div>
  );
}

// ─── Dialog shell ────────────────────────────────────────────────────────────
// Portalled to document.body: anything between the trigger and the root
// (sticky columns, transformed ancestors) would otherwise trap the fixed
// layer and let page chrome paint above the modal.
export function DialogShell({
  id,
  eyebrow,
  title,
  onClose,
  children,
}: {
  id: string;
  eyebrow: string;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  useLockBodyScroll();
  if (typeof document === "undefined") return null;
  return createPortal(
    <motion.div
      key={`${id}-backdrop`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      role="presentation"
      onClick={onClose}
      // Above the fixed site header (z-1000) and every sticky tab bar and
      // gallery control: an open modal owns the screen. The auth modal
      // (z-9999) stays on top for the rare re-auth-while-open case.
      className="fixed! inset-0! z-[1200]! flex! items-end! sm:items-center! justify-center! bg-gray-900/40! backdrop-blur-sm! p-4!"
    >
      <motion.div
        key={`${id}-card`}
        initial={{ opacity: 0, y: 52, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 36, scale: 0.97 }}
        transition={{ type: "spring", stiffness: 220, damping: 28 }}
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}-title`}
        onClick={(e) => e.stopPropagation()}
        // Finance-card look ("Your home. Your EMI."): light blue gradient,
        // 16px radius, bright-blue accents instead of flat navy.
        // font-manrope-page (plain class): legacy styles force Lexend on
        // button/input/select/textarea at element level, which beats
        // inheritance — without this the controls render in Lexend while
        // everything else is Manrope.
        className="font-manrope-page relative! w-full! max-w-md! rounded-2xl! bg-[linear-gradient(135deg,#fff_0%,#fff_40%,#edf4ff_100%)]! border! border-[#dfe7f4]! shadow-[0_40px_80px_-20px_rgba(0,0,0,0.2)]! p-5! sm:p-6!"
      >
        <motion.button
          whileHover={{ scale: 1.1, rotate: 90 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: "spring", stiffness: 300, damping: 18 }}
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute! top-5! right-5! w-8! h-8! rounded-full! bg-gray-100! flex! items-center! justify-center! text-gray-500! hover:bg-gray-200! hover:text-gray-900! transition-colors!"
        >
          <X size={15} strokeWidth={2.5} />
        </motion.button>

        <div className="mb-5!">
          <span className="block! mb-1.5! text-[10px]! font-semibold! uppercase! tracking-[0.14em]! text-[#2563eb]!">
            {eyebrow}
          </span>
          <h4
            id={`${id}-title`}
            className="pr-8! text-2xl! font-semibold! leading-[32px]! tracking-[-0.025em]! text-[#111827]!"
          >
            {title}
          </h4>
        </div>

        {children}
      </motion.div>
    </motion.div>,
    document.body,
  );
}

// ─── Success state ───────────────────────────────────────────────────────────
export function SuccessState({ name, message }: { name: string; message: string }) {
  return (
    <motion.div
      key="ok"
      initial={{ opacity: 0, scale: 0.92 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 200, damping: 22 }}
      className="py-10! text-center!"
    >
      <div className="mx-auto! mb-4! flex! h-12! w-12! items-center! justify-center! rounded-full! bg-emerald-50!">
        <CheckCircle2 className="h-6! w-6! text-emerald-600!" aria-hidden="true" />
      </div>
      <p className="text-[15px]! font-medium! text-[#111827]!">
        Thank you, {name.trim() || ""}!
      </p>
      <p className="mt-[5px]! text-[14px]! leading-[1.6]! text-[#586579]!">{message}</p>
    </motion.div>
  );
}

// ─── Submit button ───────────────────────────────────────────────────────────
export function SubmitBtn({
  label,
  onClick,
  submitting,
}: {
  label: string;
  onClick: () => void;
  submitting: boolean;
}) {
  return (
    <motion.button
      whileTap={{ scale: 0.99 }}
      transition={{ type: "spring", stiffness: 300, damping: 18 }}
      type="button"
      disabled={submitting}
      onClick={onClick}
      className="w-full! bg-[linear-gradient(115deg,#2563eb,#1645bf)]! text-white! font-manrope! font-semibold! text-base! py-3! rounded-xl! hover:brightness-95! transition-all! flex! items-center! justify-center! gap-2! disabled:opacity-70! disabled:cursor-not-allowed!"
    >
      {submitting ? <Loader2 size={20} className="animate-spin!" /> : label}
    </motion.button>
  );
}

interface PropertyEnquiryActionsProps {
  property: EnquiryPropertyRef;
  /** Hide the island's own trigger buttons (parent opens the dialog). */
  hideTriggers?: boolean;
  /**
   * External open request. Parent sets a fresh `{ intent, token }` object per
   * click; the island opens that dialog. Used by listing cards that keep
   * their own styled Enquire button.
   */
  externalOpen?: { intent: EnquiryIntent; token: number } | null;
}

export function PropertyEnquiryActions({ property, hideTriggers, externalOpen }: PropertyEnquiryActionsProps) {
  const isAuthenticated = useUserAuthStore((s) => s.isAuthenticated);
  const authedUser = useUserAuthStore((s) => s.user);
  const token = useUserAuthStore((s) => s.token);
  // Off-market (sold, rented, unavailable): the page stays, visits close, and
  // an enquiry becomes a request for similar available listings.
  const offMarket = Boolean(inventoryAvailability(property.status));

  const [authOpen, setAuthOpen] = useState(false);
  const [pendingIntent, setPendingIntent] = useState<Intent | null>(null);
  const resumingExpiredSession = useRef(false);
  const [dialog, setDialog] = useState<Intent | null>(null);

  // Contact details — phone is always locked (it's the auth identity)
  const [name, setName] = useState("");
  const [editingName, setEditingName] = useState(false);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Visit form state
  const [visitDate, setVisitDate] = useState(firstBookableDate);
  const [visitSlot, setVisitSlot] = useState("");

  // Shared
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");

  function seedFromUser() {
    if (authedUser) {
      const storedName = authedUser.name || "";
      setName(isRealName(storedName) ? storedName : "");
      // Start in edit mode if we don't have a real name
      setEditingName(!isRealName(storedName));
    }
  }

  function openIntent(requested: Intent) {
    const which: Intent = offMarket ? "enquire" : requested;
    if (!isAuthenticated) {
      setPendingIntent(which);
      setAuthOpen(true);
      return;
    }
    seedFromUser();
    setStatus("idle");
    setErrorMsg("");
    setVisitSlot("");
    setVisitDate(firstBookableDate());
    setDialog(which);
  }

  // After OTP login, resume the pending intent
  useEffect(() => {
    if (isAuthenticated && pendingIntent) {
      if (!resumingExpiredSession.current) seedFromUser();
      setStatus("idle");
      setErrorMsg("");
      if (!resumingExpiredSession.current) {
        setVisitSlot("");
        setVisitDate(firstBookableDate());
      }
      resumingExpiredSession.current = false;
      setDialog(offMarket ? "enquire" : pendingIntent);
      setPendingIntent(null);
    }
    // intentional: re-seed only when auth state or pending intent changes,
    // not on every profile update (seedFromUser reads auth store imperatively)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, pendingIntent]);

  // Focus name input when edit mode activates
  useEffect(() => {
    if (editingName && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [editingName]);

  // External open request from a parent with its own trigger button.
  // Each click carries a fresh token, so repeated clicks re-open reliably.
  const externalToken = externalOpen?.token;
  const externalIntent = externalOpen?.intent;
  useEffect(() => {
    if (externalToken != null && externalIntent) {
      openIntent(externalIntent);
    }
    // intentional: fire only when the parent issues a new token, not on
    // every render (openIntent reads auth store imperatively)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [externalToken]);

  // Escape closes open dialog
  useEffect(() => {
    if (!dialog) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeDialog();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog]);

  function closeDialog() {
    setDialog(null);
    setStatus("idle");
    setErrorMsg("");
    setEditingName(false);
  }

  function getPhone(): string {
    return normalizeIndianPhone(authedUser?.phone || "") || authedUser?.phone || "";
  }

  function displayPhone(): string {
    const raw = authedUser?.phone || "";
    // Already has +91 prefix → show as-is; otherwise prefix it
    if (raw.startsWith("+")) return raw;
    if (raw.length === 10) return `+91 ${raw.slice(0, 5)} ${raw.slice(5)}`;
    return raw;
  }

  async function handleSubmit(intent: "enquiry" | "site_visit") {
    const trimmedName = name.trim();
    if (trimmedName.length < 2) {
      setErrorMsg("Please enter your name before submitting.");
      setStatus("error");
      setEditingName(true);
      return;
    }
    const normalized = getPhone();
    if (!normalized) {
      setErrorMsg("Could not read your phone number. Please log out and log in again.");
      setStatus("error");
      return;
    }
    if (offMarket && intent === "site_visit") return;
    if (intent === "site_visit" && (!isValidVisitDate(visitDate) || !visitSlot)) {
      setErrorMsg("Please pick a date and time slot.");
      setStatus("error");
      return;
    }
    setStatus("submitting");
    setErrorMsg("");
    try {
      await createPropertyEnquiry(
        {
          propertyId: property.id,
          propertyCode: property.propertyCode,
          slug: property.slug,
          name: trimmedName,
          phone: normalized,
          ...(offMarket ? { message: OFF_MARKET_ENQUIRY_NOTE } : {}),
          intent,
          ...(intent === "site_visit" ? { visitDate, visitSlot } : {}),
        },
        token!,
      );
      setStatus("success");
    } catch (error) {
      if (error && typeof error === "object" && "status" in error && error.status === 401) {
        resumingExpiredSession.current = true;
        useUserAuthStore.getState().logout();
        setDialog(null);
        setPendingIntent(intent === "site_visit" ? "visit" : "enquire");
        setAuthOpen(true);
        setStatus("idle");
        return;
      }
      const detail = error && typeof error === "object" && "status" in error &&
        typeof error.status === "number" && error.status < 500 && error instanceof Error
        ? error.message : "We could not submit your request. Please try again.";
      setErrorMsg(detail);
      setStatus("error");
    }
  }

  const contactCard = (
    <ContactCard
      name={name}
      setName={setName}
      editingName={editingName}
      setEditingName={setEditingName}
      nameInputRef={nameInputRef}
      displayPhone={displayPhone()}
      email={authedUser?.email}
    />
  );

  // Collapsible contact for the visit dialog, where date and slots come
  // first. Summary keeps name and phone visible while collapsed.
  const contactSummary = [name.trim(), displayPhone()].filter(Boolean).join(" · ");
  const contactCardCollapsed = (
    <ContactDetailsSection
      summary={contactSummary || "Add your contact details"}
      defaultOpen={!(isRealName(name) && displayPhone())}
      alertOpen={editingName}
    >
      <ContactCard
        name={name}
        setName={setName}
        editingName={editingName}
        setEditingName={setEditingName}
        nameInputRef={nameInputRef}
        displayPhone={displayPhone()}
        email={authedUser?.email}
        bare
      />
    </ContactDetailsSection>
  );

  return (
    <>
      {/* Trigger buttons */}
      {!hideTriggers && offMarket && (
        <InventoryAvailabilityNotice status={property.status} kind="property" onEnquire={() => openIntent("enquire")} />
      )}
      {!hideTriggers && !offMarket && (
      <div data-enquiry-actions className="mt-4! flex! flex-col! gap-2.5!">
        <button
          onClick={() => openIntent("enquire")}
          className={LISTING_ENQUIRY_BUTTON}
        >
          <Phone className="w-4! h-4!" />
          Enquire Now
        </button>
        <button
          onClick={() => openIntent("visit")}
          className={LISTING_VISIT_BUTTON}
        >
          <Calendar className="w-4! h-4!" />
          Schedule Visit
        </button>
      </div>
      )}

      {/* Auth modal */}
      <UserAuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)} />

      {/* ── Enquiry dialog ── */}
      <AnimatePresence>
        {dialog === "enquire" && (
          <DialogShell id="enquire" eyebrow="Property Enquiry" title={property.title} onClose={closeDialog}>
            <AnimatePresence mode="wait">
              {status === "success" ? (
                <SuccessState
                  name={name}
                  message={offMarket ? "We will contact you shortly with similar available options." : "We will contact you shortly."}
                />
              ) : (
                <motion.div key="form" exit={{ opacity: 0 }} className="space-y-[14px]!">
                  {contactCard}

                  {status === "error" && errorMsg && (
                    <p className="text-[13px]! text-red-600!">{errorMsg}</p>
                  )}

                  <SubmitBtn label="Submit Enquiry" onClick={() => handleSubmit("enquiry")} submitting={status === "submitting"} />
                </motion.div>
              )}
            </AnimatePresence>
          </DialogShell>
        )}
      </AnimatePresence>

      {/* ── Visit dialog ── */}
      <AnimatePresence>
        {dialog === "visit" && !offMarket && (
          <DialogShell id="visit" eyebrow="Schedule a Site Visit" title={property.title} onClose={closeDialog}>
            <AnimatePresence mode="wait">
              {status === "success" ? (
                <SuccessState name={name} message="Your site visit is booked. We will confirm shortly." />
              ) : (
                <motion.div key="form" exit={{ opacity: 0 }} className="space-y-[14px]!">
                  {contactCardCollapsed}

                  {/* Same picker as the project pages: the next two weeks
                      as a day strip, hourly slots as a grid, past slots
                      disabled. This was a native <select>, which the legacy
                      theme hides site-wide (styles.css: select { display:
                      none !important }), so no time could be chosen. */}
                  <VisitPicker
                    date={visitDate}
                    slot={visitSlot}
                    onDate={(value) => {
                      setVisitDate(value);
                      setVisitSlot("");
                    }}
                    onSlot={setVisitSlot}
                  />

                  {status === "error" && errorMsg && (
                    <p className="text-[13px]! text-red-600!">{errorMsg}</p>
                  )}

                  <SubmitBtn label="Book Visit" onClick={() => handleSubmit("site_visit")} submitting={status === "submitting"} />
                </motion.div>
              )}
            </AnimatePresence>
          </DialogShell>
        )}
      </AnimatePresence>
    </>
  );
}
