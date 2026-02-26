interface OrderItem {
  id: string;
  itemName: string;
  itemSku?: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  totalPrice: number;
  isVoided: boolean;
}

interface OrderDiscount {
  id: string;
  discountName: string;
  discountAmount: number;
}

interface Payment {
  id: string;
  paymentMethod: string;
  amount: number;
  tipAmount: number;
  changeAmount: number;
}

interface Order {
  id: string;
  orderNumber: string;
  invoiceNumber?: string;
  orderType: string;
  status: string;
  customerName?: string;
  customerPhone?: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  createdAt: string;
  closedAt?: string;
  orderItems: OrderItem[];
  discounts: OrderDiscount[];
  payments: Payment[];
  user?: {
    firstName: string;
    lastName: string;
  };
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
  paperWidth: '58mm' | '80mm' | 'desktop';
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  isThermal: boolean;
  birConfig?: BirConfig;
  rewardsQrImage?: string;
}

function formatCurrency(amount: number): string {
  return `₱${Number(amount).toFixed(2)}`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-PH', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString('en-PH', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function formatOrderType(type: string): string {
  return type.replace(/_/g, ' ');
}

function formatPaymentMethod(method: string): string {
  return method.replace(/_/g, ' ');
}

export function generateReceiptHtml(options: ReceiptOptions): string {
  const {
    order,
    paperWidth,
    storeName = 'Store Name',
    branchName,
    storeAddress,
    cashierName,
    isThermal,
    birConfig,
    rewardsQrImage,
  } = options;

  const widthPx = paperWidth === '58mm' ? 200 : paperWidth === '80mm' ? 420 : 400;
  const fontSize = isThermal ? '12px' : '14px';
  const fontFamily = isThermal ? "'Courier New', Courier, monospace" : 'Arial, sans-serif';

  const activeItems = order.orderItems.filter((item) => !item.isVoided);
  const cashPayment = order.payments.find((p) => p.paymentMethod === 'CASH');
  const hasBirConfig = !!birConfig;
  const isVatRegistered = birConfig?.isVatRegistered ?? true;

  const styles = `
    <style>
      * {
        margin: 0;
        padding: 0;
        box-sizing: border-box;
      }
      body {
        font-family: ${fontFamily};
        font-size: ${fontSize};
        width: ${widthPx}px;
        padding: ${isThermal ? '0' : '20px'};
        margin: 0;
        background: white;
        color: black;
      }
      .header {
        text-align: center;
        margin-bottom: ${isThermal ? '4px' : '16px'};
        border-bottom: 1px dashed #000;
        padding-bottom: ${isThermal ? '4px' : '12px'};
      }
      .store-name {
        font-size: ${isThermal ? '16px' : '20px'};
        font-weight: bold;
        margin-bottom: 2px;
      }
      .branch-name {
        font-size: ${isThermal ? '12px' : '14px'};
        margin-bottom: 1px;
      }
      .store-address {
        font-size: ${isThermal ? '10px' : '12px'};
        color: #333;
        margin-bottom: 2px;
      }
      .bir-info {
        font-size: ${isThermal ? '10px' : '12px'};
        margin-top: 3px;
      }
      .vat-status {
        font-size: ${isThermal ? '11px' : '13px'};
        font-weight: bold;
        margin-top: 2px;
      }
      .order-info {
        margin-bottom: ${isThermal ? '4px' : '12px'};
        padding-bottom: ${isThermal ? '4px' : '12px'};
        border-bottom: 1px dashed #000;
      }
      .order-info-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 1px;
        font-size: ${isThermal ? '11px' : '13px'};
      }
      .invoice-number {
        font-size: ${isThermal ? '14px' : '16px'};
        font-weight: bold;
        text-align: center;
        margin-bottom: 2px;
      }
      .order-number {
        font-size: ${isThermal ? '12px' : '14px'};
        text-align: center;
        margin-bottom: 4px;
      }
      .customer-section {
        margin-top: 4px;
        padding-top: 4px;
        border-top: 1px solid #ddd;
      }
      .section-title {
        font-size: ${isThermal ? '10px' : '12px'};
        font-weight: bold;
        margin-bottom: 2px;
      }
      .items-table {
        width: 100%;
        margin-bottom: ${isThermal ? '4px' : '12px'};
        border-collapse: collapse;
      }
      .items-table th {
        text-align: center;
        font-size: ${isThermal ? '10px' : '12px'};
        border-bottom: 1px solid #000;
        padding: 1px 0;
      }
      .items-table th.price {
        text-align: right;
      }
      .items-table td {
        padding: ${isThermal ? '1px 0' : '4px 0'};
        vertical-align: top;
        font-size: ${isThermal ? '11px' : '13px'};
      }
      .items-table .qty {
        width: 30px;
        text-align: center;
      }
      .items-table .price {
        width: ${isThermal ? '50px' : '60px'};
        text-align: right;
      }
      .item-name {
        font-weight: 500;
      }
      .item-sku {
        font-size: ${isThermal ? '9px' : '11px'};
        color: #666;
      }
      .item-details {
        font-size: ${isThermal ? '10px' : '12px'};
        color: #666;
      }
      .discounts {
        margin-bottom: ${isThermal ? '4px' : '12px'};
        padding-top: ${isThermal ? '2px' : '8px'};
        border-top: 1px dashed #000;
      }
      .discount-row {
        display: flex;
        justify-content: space-between;
        font-size: ${isThermal ? '11px' : '13px'};
        color: #008000;
      }
      .totals {
        border-top: 1px dashed #000;
        padding-top: ${isThermal ? '4px' : '12px'};
        margin-bottom: ${isThermal ? '4px' : '12px'};
      }
      .totals-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 1px;
        font-size: ${isThermal ? '11px' : '13px'};
      }
      .totals-row.grand-total {
        font-size: ${isThermal ? '14px' : '18px'};
        font-weight: bold;
        margin-top: ${isThermal ? '2px' : '8px'};
        padding-top: ${isThermal ? '2px' : '8px'};
        border-top: 1px solid #000;
      }
      .vat-breakdown {
        border-top: 1px dashed #000;
        padding-top: ${isThermal ? '4px' : '12px'};
        margin-bottom: ${isThermal ? '4px' : '12px'};
      }
      .vat-breakdown-title {
        font-size: ${isThermal ? '11px' : '13px'};
        font-weight: bold;
        margin-bottom: 2px;
      }
      .vat-row {
        display: flex;
        justify-content: space-between;
        font-size: ${isThermal ? '10px' : '12px'};
        margin-bottom: 1px;
      }
      .payment-info {
        border-top: 1px dashed #000;
        padding-top: ${isThermal ? '4px' : '12px'};
        margin-bottom: ${isThermal ? '4px' : '12px'};
      }
      .payment-title {
        font-size: ${isThermal ? '11px' : '13px'};
        font-weight: bold;
        margin-bottom: 2px;
      }
      .payment-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 1px;
        font-size: ${isThermal ? '11px' : '13px'};
      }
      .change-due {
        font-weight: bold;
        font-size: ${isThermal ? '13px' : '15px'};
        background: #f0f0f0;
        padding: 2px;
        margin-top: 2px;
      }
      .footer {
        text-align: center;
        margin-top: ${isThermal ? '6px' : '20px'};
        padding-top: ${isThermal ? '4px' : '12px'};
        border-top: 1px dashed #000;
      }
      .ptu-info {
        font-size: ${isThermal ? '9px' : '11px'};
        color: #666;
        margin-bottom: 4px;
      }
      .bir-statement {
        font-size: ${isThermal ? '10px' : '12px'};
        font-weight: bold;
        margin-bottom: 2px;
      }
      .system-generated {
        font-size: ${isThermal ? '9px' : '11px'};
        color: #666;
        margin-bottom: 4px;
      }
      .footer-message {
        font-size: ${isThermal ? '12px' : '14px'};
        font-weight: bold;
        margin-bottom: 2px;
        padding-top: 4px;
        border-top: 1px solid #ddd;
      }
      .footer-sub {
        font-size: ${isThermal ? '10px' : '12px'};
        color: #666;
      }
      .rewards-qr {
        text-align: center;
        padding: ${isThermal ? '6px 0' : '12px 0'};
        border-top: 1px dashed #000;
        margin-bottom: ${isThermal ? '4px' : '12px'};
      }
      .rewards-qr img {
        width: ${isThermal ? '150px' : '200px'};
        height: ${isThermal ? '150px' : '200px'};
        display: block;
        margin: 4px auto;
      }
      .rewards-qr .rewards-label {
        font-size: ${isThermal ? '10px' : '12px'};
        color: #333;
        margin-top: 4px;
      }
      @page {
        size: ${paperWidth === '58mm' ? '58mm' : paperWidth === '80mm' ? '80mm' : 'auto'} auto;
        margin: 0;
      }
      @media print {
        html, body {
          width: ${isThermal ? (paperWidth === '58mm' ? '58mm' : '80mm') : 'auto'};
          margin: 0;
          padding: 0;
        }
      }
    </style>
  `;

  // BIR-compliant header
  const headerHtml = `
    <div class="header">
      <div class="store-name">${escapeHtml(birConfig?.registeredName || storeName)}</div>
      ${branchName ? `<div class="branch-name">${escapeHtml(branchName)}</div>` : ''}
      <div class="store-address">${escapeHtml(birConfig?.registeredAddress || storeAddress || 'Address')}</div>
      ${hasBirConfig ? `
        <div class="bir-info">
          ${birConfig.vatTin ? `<div>VAT REG TIN: ${escapeHtml(birConfig.vatTin)}</div>` : ''}
          ${birConfig.min ? `<div>MIN: ${escapeHtml(birConfig.min)}</div>` : ''}
          ${birConfig.serialNumber ? `<div>S/N: ${escapeHtml(birConfig.serialNumber)}</div>` : ''}
          ${birConfig.permitNumber ? `<div>Permit No.: ${escapeHtml(birConfig.permitNumber)}</div>` : ''}
        </div>
      ` : ''}
      <div class="vat-status">${isVatRegistered ? 'VAT REGISTERED' : 'NON-VAT'}</div>
    </div>
  `;

  const transactionDate = order.closedAt || order.createdAt;

  // Order info with BIR invoice number
  const orderInfoHtml = `
    <div class="order-info">
      ${order.invoiceNumber ? `
        <div class="invoice-number">SALES INVOICE: ${escapeHtml(order.invoiceNumber)}</div>
      ` : ''}
      <div class="order-number">Order #${escapeHtml(order.orderNumber)}</div>
      <div class="order-info-row">
        <span>Date:</span>
        <span>${formatDate(transactionDate)}</span>
      </div>
      <div class="order-info-row">
        <span>Time:</span>
        <span>${formatTime(transactionDate)}</span>
      </div>
      <div class="order-info-row">
        <span>Type:</span>
        <span>${formatOrderType(order.orderType)}</span>
      </div>
      ${cashierName ? `
        <div class="order-info-row">
          <span>Cashier:</span>
          <span>${escapeHtml(cashierName)}</span>
        </div>
      ` : ''}
      ${order.customerName || order.customerPhone ? `
        <div class="customer-section">
          <div class="section-title">CUSTOMER:</div>
          ${order.customerName ? `
            <div class="order-info-row">
              <span>Name:</span>
              <span>${escapeHtml(order.customerName)}</span>
            </div>
          ` : ''}
          ${order.customerPhone ? `
            <div class="order-info-row">
              <span>Phone:</span>
              <span>${escapeHtml(order.customerPhone)}</span>
            </div>
          ` : ''}
        </div>
      ` : ''}
      ${order.customerTin ? `
        <div class="customer-section">
          <div class="section-title">SOLD TO:</div>
          ${order.customerBusinessName ? `<div>${escapeHtml(order.customerBusinessName)}</div>` : ''}
          ${order.customerBusinessAddress ? `<div style="color: #666;">${escapeHtml(order.customerBusinessAddress)}</div>` : ''}
          <div>TIN: ${escapeHtml(order.customerTin)}</div>
        </div>
      ` : ''}
    </div>
  `;

  const itemsHtml = `
    <table class="items-table">
      <thead>
        <tr>
          <th class="qty">Qty</th>
          <th>Item</th>
          <th class="price">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${activeItems
          .map(
            (item) => `
          <tr>
            <td class="qty">${item.quantity}</td>
            <td>
              <div class="item-name">${escapeHtml(item.itemName)}</div>
              ${item.itemSku ? `<div class="item-sku">${escapeHtml(item.itemSku)}</div>` : ''}
              <div class="item-details">@ ${formatCurrency(item.unitPrice)}</div>
            </td>
            <td class="price">${formatCurrency(item.totalPrice)}</td>
          </tr>
        `
          )
          .join('')}
      </tbody>
    </table>
  `;

  const discountsHtml =
    order.discounts.length > 0
      ? `
    <div class="discounts">
      ${order.discounts
        .map(
          (discount) => `
        <div class="discount-row">
          <span>${escapeHtml(discount.discountName)}</span>
          <span>-${formatCurrency(discount.discountAmount)}</span>
        </div>
      `
        )
        .join('')}
    </div>
  `
      : '';

  const totalsHtml = `
    <div class="totals">
      <div class="totals-row">
        <span>Subtotal:</span>
        <span>${formatCurrency(order.subtotal)}</span>
      </div>
      ${
        Number(order.discountTotal) > 0
          ? `
        <div class="totals-row" style="color: #008000;">
          <span>Less: Discount</span>
          <span>-${formatCurrency(order.discountTotal)}</span>
        </div>
      `
          : ''
      }
      <div class="totals-row grand-total">
        <span>TOTAL DUE:</span>
        <span>${formatCurrency(order.grandTotal)}</span>
      </div>
    </div>
  `;

  // BIR VAT Breakdown
  const vatBreakdownHtml = isVatRegistered ? `
    <div class="vat-breakdown">
      <div class="vat-breakdown-title">VAT BREAKDOWN:</div>
      <div class="vat-row">
        <span>VATable Sales:</span>
        <span>${formatCurrency(order.vatableSales || 0)}</span>
      </div>
      <div class="vat-row">
        <span>VAT (12%):</span>
        <span>${formatCurrency(order.vatAmount || 0)}</span>
      </div>
      ${(order.vatExemptSales ?? 0) > 0 ? `
        <div class="vat-row">
          <span>VAT Exempt Sales:</span>
          <span>${formatCurrency(order.vatExemptSales || 0)}</span>
        </div>
      ` : ''}
      ${(order.zeroRatedSales ?? 0) > 0 ? `
        <div class="vat-row">
          <span>Zero-Rated Sales:</span>
          <span>${formatCurrency(order.zeroRatedSales || 0)}</span>
        </div>
      ` : ''}
    </div>
  ` : '';

  const paymentHtml = `
    <div class="payment-info">
      <div class="payment-title">PAYMENT:</div>
      ${order.payments
        .map(
          (payment) => `
        <div class="payment-row">
          <span>${formatPaymentMethod(payment.paymentMethod)}:</span>
          <span>${formatCurrency(payment.amount)}</span>
        </div>
        ${
          Number(payment.tipAmount) > 0
            ? `
          <div class="payment-row">
            <span>Tip:</span>
            <span>${formatCurrency(payment.tipAmount)}</span>
          </div>
        `
            : ''
        }
      `
        )
        .join('')}
      ${
        cashPayment && Number(cashPayment.changeAmount) > 0
          ? `
        <div class="payment-row change-due">
          <span>CHANGE:</span>
          <span>${formatCurrency(cashPayment.changeAmount)}</span>
        </div>
      `
          : ''
      }
    </div>
  `;

  // Rewards QR Code (if available)
  const rewardsQrHtml = rewardsQrImage ? `
    <div class="rewards-qr">
      <img src="${rewardsQrImage}" alt="Rewards QR Code" />
      <div class="rewards-label">Scan for rewards points</div>
    </div>
  ` : '';

  // BIR-compliant footer
  const footerHtml = `
    <div class="footer">
      ${hasBirConfig && (birConfig.ptuNo || birConfig.accreditationNo) ? `
        <div class="ptu-info">
          ${birConfig.ptuNo ? `<div>Permit to Use No.: ${escapeHtml(birConfig.ptuNo)}</div>` : ''}
          ${birConfig.ptuDateIssued ? `<div>Date Issued: ${formatDate(birConfig.ptuDateIssued)}</div>` : ''}
          ${birConfig.ptuValidUntil ? `<div>Valid Until: ${formatDate(birConfig.ptuValidUntil)}</div>` : ''}
          ${birConfig.accreditationNo ? `<div>Accreditation No.: ${escapeHtml(birConfig.accreditationNo)}</div>` : ''}
        </div>
      ` : ''}
      <div class="bir-statement">THIS SERVES AS YOUR SALES INVOICE</div>
      <div class="system-generated">This receipt is system-generated and does not require signature.</div>
      <div class="footer-message">Thank you for your purchase!</div>
      <div class="footer-sub">Please come again</div>
    </div>
  `;

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <title>Receipt #${order.orderNumber}</title>
      ${styles}
    </head>
    <body>
      ${headerHtml}
      ${orderInfoHtml}
      ${itemsHtml}
      ${discountsHtml}
      ${totalsHtml}
      ${vatBreakdownHtml}
      ${paymentHtml}
      ${rewardsQrHtml}
      ${footerHtml}
    </body>
    </html>
  `;
}

function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (char) => map[char]);
}
