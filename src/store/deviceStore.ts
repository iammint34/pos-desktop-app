import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { DeviceConfig, SyncStatus } from '@/types';

interface DeviceState {
  deviceConfig: DeviceConfig | null;
  isRegistered: boolean;
  syncStatus: SyncStatus | null;
  isOnline: boolean;

  setDeviceConfig: (config: DeviceConfig | null) => void;
  setRegistered: (registered: boolean) => void;
  setSyncStatus: (status: SyncStatus | null) => void;
  setOnline: (online: boolean) => void;
  clear: () => void;
}

export const useDeviceStore = create<DeviceState>()(
  persist(
    (set) => ({
      deviceConfig: null,
      isRegistered: false,
      syncStatus: null,
      isOnline: true,

      setDeviceConfig: (config) => set({ deviceConfig: config, isRegistered: !!config }),
      setRegistered: (registered) => set({ isRegistered: registered }),
      setSyncStatus: (status) => set({ syncStatus: status, isOnline: status?.isOnline ?? false }),
      setOnline: (online) => set({ isOnline: online }),
      clear: () => set({ deviceConfig: null, isRegistered: false, syncStatus: null }),
    }),
    {
      name: 'device-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ deviceConfig: state.deviceConfig, isRegistered: state.isRegistered }),
    }
  )
);
