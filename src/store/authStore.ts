import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { User } from '@/types';
import apiClient from '@/api/client';

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  setUser: (user: User | null) => void;
  login: (user: User, token: string) => void;
  logout: () => void;
  setLoading: (loading: boolean) => void;
  hasPermission: (code: string) => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      setUser: (user) => set({ user, isAuthenticated: !!user }),

      login: (user, token) => {
        apiClient.setToken(token);
        set({ user, isAuthenticated: true });
      },

      logout: () => {
        apiClient.clearToken();
        set({ user: null, isAuthenticated: false });
      },

      setLoading: (loading) => set({ isLoading: loading }),

      hasPermission: (code: string): boolean => {
        const { user } = get();
        if (!user) return false;

        // If permissions array is populated, use it for fine-grained check
        if (user.permissions && user.permissions.length > 0) {
          return user.permissions.includes(code);
        }

        // Fallback: if no permissions synced, use role-based check
        // MANAGER gets all permissions, STAFF gets none of the gated ones
        return user.role === 'MANAGER';
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ user: state.user, isAuthenticated: state.isAuthenticated }),
    }
  )
);
