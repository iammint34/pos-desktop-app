/// <reference types="vite/client" />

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
}

interface PrintResult {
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
        testPrint: (printerName: string, printerType: 'thermal' | 'desktop') => Promise<PrintResult>;
      };
    };
  }
}

export {};
