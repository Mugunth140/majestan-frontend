"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { BookOpen, Building2, ChevronRight, Heart, Info, LogOut, PhoneCall, UserRound } from "lucide-react";

export type PhoneMenuLink = { text: string; href: string; icon: React.ReactNode };

export type PhoneMenuProps = {
  buyLinks: PhoneMenuLink[];
  rentLinks: PhoneMenuLink[];
  serviceLinks: PhoneMenuLink[];
  signedIn: boolean;
  displayName?: string | null;
  savedCount: number;
  onClose: () => void;
  onSignIn: () => void;
  onLogout: () => void;
};

type Tab = "Buy" | "Rent" | "Services";
const TABS: Tab[] = ["Buy", "Rent", "Services"];

const HELP_LINKS: PhoneMenuLink[] = [
  { text: "Contact us", href: "/contact-us", icon: <PhoneCall size={18} /> },
  { text: "About us", href: "/about-us", icon: <Info size={18} /> },
  { text: "Blogs", href: "/blogs", icon: <BookOpen size={18} /> },
  { text: "Saved properties", href: "/wishlist", icon: <Heart size={18} /> },
];

/** One row of a grouped list: tinted icon, label, chevron. */
function Row({ link, onClose }: { link: PhoneMenuLink; onClose: () => void }) {
  return (
    <li className="border-b! border-[#f2f4f7]! last:border-b-0!">
      <Link
        href={link.href}
        onClick={onClose}
        className="flex! min-h-[52px]! items-center! gap-[12px]! px-[14px]! py-[8px]! no-underline! active:bg-[#f7f8fb]!"
      >
        <span
          aria-hidden="true"
          className="grid! size-[34px]! shrink-0! place-items-center! rounded-[10px]! bg-[#eef2fa]! text-[#27427f]! [&_svg]:size-[18px]!"
        >
          {link.icon}
        </span>
        <span className="min-w-0! flex-1! text-[15px]! font-medium! text-[#101828]!">{link.text}</span>
        <ChevronRight size={18} aria-hidden="true" className="shrink-0! text-[#98a2b3]!" />
      </Link>
    </li>
  );
}

/**
 * The phone menu: an app-style sheet under the header. Account first, then
 * Buy / Rent / Services pages as one grouped list behind a segmented switch,
 * and the help links, always shown. Posting lives in the header and tab bar. The tab
 * bar stays on top of it (a higher z-index), so the sheet pads its end by
 * the bar's height. Tablets keep the header's own panel.
 */
export function PhoneMenu(props: PhoneMenuProps) {
  const { signedIn, displayName, savedCount, onClose, onSignIn, onLogout } = props;
  const [tab, setTab] = useState<Tab>("Buy");
  const reduceMotion = useReducedMotion();

  const links: Record<Tab, PhoneMenuLink[]> = {
    Buy: [...props.buyLinks, { text: "New projects", href: "/projects", icon: <Building2 size={18} /> }],
    Rent: props.rentLinks,
    Services: props.serviceLinks,
  };

  return (
    <motion.div
      id="phone-menu"
      role="dialog"
      aria-modal="true"
      aria-label="All categories"
      initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
      className="fixed! inset-x-0! top-[var(--site-header-h,56px)]! bottom-0! z-[10001]! overflow-y-auto! overscroll-contain! border-t! border-[#eaecf0]! bg-[#f5f6f9]! px-[16px]! pt-[16px]! pb-[calc(var(--mobile-tabbar-h,0px)+24px)]! md:hidden!"
    >
      <section className="flex! items-center! gap-[12px]! rounded-2xl! bg-white! p-[14px]!">
        <span className="grid! size-[44px]! shrink-0! place-items-center! rounded-full! bg-[#eef2fa]! text-[#27427f]!">
          <UserRound size={22} aria-hidden="true" />
        </span>
        {signedIn ? (
          <>
            <div className="min-w-0! flex-1!">
              <p className="m-0! truncate! text-[16px]! font-medium! text-[#101828]!">{displayName}</p>
              <Link
                href="/wishlist"
                aria-label={`Saved properties · ${savedCount}`}
                onClick={onClose}
                className="text-[13px]! font-medium! text-[#27427f]! no-underline!"
              >
                {savedCount} saved {savedCount === 1 ? "property" : "properties"}
              </Link>
            </div>
            <button
              type="button"
              onClick={() => {
                onLogout();
                onClose();
              }}
              className="inline-flex! h-[36px]! cursor-pointer! items-center! gap-[6px]! rounded-full! border! border-[#e4e7ec]! bg-white! px-[12px]! text-[13px]! font-medium! text-[#475467]!"
            >
              <LogOut size={15} aria-hidden="true" />
              Log out
            </button>
          </>
        ) : (
          <>
            <div className="min-w-0! flex-1!">
              <p className="m-0! text-[16px]! font-medium! text-[#101828]!">Welcome</p>
              <p className="m-0! text-[13px]! leading-snug! text-[#667085]!">Sign in to save homes and track enquiries</p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="h-[36px]! shrink-0! cursor-pointer! rounded-full! border-0! bg-[#27427f]! px-[16px]! text-[14px]! font-medium! text-white!"
            >
              Sign in
            </button>
          </>
        )}
      </section>

      <div
        role="tablist"
        aria-label="Categories"
        className="mt-[20px]! grid! grid-cols-3! gap-[4px]! rounded-full! bg-[#e9ecf2]! p-[4px]!"
      >
        {TABS.map((id) => {
          const selected = tab === id;
          const tone = selected
            ? "bg-white! text-[#27427f]! shadow-[0_1px_3px_rgba(16,24,40,0.12)]!"
            : "bg-transparent! text-[#667085]!";
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`phone-menu-tab-${id}`}
              aria-selected={selected}
              aria-controls="phone-menu-panel"
              onClick={() => setTab(id)}
              className={`h-[36px]! cursor-pointer! rounded-full! border-0! text-[14px]! font-medium! transition-colors! ${tone}`}
            >
              {id}
            </button>
          );
        })}
      </div>
      <ul
        id="phone-menu-panel"
        role="tabpanel"
        aria-labelledby={`phone-menu-tab-${tab}`}
        className="m-0! mt-[10px]! list-none! overflow-hidden! rounded-2xl! bg-white! p-0!"
      >
        {links[tab].map((link) => (
          <Row key={link.href} link={link} onClose={onClose} />
        ))}
      </ul>

      <nav aria-label="Help and company" className="mt-[20px]!">
        <h2 className="m-0! mb-[8px]! px-[4px]! text-[13px]! font-medium! text-[#667085]!">{"Help & company"}</h2>
        <ul className="m-0! list-none! overflow-hidden! rounded-2xl! bg-white! p-0!">
          {HELP_LINKS.map((link) => (
            <Row key={link.href} link={link} onClose={onClose} />
          ))}
        </ul>
      </nav>
    </motion.div>
  );
}
