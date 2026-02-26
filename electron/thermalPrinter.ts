/**
 * Thermal Printer Service using node-thermal-printer
 *
 * Uses node-thermal-printer to generate ESC/POS commands,
 * writes to temp file, then sends via PowerShell raw printing.
 *
 * Based on implementation from Node-projects/printer
 */

// @ts-ignore
import ThermalPrinter from 'node-thermal-printer';
import { sendRawToPrinter } from './rawPrinter';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

// @ts-ignore
const { printer: Printer, types: PrinterTypes } = ThermalPrinter;

// ============================================================
// CONFIGURATION
// ============================================================

// Characters per line by paper width
const PRINTER_WIDTH = {
  '58mm': 32,
  '80mm': 48,
};

// ============================================================
// TYPE DEFINITIONS
// ============================================================

interface OrderItem {
  itemName: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  isVoided: boolean;
}

interface Payment {
  paymentMethod: string;
  amount: number;
  tipAmount: number;
  changeAmount: number;
}

interface OrderDiscount {
  discountName: string;
  discountAmount: number;
}

interface Order {
  orderNumber: string;
  invoiceNumber?: string;
  orderType: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  createdAt: string;
  closedAt?: string;
  customerName?: string;
  customerPhone?: string;
  orderItems?: OrderItem[];
  discounts?: OrderDiscount[];
  payments?: Payment[];
  // BIR VAT Breakdown
  vatableSales?: number;
  vatAmount?: number;
  vatExemptSales?: number;
  zeroRatedSales?: number;
  // B2B Customer Info
  customerTin?: string;
  customerBusinessName?: string;
  customerBusinessAddress?: string;
}

interface BirConfig {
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
}

interface ReceiptOptions {
  order: Order;
  paperWidth: '58mm' | '80mm';
  printerName: string;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  birConfig?: BirConfig;
  rewardsQrImage?: string;
}

interface PrintResult {
  success: boolean;
  error?: string;
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function formatCurrency(amount: number): string {
  return Number(amount || 0).toFixed(2);
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-PH', {
      month: '2-digit',
      day: '2-digit',
      year: 'numeric',
    });
  } catch {
    return dateStr || '';
  }
}

function formatTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-PH', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  } catch {
    return '';
  }
}

function formatOrderType(type: string): string {
  return (type || '').replace(/_/g, ' ');
}

function formatPaymentMethod(method: string): string {
  return (method || '').replace(/_/g, ' ');
}

// ============================================================
// PRINTER CLASS
// ============================================================

class ThermalPrinter58mm {
  private printer: any;
  private tempFile: string;
  private printerName: string;

  constructor(printerName: string, width: number = PRINTER_WIDTH) {
    this.printerName = printerName;
    this.tempFile = path.join(os.tmpdir(), `thermal_print_${Date.now()}.bin`);

    this.printer = new Printer({
      type: PrinterTypes.EPSON,
      interface: 'file:' + this.tempFile,
      characterSet: 'PC437_USA',
      removeSpecialCharacters: false,
      lineCharacter: '-',
      width: width,
    });
  }

  alignLeft() {
    this.printer.alignLeft();
    return this;
  }

  alignCenter() {
    this.printer.alignCenter();
    return this;
  }

  alignRight() {
    this.printer.alignRight();
    return this;
  }

  bold(enabled = true) {
    this.printer.bold(enabled);
    return this;
  }

  setTextSize(height = 0, width = 0) {
    this.printer.setTextSize(height, width);
    return this;
  }

  setTextNormal() {
    this.printer.setTextNormal();
    return this;
  }

  println(text: string) {
    this.printer.println(text);
    return this;
  }

  newLine(count = 1) {
    for (let i = 0; i < count; i++) {
      this.printer.newLine();
    }
    return this;
  }

  drawLine(character = '-') {
    this.printer.drawLine(character);
    return this;
  }

  leftRight(left: string, right: string) {
    this.printer.leftRight(left, right);
    return this;
  }

  cut(partial = true) {
    if (partial) {
      this.printer.partialCut();
    } else {
      this.printer.cut();
    }
    return this;
  }

  async printImage(base64DataUrl: string) {
    // Strip data URL prefix if present
    const base64 = base64DataUrl.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64, 'base64');
    await this.printer.printImageBuffer(buffer);
    return this;
  }

  openCashDrawer() {
    this.printer.openCashDrawer();
    return this;
  }

  clear() {
    this.printer.clear();
    return this;
  }

  getBuffer(): Buffer {
    return this.printer.getBuffer();
  }

  async execute(): Promise<PrintResult> {
    try {
      // Get buffer and send via raw printer
      const buffer = this.getBuffer();
      console.log(`Generated ${buffer.length} bytes of ESC/POS data`);

      // Send to printer
      const result = await sendRawToPrinter(this.printerName, buffer);
      return result;
    } catch (error) {
      console.error('Print execution failed:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Print failed',
      };
    }
  }
}

