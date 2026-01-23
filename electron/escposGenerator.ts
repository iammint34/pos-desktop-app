/**
 * ESC/POS Receipt Generator
 * Generates raw ESC/POS commands for thermal receipt printers
 *
 * ============================================================
 * CUSTOMIZATION GUIDE
 * ============================================================
 *
 * LINE WIDTH (CHARS_PER_LINE):
 *   - 58mm paper: typically 32 chars, but some printers need 28-30
 *   - 80mm paper: typically 48 chars, but some printers need 42-46
 *   - If text wraps unexpectedly, REDUCE the line width
 *
 * LEFT MARGIN (SET_LEFT_MARGIN):
 *   - Value is in dots (typically 203 dpi, so 8 dots ≈ 1mm)
 *   - Increase to move content away from left edge
 *   - Set to 0 for no margin
 *
 * TEXT STYLES:
 *   - BOLD_ON/OFF: Make text bold
 *   - DOUBLE_HEIGHT_ON: Text is twice as tall (same width)
 *   - DOUBLE_WIDTH_ON: Text is twice as wide (halves chars per line!)
 *   - DOUBLE_SIZE_ON: Both height and width doubled
 *   - NORMAL_SIZE: Reset to normal size
 *   - UNDERLINE_ON/OFF: Underline text
 *
 * ALIGNMENT:
 *   - ALIGN_LEFT, ALIGN_CENTER, ALIGN_RIGHT
 *   - Applies to all text until changed
 *
 * PAPER CONTROL:
 *   - FEED_LINES(n): Feed n blank lines
 *   - CUT_PAPER: Full cut
 *   - CUT_PAPER_PARTIAL: Partial cut (leaves small connection)
 *
 * CASH DRAWER:
 *   - OPEN_DRAWER: Opens the cash drawer (pin 2)
 *   - Timing: 25ms on, 250ms off (adjustable in command bytes)
 * ============================================================
 */

// ESC/POS command bytes
const ESC = 0x1b;  // Escape character - starts most commands
const GS = 0x1d;   // Group Separator - starts some commands
const LF = 0x0a;   // Line Feed - newline

/**
 * ESC/POS Command Library
 * Reference: https://reference.epson-biz.com/modules/ref_escpos/
 */
const Commands = {
  // ============================================================
  // PRINTER INITIALIZATION
  // ============================================================

  // Initialize printer - resets all settings to default
  // Always call this at the start of a receipt
  INIT: Buffer.from([ESC, 0x40]),

  // ============================================================
  // MARGINS & POSITIONING
  // ============================================================

  // Set left margin in dots (GS L nL nH)
  // dots = nL + (nH * 256), typically 8 dots = 1mm at 203 dpi
  SET_LEFT_MARGIN: (dots: number) => Buffer.from([GS, 0x4c, dots & 0xff, (dots >> 8) & 0xff]),

  // ============================================================
  // TEXT ALIGNMENT
  // ============================================================

  ALIGN_LEFT: Buffer.from([ESC, 0x61, 0x00]),    // Left justify
  ALIGN_CENTER: Buffer.from([ESC, 0x61, 0x01]),  // Center
  ALIGN_RIGHT: Buffer.from([ESC, 0x61, 0x02]),   // Right justify

  // ============================================================
  // TEXT FORMATTING / STYLES
  // ============================================================

  // Bold text
  BOLD_ON: Buffer.from([ESC, 0x45, 0x01]),
  BOLD_OFF: Buffer.from([ESC, 0x45, 0x00]),

  // Text size (GS ! n) - combines height and width
  // Bits 0-3: width (0=normal, 1=2x, etc.)
  // Bits 4-7: height (0=normal, 1=2x, etc.)
  DOUBLE_HEIGHT_ON: Buffer.from([GS, 0x21, 0x10]),  // 2x height only
  DOUBLE_WIDTH_ON: Buffer.from([GS, 0x21, 0x01]),   // 2x width only (WARNING: halves chars per line!)
  DOUBLE_SIZE_ON: Buffer.from([GS, 0x21, 0x11]),    // 2x both (WARNING: halves chars per line!)
  NORMAL_SIZE: Buffer.from([GS, 0x21, 0x00]),       // Reset to normal

  // Underline
  UNDERLINE_ON: Buffer.from([ESC, 0x2d, 0x01]),   // 1-dot underline
  UNDERLINE_OFF: Buffer.from([ESC, 0x2d, 0x00]),

  // ============================================================
  // LINE SPACING
  // ============================================================

  LINE_SPACING_DEFAULT: Buffer.from([ESC, 0x32]),           // Default spacing
  LINE_SPACING_SET: (n: number) => Buffer.from([ESC, 0x33, n]), // Set to n dots

  // ============================================================
  // PAPER CONTROL
  // ============================================================

  FEED_LINE: Buffer.from([LF]),                              // Feed 1 line
  FEED_LINES: (n: number) => Buffer.from([ESC, 0x64, n]),   // Feed n lines
  CUT_PAPER: Buffer.from([GS, 0x56, 0x00]),                  // Full cut
  CUT_PAPER_PARTIAL: Buffer.from([GS, 0x56, 0x01]),          // Partial cut

  // ============================================================
  // CASH DRAWER
  // ============================================================

  // Open cash drawer (ESC p m t1 t2)
  // m = pin number (0=pin 2, 1=pin 5)
  // t1 = on time (t1 * 2ms), 25 = 50ms
  // t2 = off time (t2 * 2ms), 250 = 500ms
  OPEN_DRAWER: Buffer.from([ESC, 0x70, 0x00, 0x19, 0xfa]),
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
  orderType: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  createdAt: string;
  customerName?: string;
  orderItems: OrderItem[];
  discounts: OrderDiscount[];
  payments: Payment[];
}

