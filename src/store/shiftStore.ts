import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { Shift, CashMovement, ShiftSummary, OpenShiftDto, CloseShiftDto, CashInDto, CashOutDto, PaidOutDto, CashDropDto } from '@/types';
import { shiftsApi } from '@/api';

// Helper to normalize numeric values from API (handles Decimal/string)
const normalizeShiftSummary = (summary: ShiftSummary | undefined): ShiftSummary | undefined => {
  if (!summary) return undefined;
  return {
    openingCash: Number(summary.openingCash) || 0,
    totalCashSales: Number(summary.totalCashSales) || 0,
    totalChangeGiven: Number(summary.totalChangeGiven) || 0,
    totalCashRefunds: Number(summary.totalCashRefunds) || 0,
    totalTips: Number(summary.totalTips) || 0,
    totalPaidOuts: Number(summary.totalPaidOuts) || 0,
    totalDrops: Number(summary.totalDrops) || 0,
    totalCashIn: Number(summary.totalCashIn) || 0,
    expectedCash: Number(summary.expectedCash) || 0,
    orderCount: Number(summary.orderCount) || 0,
  };
};

const normalizeShift = (shift: Shift & { summary?: ShiftSummary }): Shift & { summary?: ShiftSummary } => {
  return {
    ...shift,
    openingCash: Number(shift.openingCash) || 0,
    closingCash: shift.closingCash != null ? Number(shift.closingCash) : undefined,
    expectedCash: shift.expectedCash != null ? Number(shift.expectedCash) : undefined,
    variance: shift.variance != null ? Number(shift.variance) : undefined,
    summary: normalizeShiftSummary(shift.summary),
  };
};

interface ShiftState {
  currentShift: (Shift & { summary?: ShiftSummary }) | null;
  movements: CashMovement[];
  isLoading: boolean;
  error: string | null;
  shiftRequired: boolean; // Config flag - if true, requires open shift to create orders

  // Actions
  setShift: (shift: (Shift & { summary?: ShiftSummary }) | null) => void;
  setMovements: (movements: CashMovement[]) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  setShiftRequired: (required: boolean) => void;

  // API Actions
  fetchCurrentShift: () => Promise<void>;
  openShift: (dto: OpenShiftDto) => Promise<Shift>;
  closeShift: (dto: CloseShiftDto) => Promise<Shift & { summary: ShiftSummary }>;
  cashIn: (dto: CashInDto) => Promise<CashMovement>;
  cashOut: (dto: CashOutDto) => Promise<CashMovement>;
  paidOut: (dto: PaidOutDto) => Promise<CashMovement>;
  cashDrop: (dto: CashDropDto) => Promise<CashMovement>;
  fetchMovements: () => Promise<void>;
  refreshSummary: () => Promise<void>;
}

export const useShiftStore = create<ShiftState>()(
  persist(
    (set, get) => ({
      currentShift: null,
      movements: [],
      isLoading: false,
      error: null,
      shiftRequired: false, // Default: shifts are optional

      setShift: (shift) => set({ currentShift: shift }),
      setMovements: (movements) => set({ movements }),
      setLoading: (loading) => set({ isLoading: loading }),
      setError: (error) => set({ error }),
      setShiftRequired: (required) => set({ shiftRequired: required }),

      fetchCurrentShift: async () => {
        set({ isLoading: true, error: null });
        try {
          const shift = await shiftsApi.getCurrent();
          set({ currentShift: shift ? normalizeShift(shift) : null, isLoading: false });
          if (shift) {
            // Also fetch movements
            const movements = await shiftsApi.getMovements(shift.id);
            set({ movements });
          } else {
            set({ movements: [] });
          }
        } catch (error) {
          // Clear persisted shift state on fetch failure to prevent stale
          // localStorage data from showing a shift that no longer exists
          set({
            currentShift: null,
            movements: [],
            error: error instanceof Error ? error.message : 'Failed to fetch current shift',
            isLoading: false,
          });
        }
      },

      openShift: async (dto: OpenShiftDto) => {
        set({ isLoading: true, error: null });
        try {
          const shift = await shiftsApi.open(dto);
          const normalized = normalizeShift(shift);
          set({ currentShift: normalized, movements: [], isLoading: false });
          return normalized;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to open shift';
          set({ error: errorMessage, isLoading: false });
          throw error;
        }
      },

      closeShift: async (dto: CloseShiftDto) => {
        set({ isLoading: true, error: null });
        try {
          const result = await shiftsApi.close(dto);
          const normalized = normalizeShift(result) as Shift & { summary: ShiftSummary };
          set({ currentShift: null, movements: [], isLoading: false });
          return normalized;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to close shift';
          // If backend returns 400 (no open shift), clear stale local state
          const status = (error as { response?: { status?: number } })?.response?.status;
          if (status === 400) {
            set({ currentShift: null, movements: [], error: errorMessage, isLoading: false });
          } else {
            set({ error: errorMessage, isLoading: false });
          }
          throw error;
        }
      },

      cashIn: async (dto: CashInDto) => {
        set({ isLoading: true, error: null });
        try {
          const movement = await shiftsApi.cashIn(dto);
          const { movements } = get();
          set({
            movements: [...movements, movement],
            isLoading: false,
          });
          // Refresh summary
          await get().refreshSummary();
          return movement;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to add cash';
          set({ error: errorMessage, isLoading: false });
          throw error;
        }
      },

      cashOut: async (dto: CashOutDto) => {
        set({ isLoading: true, error: null });
        try {
          const movement = await shiftsApi.cashOut(dto);
          const { movements } = get();
          set({
            movements: [...movements, movement],
            isLoading: false,
          });
          await get().refreshSummary();
          return movement;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to remove cash';
          set({ error: errorMessage, isLoading: false });
          throw error;
        }
      },

      paidOut: async (dto: PaidOutDto) => {
        set({ isLoading: true, error: null });
        try {
          const movement = await shiftsApi.paidOut(dto);
          const { movements } = get();
          set({
            movements: [...movements, movement],
            isLoading: false,
          });
          await get().refreshSummary();
          return movement;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to process paid out';
          set({ error: errorMessage, isLoading: false });
          throw error;
        }
      },

      cashDrop: async (dto: CashDropDto) => {
        set({ isLoading: true, error: null });
        try {
          const movement = await shiftsApi.cashDrop(dto);
          const { movements } = get();
          set({
            movements: [...movements, movement],
            isLoading: false,
          });
          await get().refreshSummary();
          return movement;
        } catch (error) {
          const errorMessage = error instanceof Error ? error.message : 'Failed to process cash drop';
          set({ error: errorMessage, isLoading: false });
          throw error;
        }
      },

      fetchMovements: async () => {
        const { currentShift } = get();
        if (!currentShift) return;

        try {
          const movements = await shiftsApi.getMovements(currentShift.id);
          set({ movements });
        } catch (error) {
          console.error('Failed to fetch movements:', error);
        }
      },

      refreshSummary: async () => {
        const { currentShift } = get();
        if (!currentShift) return;

        try {
          const result = await shiftsApi.getSummary(currentShift.id);
          set({
            currentShift: {
              ...currentShift,
              summary: normalizeShiftSummary(result.summary),
            },
          });
        } catch (error) {
          console.error('Failed to refresh summary:', error);
        }
      },
    }),
    {
      name: 'shift-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        currentShift: state.currentShift,
        shiftRequired: state.shiftRequired,
      }),
    }
  )
);