// ============================================================
// MAIN PRINT FUNCTION (BIR COMPLIANT)
// ============================================================

export async function printReceipt(options: ReceiptOptions): Promise<PrintResult> {
  const {
    order,
    paperWidth = '80mm',
    printerName,
    storeName = 'Store',
    branchName,
    storeAddress,
    cashierName,
    birConfig,
    rewardsQrImage,
  } = options;

  console.log('[DEBUG thermalPrinter] printReceipt called with birConfig:', JSON.stringify(birConfig, null, 2));

  const hasBirConfig = !!birConfig;
  const isVatRegistered = birConfig?.isVatRegistered ?? true;
  const width = PRINTER_WIDTH[paperWidth] || 48;
  console.log('[DEBUG thermalPrinter] hasBirConfig:', hasBirConfig, 'isVatRegistered:', isVatRegistered, 'width:', width);
  const transactionDate = order.closedAt || order.createdAt;

  try {
    const printer = new ThermalPrinter58mm(printerName, width);
    printer.clear();

    // ----------------------------------------------------------
    // HEADER (BIR Compliant)
    // ----------------------------------------------------------
    printer.alignCenter();
    printer.bold(true);
    printer.setTextSize(1, 1);
    printer.println(birConfig?.registeredName || storeName);
    printer.setTextNormal();
    printer.bold(false);

    if (branchName) {
      printer.println(branchName);
    }
    printer.println(birConfig?.registeredAddress || storeAddress || '');

    // BIR Required Fields - only print if values exist
    if (hasBirConfig) {
      const hasBirValues = birConfig.vatTin || birConfig.min || birConfig.serialNumber || birConfig.permitNumber;
      if (hasBirValues) {
        printer.newLine();
        if (birConfig.vatTin) {
          printer.println(`VAT REG TIN: ${birConfig.vatTin}`);
        }
        if (birConfig.min) {
          printer.println(`MIN: ${birConfig.min}`);
        }
        if (birConfig.serialNumber) {
          printer.println(`S/N: ${birConfig.serialNumber}`);
        }
        if (birConfig.permitNumber) {
          printer.println(`Permit No.: ${birConfig.permitNumber}`);
        }
      }
    }

    printer.newLine();
    printer.bold(true);
    printer.println(isVatRegistered ? 'VAT REGISTERED' : 'NON-VAT');
    printer.bold(false);

    printer.drawLine();

    // ----------------------------------------------------------
    // ORDER INFO (with BIR Invoice Number)
    // ----------------------------------------------------------
    printer.alignCenter();

    if (order.invoiceNumber) {
      printer.bold(true);
      printer.println(`SALES INVOICE:`);
      printer.println(order.invoiceNumber);
      printer.bold(false);
      printer.newLine();
    }

    printer.println(`Order #${order.orderNumber || '???'}`);
    printer.newLine();

    printer.alignLeft();
    printer.println(`Date: ${formatDate(transactionDate)}`);
    printer.println(`Time: ${formatTime(transactionDate)}`);
    printer.println(`Type: ${formatOrderType(order.orderType)}`);

    if (cashierName) {
      printer.println(`Cashier: ${cashierName}`);
    }

    // Customer Info
    if (order.customerName || order.customerPhone) {
      printer.newLine();
      printer.bold(true);
      printer.println('CUSTOMER:');
      printer.bold(false);
      if (order.customerName) {
        printer.println(`Name: ${order.customerName}`);
      }
      if (order.customerPhone) {
        printer.println(`Phone: ${order.customerPhone}`);
      }
    }

    // B2B Customer Info (for claiming input tax)
    if (order.customerTin) {
      printer.newLine();
      printer.bold(true);
      printer.println('SOLD TO:');
      printer.bold(false);
      if (order.customerBusinessName) {
        printer.println(order.customerBusinessName);
      }
      if (order.customerBusinessAddress) {
        printer.println(order.customerBusinessAddress);
      }
      printer.println(`TIN: ${order.customerTin}`);
    }

    printer.drawLine();

    // ----------------------------------------------------------
    // ITEMS
    // ----------------------------------------------------------
    const orderItems = order.orderItems || [];
    const activeItems = orderItems.filter((item) => !item.isVoided);
    // Max name length: width - qty(2) - space(1) - price(10) - padding(2)
    const maxNameLen = Math.max(width - 15, 18);

    for (const item of activeItems) {
      const qty = item.quantity || 1;
      const name = (item.itemName || 'Item').substring(0, maxNameLen);
      const price = formatCurrency(item.totalPrice);

      printer.leftRight(`${qty} ${name}`, price);

      if (qty > 1) {
        printer.leftRight('', `@ ${formatCurrency(item.unitPrice)}`);
      }
    }

    printer.drawLine();

    // ----------------------------------------------------------
    // DISCOUNTS
    // ----------------------------------------------------------
    const discounts = order.discounts || [];
    if (discounts.length > 0) {
      for (const discount of discounts) {
        printer.leftRight(discount.discountName.substring(0, maxNameLen), `-${formatCurrency(discount.discountAmount)}`);
      }
      printer.drawLine();
    }

    // ----------------------------------------------------------
    // TOTALS
    // ----------------------------------------------------------
    printer.leftRight('Subtotal:', formatCurrency(order.subtotal));

    if (Number(order.discountTotal || 0) > 0) {
      printer.leftRight('Less Discount:', `-${formatCurrency(order.discountTotal)}`);
    }

    printer.drawLine();
    printer.bold(true);
    printer.leftRight('TOTAL DUE:', formatCurrency(order.grandTotal));
    printer.bold(false);
    printer.drawLine();

    // ----------------------------------------------------------
    // VAT BREAKDOWN (BIR Required)
    // ----------------------------------------------------------
    if (isVatRegistered) {
      printer.bold(true);
      printer.println('VAT BREAKDOWN:');
      printer.bold(false);
      printer.leftRight('VATable Sales:', formatCurrency(order.vatableSales || 0));
      printer.leftRight('VAT (12%):', formatCurrency(order.vatAmount || 0));

      if ((order.vatExemptSales ?? 0) > 0) {
        printer.leftRight('VAT Exempt:', formatCurrency(order.vatExemptSales || 0));
      }
      if ((order.zeroRatedSales ?? 0) > 0) {
        printer.leftRight('Zero-Rated:', formatCurrency(order.zeroRatedSales || 0));
      }
      printer.drawLine();
    }

    // ----------------------------------------------------------
    // PAYMENTS
    // ----------------------------------------------------------
    const payments = order.payments || [];
    if (payments.length > 0) {
      printer.bold(true);
      printer.println('PAYMENT:');
      printer.bold(false);

      for (const payment of payments) {
        printer.leftRight(formatPaymentMethod(payment.paymentMethod) + ':', formatCurrency(payment.amount));

        if (Number(payment.tipAmount) > 0) {
          printer.leftRight('Tip:', formatCurrency(payment.tipAmount));
        }

        if (Number(payment.changeAmount) > 0) {
          printer.bold(true);
          printer.leftRight('CHANGE:', formatCurrency(payment.changeAmount));
          printer.bold(false);
        }
      }
      printer.drawLine();
    }

    // ----------------------------------------------------------
    // FOOTER (BIR Required Statements)
    // ----------------------------------------------------------
    printer.alignCenter();

    // PTU Info
    if (hasBirConfig && (birConfig.ptuNo || birConfig.accreditationNo)) {
      printer.newLine();
      if (birConfig.ptuNo) {
        printer.println(`PTU No.: ${birConfig.ptuNo}`);
      }
      if (birConfig.ptuDateIssued) {
        printer.println(`Issued: ${formatDate(birConfig.ptuDateIssued)}`);
      }
      if (birConfig.ptuValidUntil) {
        printer.println(`Valid: ${formatDate(birConfig.ptuValidUntil)}`);
      }
      if (birConfig.accreditationNo) {
        printer.println(`Accreditation: ${birConfig.accreditationNo}`);
      }
    }

    printer.newLine();
    printer.bold(true);
    printer.println('THIS SERVES AS YOUR');
    printer.println('SALES INVOICE');
    printer.bold(false);
    printer.newLine();
    printer.println('This receipt is');
    printer.println('system-generated and');
    printer.println('does not require');
    printer.println('signature.');

    // ----------------------------------------------------------
    // REWARDS QR CODE (if available)
    // ----------------------------------------------------------
    if (rewardsQrImage) {
      printer.drawLine();
      printer.newLine();
      printer.alignCenter();
      try {
        await printer.printImage(rewardsQrImage);
      } catch (imgErr) {
        console.warn('Failed to print rewards QR image:', imgErr);
      }
      printer.newLine();
      printer.println('Scan for rewards points');
    }

    printer.drawLine();
    printer.newLine();
    printer.bold(true);
    printer.println('Thank you!');
    printer.bold(false);
    printer.println('Please come again');

    // ----------------------------------------------------------
    // FINISH
    // ----------------------------------------------------------
    printer.newLine(3);
    printer.cut(true);
    printer.openCashDrawer();

    return await printer.execute();
  } catch (error) {
    console.error('Print error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Print failed',
    };
  }
}

