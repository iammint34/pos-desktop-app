import { contextBridge, ipcRenderer } from 'electron';

// Printer types for IPC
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

// Expose protected methods to the renderer process
contextBridge.exposeInMainWorld('electronAPI', {
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  minimize: () => ipcRenderer.invoke('app:minimize'),
  maximize: () => ipcRenderer.invoke('app:maximize'),
  close: () => ipcRenderer.invoke('app:close'),
  isMaximized: () => ipcRenderer.invoke('app:isMaximized'),

  // Print APIs
  print: {
    getAvailablePrinters: (): Promise<PrinterInfo[]> =>
      ipcRenderer.invoke('print:getAvailablePrinters'),
    printReceipt: (options: PrintReceiptOptions): Promise<PrintResult> =>
      ipcRenderer.invoke('print:printReceipt', options),
    testPrint: (printerName: string, printerType: 'thermal' | 'desktop'): Promise<PrintResult> =>
      ipcRenderer.invoke('print:testPrint', printerName, printerType),
  },
});

// Type declaration for the exposed API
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
