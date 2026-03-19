import { create } from 'zustand'
import type { AuthUser } from '@/types'

interface AuthStore {
  user: AuthUser | null
  isAuthenticated: boolean
  isHydrated: boolean
  setUser: (user: AuthUser) => void
  finishHydration: () => void
  clearUser: () => void
  /** Alias for clearUser — keeps TopBar/existing code compatible */
  logout: () => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isAuthenticated: false,
  isHydrated: false,
  setUser: (user) => set({ user, isAuthenticated: true, isHydrated: true }),
  finishHydration: () => set({ isHydrated: true }),
  clearUser: () => set({ user: null, isAuthenticated: false, isHydrated: true }),
  logout: () => set({ user: null, isAuthenticated: false, isHydrated: true }),
}))
