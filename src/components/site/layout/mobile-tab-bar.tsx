"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { Heart, Home, Menu, PlusSquare, Search } from "lucide-react";
import { useMobileShell } from "@/store/mobileShellStore";
import { useWishlistStore } from "@/store/wishlistStore";

// Routes that never show the phone tab bar (they own the whole screen).
const HIDDEN_PREFIXES = ["/admin", "/login", "/register"];
const under = (pathname: string, prefixes: string[]) =>
  prefixes.some((p) => pathname === p || pathname.startsWith(`${p}/`));

/**
 * Rendered by pages that own the bottom edge (property / project detail
 * pages and their Enquire bar). globals.css hides the tab bar and zeroes
 * --mobile-tabbar-h while this marker is in the page, so the bar is already
 * hidden in the server HTML — no flash before hydration.
 */
export function HideMobileTabBar() {
  return <span data-hide-mobile-tabbar hidden />;
}

const ITEM =
  "relative! flex! h-full! flex-col! items-center! justify-center! gap-1! border-0! bg-transparent! p-0! text-[11px]! font-medium! leading-none! no-underline! transition-colors! duration-150! cursor-pointer!";
const ACTIVE = "text-[#27427f]!";
/** The active tab's icon is solid; the others are outlines. */
const solid = (active: boolean) => (active ? "currentColor" : "none");
const IDLE = "text-[#667085]! hover:text-[#27427f]!";

/** App-style bottom navigation on phones (below 768px). */
export function MobileTabBar() {
  const pathname = usePathname() ?? "/";
  const menuOpen = useMobileShell((s) => s.menuOpen);
  const searchOpen = useMobileShell((s) => s.searchOpen);
  const openSearch = useMobileShell((s) => s.openSearch);
  const toggleMenu = useMobileShell((s) => s.toggleMenu);
  const shortlistCount = useWishlistStore((s) => s.count);

  // The panels live in a global store, so they would survive navigation
  // (browser Back included). A new page always starts with both closed.
  const lastPath = useRef(pathname);
  useEffect(() => {
    if (lastPath.current === pathname) return;
    lastPath.current = pathname;
    useMobileShell.setState({ menuOpen: false, searchOpen: false });
  }, [pathname]);

  if (under(pathname, HIDDEN_PREFIXES)) {
    return <HideMobileTabBar />;
  }

  const panelOpen = menuOpen || searchOpen;
  const isHome = pathname === "/" && !panelOpen;
  const isShortlist = pathname.startsWith("/wishlist") && !panelOpen;

  return (
    <>
    {/* Keeps the end of the page (footer, pagination) clear of the bar. */}
    <div aria-hidden="true" className="h-[var(--mobile-tabbar-h,0px)]! md:hidden!" />
    <nav
      aria-label="Main"
      data-mobile-tabbar
      className="fixed! inset-x-0! bottom-0! z-[10003]! grid! grid-cols-5! border-0! border-t! border-solid! border-[#eaecf0]! bg-white! pt-[6px]! pb-[max(8px,env(safe-area-inset-bottom))]! shadow-[0_-4px_16px_-8px_rgba(16,24,40,0.12)]! md:hidden!"
    >
      <Link href="/" aria-current={isHome ? "page" : undefined} className={`${ITEM} h-[48px]! ${isHome ? ACTIVE : IDLE}`}>
        <Home size={22} strokeWidth={1.9} fill={solid(isHome)} aria-hidden="true" />
        Home
      </Link>

      <button
        type="button"
        onClick={openSearch}
        aria-haspopup="dialog"
        aria-expanded={searchOpen}
        className={`${ITEM} h-[48px]! ${searchOpen ? ACTIVE : IDLE}`}
      >
        <Search size={22} strokeWidth={searchOpen ? 2.6 : 1.9} fill={solid(searchOpen)} aria-hidden="true" />
        Search
      </button>

      <Link
        href="/post-property"
        aria-label="Post property, free"
        className={`${ITEM} h-[48px]! ${IDLE}`}
      >
        <span className="relative! inline-flex!">
          <PlusSquare size={22} strokeWidth={1.9} aria-hidden="true" />
          <span
            aria-hidden="true"
            className="absolute! -top-2! left-1/2! -translate-x-1/2! rounded-full! border-[1.5px]! border-solid! border-white! bg-[#16a34a]! px-1! py-[2px]! text-[8px]! font-extrabold! uppercase! leading-none! tracking-[0.06em]! text-white!"
          >
            Free
          </span>
        </span>
        Post
      </Link>

      <Link
        href="/wishlist"
        aria-current={isShortlist ? "page" : undefined}
        aria-label={shortlistCount > 0 ? `Shortlist, ${shortlistCount} saved` : "Shortlist"}
        className={`${ITEM} h-[48px]! ${isShortlist ? ACTIVE : IDLE}`}
      >
        <span className="relative! inline-flex!">
          <Heart size={22} strokeWidth={1.9} fill={solid(isShortlist)} aria-hidden="true" />
          {shortlistCount > 0 && (
            <span
              aria-hidden="true"
              className="absolute! -top-1.5! -right-2.5! min-w-[16px]! rounded-full! bg-[#27427f]! px-1! py-[2px]! text-center! text-[10px]! font-bold! leading-none! text-white!"
            >
              {shortlistCount > 99 ? "99+" : shortlistCount}
            </span>
          )}
        </span>
        Shortlist
      </Link>

      <button
        type="button"
        onClick={toggleMenu}
        aria-expanded={menuOpen}
        aria-controls="phone-menu"
        className={`${ITEM} h-[48px]! ${menuOpen ? ACTIVE : IDLE}`}
      >
        {/* Three lines can't be filled: the open menu draws them heavier. */}
        <Menu size={22} strokeWidth={menuOpen ? 2.8 : 1.9} aria-hidden="true" />
        Menu
      </button>
    </nav>
    </>
  );
}