interface ReceiptOptions {
  order: Order;
  paperWidth: '58mm' | '80mm';
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
}

// ============================================================
// CONFIGURATION - ADJUST THESE VALUES FOR YOUR PRINTER
// ============================================================

/**
 * Characters per line for each paper width
 *
 * IMPORTANT: If your receipt text wraps unexpectedly, REDUCE these values!
 * Common values:
 *   - 58mm: 28-32 chars (POS58 often needs 28)
 *   - 80mm: 42-48 chars
 */
const CHARS_PER_LINE = {
  '58mm': 32,  // Standard for most 58mm printers
  '80mm': 48,
};

/**
 * Left margin in dots (8 dots ≈ 1mm at 203 dpi)
 * Set to 0 to disable margin
 */
const LEFT_MARGIN_DOTS = 8;

/**
 * Number of lines to feed before cutting
 */
const FEED_BEFORE_CUT = 4;

// ============================================================
// HELPER FUNCTIONS
// ============================================================

function formatCurrency(amount: number): string {
  return `$${Number(amount || 0).toFixed(2)}`;
}

function formatDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return dateStr;
  }
}

function formatTime(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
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

// Truncate string to max width
function truncate(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  return str.substring(0, maxLen);
}

// Pad string to width (right-aligned)
function padLeft(str: string, width: number): string {
  if (str.length >= width) return str.substring(0, width);
  return ' '.repeat(width - str.length) + str;
}

// Pad string to width (left-aligned)
function padRight(str: string, width: number): string {
  if (str.length >= width) return str.substring(0, width);
  return str + ' '.repeat(width - str.length);
}

// Create a two-column line: left text and right text with dots/spaces between
function twoColumn(left: string, right: string, width: number, fill: string = ' '): string {
  const space = width - left.length - right.length;
  if (space <= 0) {
    // Not enough space - truncate left
    const maxLeft = width - right.length - 1;
    if (maxLeft > 0) {
      return left.substring(0, maxLeft) + ' ' + right;
    }
    return right.substring(0, width);
  }
  return left + fill.repeat(space) + right;
}

// Create a dashed separator line
function dashedLine(width: number): string {
  return '-'.repeat(width);
}

// ============================================================
// MAIN RECEIPT GENERATOR
// ============================================================

export function generateEscPosReceipt(options: ReceiptOptions): Buffer {
  const {
    order,
    paperWidth,
    storeName = 'Store',
    branchName,
    storeAddress,
    cashierName,
  } = options;

  const W = CHARS_PER_LINE[paperWidth]; // Line width shorthand
  const buffers: Buffer[] = [];

  // Helper functions for building receipt
  const addLine = (text: string = '') => {
    buffers.push(Buffer.from(truncate(text, W) + '\n', 'utf-8'));
  };

  const addCmd = (cmd: Buffer) => {
    buffers.push(cmd);
  };

  // ============================================================
  // RECEIPT CONTENT STARTS HERE
  // ============================================================

  // Initialize printer
  addCmd(Commands.INIT);

  // Set left margin (comment out to disable)
  addCmd(Commands.SET_LEFT_MARGIN(LEFT_MARGIN_DOTS));

  // ----------------------------------------------------------
  // HEADER SECTION - Store name and info (centered)
  // ----------------------------------------------------------
  addCmd(Commands.ALIGN_CENTER);
  addCmd(Commands.BOLD_ON);
  addCmd(Commands.DOUBLE_HEIGHT_ON);  // Tall text for store name
  addLine(truncate(storeName, W));
  addCmd(Commands.NORMAL_SIZE);
  addCmd(Commands.BOLD_OFF);

  if (branchName) {
    addLine(truncate(branchName, W));
  }
  if (storeAddress) {
    addLine(truncate(storeAddress, W));
  }

  addLine();  // Blank line
  addLine(dashedLine(W));

  // ----------------------------------------------------------
  // ORDER INFO SECTION
  // ----------------------------------------------------------
  addCmd(Commands.ALIGN_CENTER);
  addCmd(Commands.BOLD_ON);
  addLine(`Order #${order.orderNumber || '???'}`);
  addCmd(Commands.BOLD_OFF);
  addLine();

  addCmd(Commands.ALIGN_LEFT);

  // Date and time on separate lines for clarity
  addLine(`Date: ${formatDate(order.createdAt)}`);
  addLine(`Time: ${formatTime(order.createdAt)}`);
  addLine(`Type: ${formatOrderType(order.orderType)}`);

  if (cashierName) {
    addLine(`Cashier: ${truncate(cashierName, W - 9)}`);
  }
  if (order.customerName) {
    addLine(`Customer: ${truncate(order.customerName, W - 10)}`);
  }

  addLine(dashedLine(W));

  // ----------------------------------------------------------
  // ITEMS SECTION
  // ----------------------------------------------------------
  addCmd(Commands.BOLD_ON);
  addLine('ITEMS');
  addCmd(Commands.BOLD_OFF);
  addLine(dashedLine(W));

  const orderItems = order.orderItems || [];
  const activeItems = orderItems.filter((item) => !item.isVoided);

  for (const item of activeItems) {
    const qty = item.quantity || 1;
    const price = formatCurrency(item.totalPrice);
    const name = item.itemName || 'Item';
    const qtyStr = `${qty}x`;

    // Try to fit "1x ItemName    $10.00" on one line
    const itemLine = `${qtyStr} ${name}`;
    if (itemLine.length + price.length + 1 <= W) {
      // Fits on one line
      addLine(twoColumn(itemLine, price, W));
    } else {
      // Item name too long - print name, then price on next line
      addLine(`${qtyStr} ${truncate(name, W - qtyStr.length - 1)}`);
      addLine(twoColumn('', price, W));
    }

    // Show unit price if qty > 1
    if (qty > 1) {
      addLine(twoColumn('', `@ ${formatCurrency(item.unitPrice)} ea`, W));
    }
  }

  // ----------------------------------------------------------
  // DISCOUNTS SECTION (if any)
  // ----------------------------------------------------------
  if (order.discounts && order.discounts.length > 0) {
    addLine(dashedLine(W));
    addCmd(Commands.BOLD_ON);
    addLine('DISCOUNTS');
    addCmd(Commands.BOLD_OFF);
    for (const discount of order.discounts) {
      addLine(twoColumn(truncate(discount.discountName, W - 10), `-${formatCurrency(discount.discountAmount)}`, W));
    }
  }

  // ----------------------------------------------------------
  // TOTALS SECTION
  // ----------------------------------------------------------
  addLine(dashedLine(W));
  addLine(twoColumn('Subtotal', formatCurrency(order.subtotal), W));

  if (Number(order.discountTotal || 0) > 0) {
    addLine(twoColumn('Discount', `-${formatCurrency(order.discountTotal)}`, W));
  }

  if (Number(order.taxTotal || 0) > 0) {
    addLine(twoColumn('Tax', formatCurrency(order.taxTotal), W));
  }

  // Grand total (bold)
  addLine(dashedLine(W));
  addCmd(Commands.BOLD_ON);
  addLine(twoColumn('TOTAL', formatCurrency(order.grandTotal), W));
  addCmd(Commands.BOLD_OFF);

  // ----------------------------------------------------------
  // PAYMENTS SECTION (if any)
  // ----------------------------------------------------------
  if (order.payments && order.payments.length > 0) {
    addLine(dashedLine(W));
    addCmd(Commands.BOLD_ON);
    addLine('PAYMENT');
    addCmd(Commands.BOLD_OFF);

    for (const payment of order.payments) {
      addLine(twoColumn(formatPaymentMethod(payment.paymentMethod), formatCurrency(payment.amount), W));

      if (Number(payment.tipAmount) > 0) {
        addLine(twoColumn('Tip', formatCurrency(payment.tipAmount), W));
      }

      if (Number(payment.changeAmount) > 0) {
        addCmd(Commands.BOLD_ON);
        addLine(twoColumn('CHANGE', formatCurrency(payment.changeAmount), W));
        addCmd(Commands.BOLD_OFF);
      }
    }
  }

  // ----------------------------------------------------------
  // FOOTER SECTION
  // ----------------------------------------------------------
  addLine(dashedLine(W));
  addCmd(Commands.ALIGN_CENTER);
  addLine();
  addCmd(Commands.BOLD_ON);
  addLine('Thank you!');
  addCmd(Commands.BOLD_OFF);
  addLine('Please come again');
  addLine();

  // ----------------------------------------------------------
  // PAPER CONTROL - Feed and cut
  // ----------------------------------------------------------
  addCmd(Commands.FEED_LINES(FEED_BEFORE_CUT));
  addCmd(Commands.CUT_PAPER_PARTIAL);  // Use CUT_PAPER for full cut

  // ----------------------------------------------------------
  // CASH DRAWER - Comment out to disable
  // ----------------------------------------------------------
  addCmd(Commands.OPEN_DRAWER);

  // Combine all buffers into final receipt
  return Buffer.concat(buffers);
}

/**
 * Generate command to open cash drawer only (no receipt)
 */
export function generateOpenDrawerCommand(): Buffer {
  return Commands.OPEN_DRAWER;
}
