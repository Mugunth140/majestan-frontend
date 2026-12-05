// Searches made from the home search, kept on the device so the phone home
// page can offer them again as chips. Storage can be missing, full or hold
// junk (private mode, old formats); every path degrades to "no history".

export type RecentSearch = { label: string; href: string };

export const RECENT_SEARCHES_KEY = "majestan:recent-searches";
const MAX_RECENT = 6;

function isRecentSearch(value: unknown): value is RecentSearch {
  if (!value || typeof value !== "object") return false;
  const { label, href } = value as Record<string, unknown>;
  // Only same-site paths: the chips render these as links.
  return typeof label === "string" && typeof href === "string" && href.startsWith("/") && !href.startsWith("//");
}

export function readRecentSearches(): RecentSearch[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.filter(isRecentSearch).slice(0, MAX_RECENT) : [];
  } catch {
    return [];
  }
}

export function saveRecentSearch(entry: RecentSearch): void {
  if (!isRecentSearch(entry)) return;
  try {
    const next = [entry, ...readRecentSearches().filter((s) => s.href !== entry.href)].slice(0, MAX_RECENT);
    localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: searching still works, it just isn't remembered.
  }
}

export function recentSearchLabel(p: {
  listingType: "Sell" | "Rent";
  propertyLabel?: string;
  locality?: string;
  keyword?: string;
  projects?: boolean;
}): string {
  const keyword = p.keyword?.trim();
  const where = p.locality ? ` in ${p.locality}` : "";
  if (p.projects) return keyword ? `Projects: ${keyword}` : `Projects${where}`;
  if (keyword) return `"${keyword}"${where}`;
  if (p.propertyLabel) return `${p.propertyLabel} for ${p.listingType === "Rent" ? "rent" : "sale"}${where}`;
  return `${p.listingType === "Rent" ? "Rent" : "Buy"}${where}`;
}
