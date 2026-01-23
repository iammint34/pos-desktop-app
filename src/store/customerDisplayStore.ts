import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CustomerDisplaySettings, Order } from '@/types';

interface CustomerDisplayState {
  // Settings (persisted)
  settings: CustomerDisplaySettings;

  // Runtime state (not persisted)
  isWindowOpen: boolean;
  currentOrder: Order | null;

  // Actions
  setSettings: (settings: Partial<CustomerDisplaySettings>) => void;
  setEnabled: (enabled: boolean) => void;
  setDisplayId: (displayId: number | null) => void;
  setAdImages: (images: string[]) => void;
  addAdImage: (image: string) => void;
  removeAdImage: (index: number) => void;
  setWindowOpen: (isOpen: boolean) => void;
  setCurrentOrder: (order: Order | null) => void;
  updateOrderItems: (order: Order) => void;
  clearOrder: () => void;
}

const defaultSettings: CustomerDisplaySettings = {
  enabled: false,
  displayId: null,
  idleTimeoutSeconds: 30,
  adImages: [],
  adIntervalSeconds: 5,
  showStoreName: true,
  backgroundColor: '#1e3a5f',
  accentColor: '#3b82f6',
};

export const useCustomerDisplayStore = create<CustomerDisplayState>()(
  persist(
    (set) => ({
      settings: defaultSettings,
      isWindowOpen: false,
      currentOrder: null,

      setSettings: (newSettings) =>
        set((state) => ({
          settings: { ...state.settings, ...newSettings },
        })),

      setEnabled: (enabled) =>
        set((state) => ({
          settings: { ...state.settings, enabled },
        })),

      setDisplayId: (displayId) =>
        set((state) => ({
          settings: { ...state.settings, displayId },
        })),

      setAdImages: (adImages) =>
        set((state) => ({
          settings: { ...state.settings, adImages },
        })),

      addAdImage: (image) =>
        set((state) => ({
          settings: {
            ...state.settings,
            adImages: [...state.settings.adImages, image],
          },
        })),

      removeAdImage: (index) =>
        set((state) => ({
          settings: {
            ...state.settings,
            adImages: state.settings.adImages.filter((_, i) => i !== index),
          },
        })),

      setWindowOpen: (isWindowOpen) => set({ isWindowOpen }),

      setCurrentOrder: (currentOrder) => set({ currentOrder }),

      updateOrderItems: (order) =>
        set((state) => {
          if (state.currentOrder?.id === order.id) {
            return { currentOrder: order };
          }
          return state;
        }),

      clearOrder: () => set({ currentOrder: null }),
    }),
    {
      name: 'pos-customer-display',
      partialize: (state) => ({ settings: state.settings }),
    }
  )
);
