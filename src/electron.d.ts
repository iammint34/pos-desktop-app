/**
 * Type declarations for Electron API exposed via preload
 */

interface PrinterInfo {
  name: string;
  displayName: string;
  description?: string;
  isDefault: boolean;
  status: number;
}

interface PrintReceiptOptions {
  order: unknown;
  printerType: 'thermal' | 'desktop' | 'none';
  printerName: string | null;
  paperWidth?: '58mm' | '80mm';
  copies?: number;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  showDialog?: boolean;
  useRawPrinting?: boolean;
  birConfig?: {
    registeredName: string;
    registeredAddress: string;
    vatTin: string;
    min: string;
    serialNumber: string;
    permitNumber: string;
    ptuNo: string;
    ptuDateIssued: string;
    ptuValidUntil: string;
    accreditationNo: string;
    isVatRegistered: boolean;
    nextInvoiceNumber: number;
    grandTotalAccum: number;
    zCounterNo: number;
  };
  rewardsQrImage?: string;
}

interface PrintResult {
  success: boolean;
  error?: string;
}

interface PrintKitchenOrderOptions {
  order: unknown;
  printerName: string;
  paperWidth?: '58mm' | '80mm';
  copies?: number;
  storeName?: string;
  branchName?: string;
}

interface DisplayInfo {
  id: number;
  label: string;
  bounds: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
  isPrimary: boolean;
}

interface DisplayResult {
  success: boolean;
  error?: string;
}

declare global {
  interface Window {
    electronAPI: {
      getVersion: () => Promise<string>;
      minimize: () => Promise<void>;
      maximize: () => Promise<void>;
      close: () => Promise<void>;
      isMaximized: () => Promise<boolean>;
      print: {
        getAvailablePrinters: () => Promise<PrinterInfo[]>;
        printReceipt: (options: PrintReceiptOptions) => Promise<PrintResult>;
        testPrint: (
          printerName: string,
          printerType: 'thermal' | 'desktop',
          showDialog?: boolean,
          useRawPrinting?: boolean
        ) => Promise<PrintResult>;
        printKitchenOrder: (options: PrintKitchenOrderOptions) => Promise<PrintResult>;
      };
      dialog: {
        selectImages: () => Promise<string[]>;
      };
      display: {
        getAvailableDisplays: () => Promise<DisplayInfo[]>;
        openCustomerDisplay: (displayId: number) => Promise<DisplayResult>;
        closeCustomerDisplay: () => Promise<DisplayResult>;
        isOpen: () => Promise<boolean>;
        sendToCustomerDisplay: (channel: string, data: unknown) => Promise<DisplayResult>;
        onDisplayClosed: (callback: () => void) => () => void;
        onOrderUpdate: (callback: (order: unknown) => void) => () => void;
        onModeChange: (callback: (mode: 'idle' | 'order') => void) => () => void;
        onSettingsUpdate: (callback: (settings: unknown) => void) => () => void;
        onDisplayChanged: (callback: () => void) => () => void;
      };
    };
  }
}

export {};