/**
 * Test print function
 */
export async function testPrint(printerName: string, paperWidth: '58mm' | '80mm' = '58mm'): Promise<PrintResult> {
  const width = PRINTER_WIDTH[paperWidth] || 32;
  try {
    const printer = new ThermalPrinter58mm(printerName, width);
    printer.clear();

    printer.alignCenter();
    printer.bold(true);
    printer.println('=== PRINT TEST ===');
    printer.bold(false);
    printer.newLine();
    printer.println('Thermal printer is');
    printer.println('working correctly!');
    printer.newLine();
    printer.drawLine();
    printer.leftRight('Width:', `${width} chars`);
    printer.leftRight('Paper:', paperWidth);
    printer.drawLine();
    printer.newLine(3);
    printer.cut(true);
    printer.openCashDrawer();

    return await printer.execute();
  } catch (error) {
    console.error('Test print error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Test print failed',
    };
  }
}

/**
 * Open cash drawer only
 */
export async function openCashDrawer(printerName: string): Promise<PrintResult> {
  try {
    const printer = new ThermalPrinter58mm(printerName, PRINTER_WIDTH['80mm']);
    printer.clear();
    printer.openCashDrawer();
    return await printer.execute();
  } catch (error) {
    console.error('Cash drawer error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to open cash drawer',
    };
  }
}

