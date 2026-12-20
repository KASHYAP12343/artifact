import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { UserRole, IpoWithTotals, Toast, IPOFilters, Person } from '../types';

interface AppState {
  // Auth
  userId: string | null;
  userRole: UserRole | null;
  userName: string | null;
  isAuthenticated: boolean;
  setAuth: (userId: string, role: UserRole, name: string) => void;
  clearAuth: () => void;

  // Dark mode
  isDark: boolean;
  toggleDark: () => void;

  // Sidebar
  sidebarOpen: boolean;
  sidebarTransitioning: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // Realtime status
  isLive: boolean;
  setIsLive: (live: boolean) => void;

  // IPOs cache
  ipos: IpoWithTotals[];
  setIPOs: (ipos: IpoWithTotals[]) => void;

  // Persons cache
  persons: Person[];
  setPersons: (persons: Person[]) => void;

  // Loading
  isLoading: boolean;
  setLoading: (loading: boolean) => void;
  isLoginLoading: boolean;
  loginLoadingDuration: number;
  setLoginLoading: (loading: boolean, duration?: number) => void;
  isAuthenticating: boolean;
  setAuthenticating: (auth: boolean) => void;

  // Filters
  filters: IPOFilters;
  setFilters: (filters: Partial<IPOFilters>) => void;
  resetFilters: () => void;

  // Toast notifications
  toasts: Toast[];
  addToast: (message: string, type: Toast['type']) => void;
  removeToast: (id: string) => void;

  // Security Profit Visibility
  profitsVisible: boolean;
  setProfitsVisible: (visible: boolean) => void;
}

const defaultFilters: IPOFilters = {
  yearType: 'FY',
  fy: 'all',
  month: 'all',
  category: 'all',
  profitFilter: 'all',
  ipoType: 'all',
  accountGroup: 'all',
  search: '',
};

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
  // Auth — pre-authenticated (no login required)
  userId: null as string | null,
  userRole: null as UserRole | null,
  userName: null as string | null,
  isAuthenticated: false,
  setAuth: (userId, role, name) =>
    set({ userId, userRole: role, userName: name, isAuthenticated: true }),
  clearAuth: () =>
    set({ userId: null, userRole: null, userName: null, isAuthenticated: false }),

  // Dark mode
  isDark: window.matchMedia('(prefers-color-scheme: dark)').matches,
  toggleDark: () =>
    set((state) => {
      const newDark = !state.isDark;
      document.documentElement.classList.toggle('dark', newDark);
      return { isDark: newDark };
    }),

  // Sidebar
  sidebarOpen: true,
  sidebarTransitioning: false,
  toggleSidebar: () => set((state) => {
    // Mark transitioning, clear after CSS transition finishes (300ms + buffer)
    setTimeout(() => set({ sidebarTransitioning: false }), 350);
    return { sidebarOpen: !state.sidebarOpen, sidebarTransitioning: true };
  }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  // Realtime status
  isLive: false,
  setIsLive: (live) => set({ isLive: live }),

  // IPOs cache
  ipos: [],
  setIPOs: (ipos) => set({ ipos }),

  // Persons cache
  persons: [],
  setPersons: (persons) => set({ persons }),

  // Loading
  isLoading: false,
  setLoading: (loading) => set({ isLoading: loading }),
  isLoginLoading: false,
  loginLoadingDuration: 4000,
  setLoginLoading: (loading, duration = 4000) => set({ isLoginLoading: loading, loginLoadingDuration: duration }),
  isAuthenticating: true,
  setAuthenticating: (auth) => set({ isAuthenticating: auth }),

  // Filters
  filters: defaultFilters,
  setFilters: (partial) =>
    set((state) => ({ filters: { ...state.filters, ...partial } })),
  resetFilters: () => set({ filters: defaultFilters }),

  // Toasts
  toasts: [],
  addToast: (message, type) =>
    set(() => {
      const id = crypto.randomUUID();
      setTimeout(() => {
        useAppStore.getState().removeToast(id);
      }, 4000);
      // Limit to exactly 1 concurrent toast on screen
      return { toasts: [{ id, message, type }] };
    }),
  removeToast: (id) =>
    set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

  // Security Profit Visibility (unlocked by default in Demo Mode so the 20-IPO showcase is immediately visible)
  profitsVisible: !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY,
  setProfitsVisible: (visible) => set({ profitsVisible: visible }),
    }),
    {
      name: 'app-store',
      partialize: (state) => ({
        filters: state.filters,
        isDark: state.isDark,
        sidebarOpen: state.sidebarOpen,
      }),
    }
  )
);
