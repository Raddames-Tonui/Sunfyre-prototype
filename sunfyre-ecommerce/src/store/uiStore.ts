import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface UIState {
  searchQuery: string;
  activeCategory: string;
  sortBy: string;
  priceRange: [number, number];
  announcementDismissed: boolean;
  setSearchQuery: (q: string) => void;
  setActiveCategory: (c: string) => void;
  setSortBy: (s: string) => void;
  setPriceRange: (r: [number, number]) => void;
  dismissAnnouncement: () => void;
  resetFilters: () => void;
}

export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      searchQuery: '',
      activeCategory: 'all',
      sortBy: 'featured',
      priceRange: [0, 10000],
      announcementDismissed: false,
      setSearchQuery: (searchQuery) => set({ searchQuery }),
      setActiveCategory: (activeCategory) => set({ activeCategory }),
      setSortBy: (sortBy) => set({ sortBy }),
      setPriceRange: (priceRange) => set({ priceRange }),
      dismissAnnouncement: () => set({ announcementDismissed: true }),
      resetFilters: () => set({ searchQuery: '', activeCategory: 'all', sortBy: 'featured', priceRange: [0, 10000] }),
    }),
    { name: 'heathrow-ui', partialize: (s) => ({ announcementDismissed: s.announcementDismissed }) }
  )
);
