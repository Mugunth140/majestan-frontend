"use client";

import { create } from "zustand";
import type { SearchFilters } from "@/lib/search-filters";

// Phone shell state shared by the header menu, the bottom tab bar and the
// search sheet: opening one panel closes the other.
type MobileShellState = {
  menuOpen: boolean;
  searchOpen: boolean;
  searchFilters: SearchFilters | null;
  openMenu: () => void;
  closeMenu: () => void;
  toggleMenu: () => void;
  openSearch: () => void;
  closeSearch: () => void;
  setSearchFilters: (filters: SearchFilters) => void;
};

export const useMobileShell = create<MobileShellState>()((set, get) => ({
  menuOpen: false,
  searchOpen: false,
  searchFilters: null,
  openMenu: () => set({ menuOpen: true, searchOpen: false }),
  closeMenu: () => set({ menuOpen: false }),
  toggleMenu: () => (get().menuOpen ? set({ menuOpen: false }) : get().openMenu()),
  openSearch: () => set({ searchOpen: true, menuOpen: false }),
  closeSearch: () => set({ searchOpen: false }),
  setSearchFilters: (searchFilters) => set({ searchFilters }),
}));
