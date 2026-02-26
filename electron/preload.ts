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
  showDialog?: boolean; // Use print dialog instead of silent printing
  useRawPrinting?: boolean; // Use raw ESC/POS commands for thermal printers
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

// Display types for IPC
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
    testPrint: (printerName: string, printerType: 'thermal' | 'desktop', showDialog: boolean = false, useRawPrinting: boolean = false): Promise<PrintResult> =>
      ipcRenderer.invoke('print:testPrint', printerName, printerType, showDialog, useRawPrinting),
    printKitchenOrder: (options: PrintKitchenOrderOptions): Promise<PrintResult> =>
      ipcRenderer.invoke('print:printKitchenOrder', options),
  },

  // Dialog APIs
  dialog: {
    selectImages: (): Promise<string[]> =>
      ipcRenderer.invoke('dialog:selectImages'),
  },

  // Customer Display APIs
  display: {
    getAvailableDisplays: (): Promise<DisplayInfo[]> =>
      ipcRenderer.invoke('display:getAvailableDisplays'),
    openCustomerDisplay: (displayId: number): Promise<DisplayResult> =>
      ipcRenderer.invoke('display:openCustomerDisplay', displayId),
    closeCustomerDisplay: (): Promise<DisplayResult> =>
      ipcRenderer.invoke('display:closeCustomerDisplay'),
    isOpen: (): Promise<boolean> =>
      ipcRenderer.invoke('display:isOpen'),
    sendToCustomerDisplay: (channel: string, data: unknown): Promise<DisplayResult> =>
      ipcRenderer.invoke('display:sendToCustomerDisplay', channel, data),
    onDisplayClosed: (callback: () => void) => {
      ipcRenderer.on('display:closed', callback);
      return () => ipcRenderer.removeListener('display:closed', callback);
    },
    // Listeners for customer display window
    onOrderUpdate: (callback: (order: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, order: unknown) => callback(order);
      ipcRenderer.on('customer-display:order-update', handler);
      return () => ipcRenderer.removeListener('customer-display:order-update', handler);
    },
    onModeChange: (callback: (mode: 'idle' | 'order') => void) => {
      const handler = (_event: Electron.IpcRendererEvent, mode: 'idle' | 'order') => callback(mode);
      ipcRenderer.on('customer-display:mode-change', handler);
      return () => ipcRenderer.removeListener('customer-display:mode-change', handler);
    },
    onSettingsUpdate: (callback: (settings: unknown) => void) => {
      const handler = (_event: Electron.IpcRendererEvent, settings: unknown) => callback(settings);
      ipcRenderer.on('customer-display:settings-update', handler);
      return () => ipcRenderer.removeListener('customer-display:settings-update', handler);
    },
    onDisplayChanged: (callback: () => void) => {
      const handler = () => callback();
      ipcRenderer.on('display:changed', handler);
      return () => ipcRenderer.removeListener('display:changed', handler);
    },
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
        printReceipt: (options: {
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
        }) => Promise<PrintResult>;
        testPrint: (printerName: string, printerType: 'thermal' | 'desktop', showDialog?: boolean, useRawPrinting?: boolean) => Promise<PrintResult>;
        printKitchenOrder: (options: {
          order: unknown;
          printerName: string;
          paperWidth?: '58mm' | '80mm';
          copies?: number;
          storeName?: string;
          branchName?: string;
        }) => Promise<PrintResult>;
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
