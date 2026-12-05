"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { readRecentSearches } from "@/lib/recent-searches";

const noSubscribe = () => () => {};

/**
 * The phone home page's last few searches, in their own row under the
 * shortcuts. History is only known after hydration, so the row appears then
 * (returning visitors only); laid over the page it crowded the next heading.
 */
export function RecentSearchChips() {
  // localStorage only exists in the browser: the server render and hydration
  // see no history, the client render after hydration reads it.
  const hydrated = useSyncExternalStore(noSubscribe, () => true, () => false);
  const recent = useMemo(() => (hydrated ? readRecentSearches().slice(0, 3) : []), [hydrated]);

  if (recent.length === 0) return null;
  return (
    <ul
      aria-label="Recent searches"
      className="m-0! mt-[12px]! flex! list-none! gap-[8px]! overflow-x-auto! px-[16px]! py-0! md:hidden! [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {recent.map((search) => (
        <li key={search.href} className="shrink-0!">
          <Link
            href={search.href}
            className="inline-flex! h-[30px]! max-w-[220px]! items-center! gap-[6px]! rounded-full! border-0! bg-[#f2f4f7]! px-[12px]! text-[13px]! font-medium! text-[#344054]! no-underline!"
          >
            <History size={14} className="shrink-0! text-[#98a2b3]!" aria-hidden="true" />
            <span className="truncate!">{search.label}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
