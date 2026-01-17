import { BrowserWindow } from 'electron';
import { generateReceiptHtml } from './receiptGenerator';

export interface PrinterInfo {
  name: string;
  displayName: string;
  description?: string;
  isDefault: boolean;
  status: number;
}

export interface PrintReceiptOptions {
  order: any;
  printerType: 'thermal' | 'desktop' | 'none';
  printerName: string | null;
  paperWidth?: '58mm' | '80mm';
  copies?: number;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
}

export interface PrintResult {
  success: boolean;
  error?: string;
}

export async function getAvailablePrinters(mainWindow: BrowserWindow): Promise<PrinterInfo[]> {
  try {
    const printers = await mainWindow.webContents.getPrintersAsync();
    return printers.map((printer) => ({
      name: printer.name,
      displayName: printer.displayName || printer.name,
      description: printer.description,
      isDefault: printer.isDefault,
      status: printer.status,
    }));
  } catch (error) {
    console.error('Error getting printers:', error);
    return [];
  }
}

export async function printReceipt(
  mainWindow: BrowserWindow,
  options: PrintReceiptOptions
): Promise<PrintResult> {
  const {
    order,
    printerType,
    printerName,
    paperWidth = '80mm',
    copies = 1,
    storeName,
    branchName,
    storeAddress,
    cashierName,
  } = options;

  if (printerType === 'none' || !printerName) {
    return { success: false, error: 'No printer configured' };
  }

  try {
    if (printerType === 'thermal') {
      return await printThermal(mainWindow, {
        order,
        printerName,
        paperWidth,
        copies,
        storeName,
        branchName,
        storeAddress,
        cashierName,
      });
    } else {
      return await printDesktop(mainWindow, {
        order,
        printerName,
        copies,
        storeName,
        branchName,
        storeAddress,
        cashierName,
      });
    }
  } catch (error) {
    console.error('Print error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown print error',
    };
  }
}

async function printThermal(
  mainWindow: BrowserWindow,
  options: {
    order: any;
    printerName: string;
    paperWidth: '58mm' | '80mm';
    copies: number;
    storeName?: string;
    branchName?: string;
    storeAddress?: string;
    cashierName?: string;
  }
): Promise<PrintResult> {
  const { order, printerName, paperWidth, copies, storeName, branchName, storeAddress, cashierName } = options;

  // Generate HTML optimized for thermal printing
  const html = generateReceiptHtml({
    order,
    paperWidth,
    storeName,
    branchName,
    storeAddress,
    cashierName,
    isThermal: true,
  });

  // Create a hidden window for printing
  const printWindow = new BrowserWindow({
    show: false,
    width: paperWidth === '58mm' ? 220 : 302,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    // Wait for content to be ready
    await new Promise((resolve) => setTimeout(resolve, 500));

    for (let i = 0; i < copies; i++) {
      await new Promise<void>((resolve, reject) => {
        printWindow.webContents.print(
          {
            silent: true,
            printBackground: true,
            deviceName: printerName,
            margins: { marginType: 'none' },
            pageSize: {
              width: paperWidth === '58mm' ? 58000 : 80000,
              height: 297000, // Will be cut based on content
            },
          },
          (success, errorType) => {
            if (success) {
              resolve();
            } else {
              reject(new Error(errorType || 'Print failed'));
            }
          }
        );
      });
    }

    return { success: true };
  } finally {
    printWindow.destroy();
  }
}

async function printDesktop(
  mainWindow: BrowserWindow,
  options: {
    order: any;
    printerName: string;
    copies: number;
    storeName?: string;
    branchName?: string;
    storeAddress?: string;
    cashierName?: string;
  }
): Promise<PrintResult> {
  const { order, printerName, copies, storeName, branchName, storeAddress, cashierName } = options;

  // Generate HTML for desktop printing (A4/Letter)
  const html = generateReceiptHtml({
    order,
    paperWidth: 'desktop',
    storeName,
    branchName,
    storeAddress,
    cashierName,
    isThermal: false,
  });

  // Create a hidden window for printing
  const printWindow = new BrowserWindow({
    show: false,
    width: 800,
    height: 1000,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);

    // Wait for content to be ready
    await new Promise((resolve) => setTimeout(resolve, 500));

    await new Promise<void>((resolve, reject) => {
      printWindow.webContents.print(
        {
          silent: true,
          printBackground: true,
          deviceName: printerName,
          copies,
        },
        (success, errorType) => {
          if (success) {
            resolve();
          } else {
            reject(new Error(errorType || 'Print failed'));
          }
        }
      );
    });

    return { success: true };
  } finally {
    printWindow.destroy();
  }
}

export async function testPrint(
  mainWindow: BrowserWindow,
  printerName: string,
  printerType: 'thermal' | 'desktop'
): Promise<PrintResult> {
  const testOrder = {
    id: 'test',
    orderNumber: '0000',
    orderType: 'DINE_IN',
    status: 'COMPLETED',
    userId: 'test',
    subtotal: 10.00,
    discountTotal: 0,
    taxTotal: 0.80,
    grandTotal: 10.80,
    createdAt: new Date().toISOString(),
    orderItems: [
      {
        id: 'test-item',
        orderId: 'test',
        itemName: 'Test Item',
        itemSku: 'TEST001',
        quantity: 1,
        unitPrice: 10.00,
        discountAmount: 0,
        taxAmount: 0.80,
        totalPrice: 10.00,
        isVoided: false,
      },
    ],
    discounts: [],
    payments: [
      {
        id: 'test-payment',
        orderId: 'test',
        paymentMethod: 'CASH',
        status: 'COMPLETED',
        amount: 10.80,
        tipAmount: 0,
        changeAmount: 0,
        processedAt: new Date().toISOString(),
      },
    ],
  };

  return printReceipt(mainWindow, {
    order: testOrder,
    printerType,
    printerName,
    paperWidth: '80mm',
    copies: 1,
    storeName: 'Test Store',
    branchName: 'Test Branch',
    storeAddress: '123 Test Street',
    cashierName: 'Test Cashier',
  });
}