// ============================================================
// KITCHEN ORDER TICKET (KOT)
// ============================================================

interface KitchenOrderOptions {
  order: Order;
  paperWidth: '58mm' | '80mm';
  printerName: string;
  storeName?: string;
  branchName?: string;
}

/**
 * Print kitchen order ticket (KOT) - checklist format for kitchen staff
 */
export async function printKitchenOrder(options: KitchenOrderOptions): Promise<PrintResult> {
  const {
    order,
    paperWidth = '80mm',
    printerName,
    storeName,
    branchName,
  } = options;

  const width = PRINTER_WIDTH[paperWidth] || 48;

  try {
    const printer = new ThermalPrinter58mm(printerName, width);
    printer.clear();

    // ----------------------------------------------------------
    // HEADER - Large and prominent
    // ----------------------------------------------------------
    printer.alignCenter();
    printer.bold(true);
    printer.setTextSize(1, 1); // Double size
    printer.println('** KITCHEN **');
    printer.setTextNormal();
    printer.bold(false);
    printer.newLine();

    // Order number - large
    printer.bold(true);
    printer.setTextSize(1, 1);
    printer.println(`#${order.orderNumber || '???'}`);
    printer.setTextNormal();
    printer.bold(false);

    printer.drawLine('=');

    // ----------------------------------------------------------
    // ORDER INFO
    // ----------------------------------------------------------
    printer.alignCenter();
    printer.bold(true);
    printer.println(formatOrderType(order.orderType));
    printer.bold(false);
    printer.newLine();

    printer.alignLeft();
    printer.println(`Time: ${formatTime(order.createdAt)}`);
    printer.println(`Date: ${formatDate(order.createdAt)}`);

    if (order.customerName) {
      printer.println(`Customer: ${order.customerName}`);
    }

    printer.drawLine('=');

    // ----------------------------------------------------------
    // ITEMS CHECKLIST
    // ----------------------------------------------------------
    printer.alignCenter();
    printer.bold(true);
    printer.println('ITEMS');
    printer.bold(false);
    printer.drawLine();

    const orderItems = order.orderItems || [];
    const activeItems = orderItems.filter((item) => !item.isVoided);
    const maxNameLen = Math.max(width - 8, 20); // Leave room for qty and checkbox

    printer.alignLeft();
    for (const item of activeItems) {
      const qty = item.quantity || 1;
      const name = (item.itemName || 'Item').substring(0, maxNameLen);

      // Print checkbox style: [ ] 2x Item Name
      printer.newLine();
      printer.bold(true);
      printer.println(`[ ] ${qty}x ${name}`);
      printer.bold(false);
    }

    printer.newLine();
    printer.drawLine('=');

    // ----------------------------------------------------------
    // FOOTER
    // ----------------------------------------------------------
    printer.alignCenter();
    printer.println(`Total Items: ${activeItems.length}`);
    printer.println(`Qty: ${activeItems.reduce((sum, item) => sum + (item.quantity || 1), 0)}`);

    if (storeName) {
      printer.newLine();
      printer.println(storeName);
      if (branchName) {
        printer.println(branchName);
      }
    }

    // ----------------------------------------------------------
    // FINISH
    // ----------------------------------------------------------
    printer.newLine(3);
    printer.cut(true);

    return await printer.execute();
  } catch (error) {
    console.error('Kitchen order print error:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Kitchen order print failed',
    };
  }
}
