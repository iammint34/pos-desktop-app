import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { PrintSettings, PrinterType, ThermalPaperWidth } from '@/types';

interface PrintState extends PrintSettings {
  setPrinterType: (type: PrinterType) => void;
  setThermalPrinterName: (name: string | null) => void;
  setThermalPaperWidth: (width: ThermalPaperWidth) => void;
  setDesktopPrinterName: (name: string | null) => void;
  setAutoPrintAfterPayment: (enabled: boolean) => void;
  setAutoPrintKitchenAfterOrder: (enabled: boolean) => void;
  setAutoPrintKitchenAfterPayment: (enabled: boolean) => void;
  setPrintCopies: (copies: number) => void;
  setUsePrintDialog: (enabled: boolean) => void;
  setUseRawPrinting: (enabled: boolean) => void;
  reset: () => void;
}

const defaultSettings: PrintSettings = {
  printerType: 'none',
  thermalPrinterName: null,
  thermalPaperWidth: '80mm',
  desktopPrinterName: null,
  autoPrintAfterPayment: false,
  autoPrintKitchenAfterOrder: false,
  autoPrintKitchenAfterPayment: false,
  printCopies: 1,
  usePrintDialog: false,
  useRawPrinting: true, // Use raw ESC/POS (recommended for thermal printers)
};

export const usePrintStore = create<PrintState>()(
  persist(
    (set) => ({
      ...defaultSettings,

      setPrinterType: (type) => set({ printerType: type }),
      setThermalPrinterName: (name) => set({ thermalPrinterName: name }),
      setThermalPaperWidth: (width) => set({ thermalPaperWidth: width }),
      setDesktopPrinterName: (name) => set({ desktopPrinterName: name }),
      setAutoPrintAfterPayment: (enabled) => set({ autoPrintAfterPayment: enabled }),
      setAutoPrintKitchenAfterOrder: (enabled) => set({ autoPrintKitchenAfterOrder: enabled }),
      setAutoPrintKitchenAfterPayment: (enabled) => set({ autoPrintKitchenAfterPayment: enabled }),
      setPrintCopies: (copies) => set({ printCopies: Math.max(1, Math.min(5, copies)) }),
      setUsePrintDialog: (enabled) => set({ usePrintDialog: enabled }),
      setUseRawPrinting: (enabled) => set({ useRawPrinting: enabled }),
      reset: () => set(defaultSettings),
    }),
    {
      name: 'print-settings',
      storage: createJSONStorage(() => localStorage),
    }
  )
);
