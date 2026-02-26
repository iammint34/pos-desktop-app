import { BrowserWindow, app } from 'electron';
import { generateReceiptHtml } from './receiptGenerator';
import * as thermalPrinter from './thermalPrinter';
import * as fs from 'fs';
import * as path from 'path';

export interface PrinterInfo {
  name: string;
  displayName: string;
  description?: string;
  isDefault: boolean;
  status: number;
}

export interface BirConfig {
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
  nextInvoiceNumber?: number;
  grandTotalAccum?: number;
  zCounterNo?: number;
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
  showDialog?: boolean; // Use print dialog instead of silent print (for problematic drivers)
  useRawPrinting?: boolean; // Use raw ESC/POS commands (recommended for thermal printers)
  birConfig?: BirConfig;
  rewardsQrImage?: string;
}

export interface PrintResult {
  success: boolean;
  error?: string;
}

export async function getAvailablePrinters(mainWindow: BrowserWindow): Promise<PrinterInfo[]> {
  try {
    const printers = await mainWindow.webContents.getPrintersAsync();
    console.log('Available printers:', printers.map(p => ({ name: p.name, status: p.status, isDefault: p.isDefault })));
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
    birConfig,
    rewardsQrImage,
  } = options;

  if (printerType === 'none' || !printerName) {
    return { success: false, error: 'No printer configured' };
  }

  try {
    // Use raw ESC/POS printing for thermal printers if enabled
    if (printerType === 'thermal' && options.useRawPrinting) {
      return await printThermalRaw({
        order,
        printerName,
        paperWidth,
        copies,
        storeName,
        branchName,
        storeAddress,
        cashierName,
        birConfig,
        rewardsQrImage,
      });
    } else if (printerType === 'thermal') {
      return await printThermal(mainWindow, {
        order,
        printerName,
        paperWidth,
        copies,
        storeName,
        branchName,
        storeAddress,
        cashierName,
        showDialog: options.showDialog,
        birConfig,
        rewardsQrImage,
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
        showDialog: options.showDialog,
        birConfig,
        rewardsQrImage,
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

/**
 * Print receipt using raw ESC/POS commands (recommended for thermal printers)
 * Uses node-thermal-printer for proper formatting and alignment
 */
async function printThermalRaw(options: {
  order: any;
  printerName: string;
  paperWidth: '58mm' | '80mm';
  copies: number;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  birConfig?: BirConfig;
  rewardsQrImage?: string;
}): Promise<PrintResult> {
  const { order, printerName, paperWidth, copies, storeName, branchName, storeAddress, cashierName, birConfig, rewardsQrImage } = options;

  console.log(`[DEBUG printService] printThermalRaw called`);
  console.log(`[DEBUG printService] birConfig:`, JSON.stringify(birConfig, null, 2));
  console.log(`Printing ESC/POS receipt to: ${printerName}`);

  try {
    // Print each copy using thermalPrinter module
    for (let i = 0; i < copies; i++) {
      console.log(`Printing copy ${i + 1}/${copies}...`);
      const result = await thermalPrinter.printReceipt({
        order,
        paperWidth,
        printerName,
        storeName,
        branchName,
        storeAddress,
        cashierName,
        birConfig,
        rewardsQrImage,
      });

      if (!result.success) {
        return result;
      }
    }

    console.log('Raw ESC/POS print completed successfully');
    return { success: true };
  } catch (error) {
    console.error('Raw print error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Raw print failed',
    };
  }
}

/**
 * Print receipt using HTML rendering (fallback for when raw printing doesn't work)
 */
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
    showDialog?: boolean;
    birConfig?: BirConfig;
    rewardsQrImage?: string;
  }
): Promise<PrintResult> {
  const { order, printerName, paperWidth, copies, storeName, branchName, storeAddress, cashierName, showDialog, birConfig, rewardsQrImage } = options;

  // Verify printer exists and check its status
  const printers = await mainWindow.webContents.getPrintersAsync();
  const targetPrinter = printers.find(p => p.name === printerName);

  if (!targetPrinter) {
    console.error(`Printer not found: "${printerName}". Available: ${printers.map(p => p.name).join(', ')}`);
    return { success: false, error: `Printer "${printerName}" not found` };
  }

  console.log(`Printing to: ${printerName}, status: ${targetPrinter.status}, isDefault: ${targetPrinter.isDefault}`);

  // Status 0 = ready, other values may indicate issues
  if (targetPrinter.status !== 0) {
    console.warn(`Printer status is ${targetPrinter.status} (non-zero may indicate offline/error)`);
  }

  // Generate HTML optimized for thermal printing
  const html = generateReceiptHtml({
    order,
    paperWidth,
    storeName,
    branchName,
    storeAddress,
    cashierName,
    isThermal: true,
    birConfig,
    rewardsQrImage,
  });

  // Create window for printing
  // Note: Some printer drivers need the window to be shown briefly for content to render
  const printWindow = new BrowserWindow({
    show: false,
    width: paperWidth === '58mm' ? 400 : 500,
    height: 800,
    title: 'Print Receipt',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  // Write HTML to temp file (some drivers work better with file:// URLs)
  const tempDir = app.getPath('temp');
  const tempFile = path.join(tempDir, `receipt-${Date.now()}.html`);

  try {
    fs.writeFileSync(tempFile, html, 'utf-8');
    console.log(`Receipt HTML written to: ${tempFile}`);

    // Load from file
    const loadPromise = new Promise<void>((resolve) => {
      printWindow.webContents.once('did-finish-load', () => {
        console.log('did-finish-load fired');
        resolve();
      });
    });

    await printWindow.loadFile(tempFile);
    await loadPromise;

    // Show window briefly off-screen to force rendering
    printWindow.setPosition(-10000, -10000);
    printWindow.showInactive();

    // Wait for rendering to complete
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Verify content is rendered
    const bodyHeight = await printWindow.webContents.executeJavaScript('document.body.scrollHeight');
    console.log(`Content rendered, body height: ${bodyHeight}px`);

    if (bodyHeight < 50) {
      console.warn('Warning: Body height is very small, content may not have rendered');
    }

    printWindow.hide();

    console.log('Content ready, starting print...');

    for (let i = 0; i < copies; i++) {
      console.log(`Sending print job ${i + 1}/${copies} to ${printerName} (dialog: ${showDialog})...`);
      await new Promise<void>((resolve, reject) => {
        printWindow.webContents.print(
          {
            silent: !showDialog,
            printBackground: true,
            deviceName: printerName,
            margins: { marginType: 'none' },
            preferCssPageSize: true, // Use CSS-defined page size
            scaleFactor: 100, // No scaling
          },
          (success, errorType) => {
            console.log(`Print job result: success=${success}, errorType=${errorType || 'none'}`);
            if (success) {
              resolve();
            } else {
              reject(new Error(errorType || 'Print failed or cancelled'));
            }
          }
        );
      });
    }

    console.log('All print jobs sent successfully');
    return { success: true };
  } finally {
    printWindow.destroy();
    // Clean up temp file
    try {
      fs.unlinkSync(tempFile);
    } catch (e) {
      // Ignore cleanup errors
    }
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
    showDialog?: boolean;
    birConfig?: BirConfig;
    rewardsQrImage?: string;
  }
): Promise<PrintResult> {
  const { order, printerName, copies, storeName, branchName, storeAddress, cashierName, showDialog, birConfig, rewardsQrImage } = options;

  // Verify printer exists and check its status
  const printers = await mainWindow.webContents.getPrintersAsync();
  const targetPrinter = printers.find(p => p.name === printerName);

  if (!targetPrinter) {
    console.error(`Printer not found: "${printerName}". Available: ${printers.map(p => p.name).join(', ')}`);
    return { success: false, error: `Printer "${printerName}" not found` };
  }

  console.log(`Printing to desktop printer: ${printerName}, status: ${targetPrinter.status}, isDefault: ${targetPrinter.isDefault}`);

  if (targetPrinter.status !== 0) {
    console.warn(`Printer status is ${targetPrinter.status} (non-zero may indicate offline/error)`);
  }

  // Generate HTML for desktop printing (A4/Letter)
  const html = generateReceiptHtml({
    order,
    paperWidth: 'desktop',
    storeName,
    branchName,
    storeAddress,
    cashierName,
    isThermal: false,
    birConfig,
    rewardsQrImage,
  });

  // Create window for printing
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
    // Load HTML content
    console.log('Loading receipt HTML for desktop print...');

    const loadPromise = new Promise<void>((resolve) => {
      printWindow.webContents.once('did-finish-load', () => {
        console.log('did-finish-load fired');
        resolve();
      });
    });

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    await loadPromise;

    // Show window briefly off-screen to force rendering
    printWindow.setPosition(-10000, -10000);
    printWindow.showInactive();

    // Wait for rendering
    await new Promise((resolve) => setTimeout(resolve, 500));

    // Verify content is rendered
    const bodyHeight = await printWindow.webContents.executeJavaScript('document.body.scrollHeight');
    console.log(`Content rendered, body height: ${bodyHeight}px`);

    printWindow.hide();

    console.log(`Sending desktop print job (${copies} copies) to ${printerName} (dialog: ${showDialog})...`);
    await new Promise<void>((resolve, reject) => {
      printWindow.webContents.print(
        {
          silent: !showDialog, // Use print dialog if showDialog is true
          printBackground: true,
          deviceName: printerName,
          copies,
        },
        (success, errorType) => {
          console.log(`Desktop print job result: success=${success}, errorType=${errorType || 'none'}`);
          if (success) {
            resolve();
          } else {
            reject(new Error(errorType || 'Print failed or cancelled'));
          }
        }
      );
    });

    console.log('Desktop print job sent successfully');
    return { success: true };
  } finally {
    printWindow.destroy();
  }
}

export async function testPrint(
  mainWindow: BrowserWindow,
  printerName: string,
  printerType: 'thermal' | 'desktop',
  showDialog: boolean = false,
  useRawPrinting: boolean = false
): Promise<PrintResult> {
  // If raw printing is requested for thermal, use thermalPrinter test
  if (printerType === 'thermal' && useRawPrinting) {
    console.log('Testing raw ESC/POS printing via thermalPrinter...');
    return thermalPrinter.testPrint(printerName, '58mm');
  }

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

  // If showDialog is true, use the print dialog instead of silent printing
  if (showDialog) {
    return testPrintWithDialog(mainWindow, printerName, printerType, testOrder);
  }

  return printReceipt(mainWindow, {
    order: testOrder,
    printerType,
    printerName,
    paperWidth: printerType === 'thermal' ? '58mm' : '80mm',
    copies: 1,
    storeName: 'Test Store',
    branchName: 'Test Branch',
    storeAddress: '123 Test Street',
    cashierName: 'Test Cashier',
  });
}

// Test print with dialog visible for debugging
async function testPrintWithDialog(
  mainWindow: BrowserWindow,
  printerName: string,
  printerType: 'thermal' | 'desktop',
  order: any
): Promise<PrintResult> {
  const html = generateReceiptHtml({
    order,
    paperWidth: printerType === 'thermal' ? '58mm' : 'desktop',
    storeName: 'Test Store',
    branchName: 'Test Branch',
    storeAddress: '123 Test Street',
    cashierName: 'Test Cashier',
    isThermal: printerType === 'thermal',
  });

  const printWindow = new BrowserWindow({
    show: true,
    width: 500,
    height: 600,
    title: 'Test Print Preview',
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
    },
  });

  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    await new Promise((resolve) => setTimeout(resolve, 500));

    console.log('Opening print dialog for testing...');

    return new Promise((resolve) => {
      printWindow.webContents.print(
        {
          silent: false, // Show the print dialog!
          printBackground: true,
          deviceName: printerName,
        },
        (success, errorType) => {
          console.log(`Print dialog result: success=${success}, errorType=${errorType || 'none'}`);
          printWindow.destroy();
          resolve({
            success,
            error: success ? undefined : (errorType || 'Print cancelled or failed'),
          });
        }
      );
    });
  } catch (error) {
    printWindow.destroy();
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    };
  }
}

// ============================================================
// KITCHEN ORDER TICKET
// ============================================================

export interface PrintKitchenOrderOptions {
  order: any;
  printerName: string;
  paperWidth?: '58mm' | '80mm';
  copies?: number;
  storeName?: string;
  branchName?: string;
}

/**
 * Print kitchen order ticket (checklist for kitchen staff)
 */
export async function printKitchenOrder(
  options: PrintKitchenOrderOptions
): Promise<PrintResult> {
  const {
    order,
    printerName,
    paperWidth = '80mm',
    copies = 1,
    storeName,
    branchName,
  } = options;

  if (!printerName) {
    return { success: false, error: 'No printer configured' };
  }

  console.log(`Printing kitchen order to: ${printerName}`);

  try {
    for (let i = 0; i < copies; i++) {
      console.log(`Printing kitchen order copy ${i + 1}/${copies}...`);
      const result = await thermalPrinter.printKitchenOrder({
        order,
        paperWidth,
        printerName,
        storeName,
        branchName,
      });

      if (!result.success) {
        return result;
      }
    }

    console.log('Kitchen order print completed successfully');
    return { success: true };
  } catch (error) {
    console.error('Kitchen order print error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Kitchen order print failed',
    };
  }
}
