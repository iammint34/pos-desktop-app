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
  orderType: string;
  status: string;
  customerName?: string;
  customerPhone?: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  createdAt: string;
  orderItems: OrderItem[];
  discounts: OrderDiscount[];
  payments: Payment[];
  user?: {
    firstName: string;
    lastName: string;
  };
}

interface ReceiptOptions {
  order: Order;
  paperWidth: '58mm' | '80mm' | 'desktop';
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  isThermal: boolean;
}

function formatCurrency(amount: number): string {
  return `$${Number(amount).toFixed(2)}`;
}

function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function formatTime(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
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
  } = options;

  const widthPx = paperWidth === '58mm' ? 200 : paperWidth === '80mm' ? 280 : 400;
  const fontSize = isThermal ? '12px' : '14px';
  const fontFamily = isThermal ? "'Courier New', Courier, monospace" : 'Arial, sans-serif';

  const activeItems = order.orderItems.filter((item) => !item.isVoided);
  const cashPayment = order.payments.find((p) => p.paymentMethod === 'CASH');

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
        padding: ${isThermal ? '8px' : '20px'};
        background: white;
        color: black;
      }
      .header {
        text-align: center;
        margin-bottom: ${isThermal ? '8px' : '16px'};
        border-bottom: 1px dashed #000;
        padding-bottom: ${isThermal ? '8px' : '12px'};
      }
      .store-name {
        font-size: ${isThermal ? '16px' : '20px'};
        font-weight: bold;
        margin-bottom: 4px;
      }
      .branch-name {
        font-size: ${isThermal ? '12px' : '14px'};
        margin-bottom: 2px;
      }
      .store-address {
        font-size: ${isThermal ? '10px' : '12px'};
        color: #333;
      }
      .order-info {
        margin-bottom: ${isThermal ? '8px' : '12px'};
        padding-bottom: ${isThermal ? '8px' : '12px'};
        border-bottom: 1px dashed #000;
      }
      .order-info-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 2px;
        font-size: ${isThermal ? '11px' : '13px'};
      }
      .order-number {
        font-size: ${isThermal ? '14px' : '16px'};
        font-weight: bold;
        text-align: center;
        margin-bottom: 8px;
      }
      .items-table {
        width: 100%;
        margin-bottom: ${isThermal ? '8px' : '12px'};
        border-collapse: collapse;
      }
      .items-table th {
        text-align: left;
        font-size: ${isThermal ? '10px' : '12px'};
        border-bottom: 1px solid #000;
        padding: 2px 0;
      }
      .items-table td {
        padding: ${isThermal ? '2px 0' : '4px 0'};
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
        margin-bottom: ${isThermal ? '8px' : '12px'};
        padding-top: ${isThermal ? '4px' : '8px'};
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
        padding-top: ${isThermal ? '8px' : '12px'};
        margin-bottom: ${isThermal ? '8px' : '12px'};
      }
      .totals-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 2px;
        font-size: ${isThermal ? '11px' : '13px'};
      }
      .totals-row.grand-total {
        font-size: ${isThermal ? '14px' : '18px'};
        font-weight: bold;
        margin-top: ${isThermal ? '4px' : '8px'};
        padding-top: ${isThermal ? '4px' : '8px'};
        border-top: 1px solid #000;
      }
      .payment-info {
        border-top: 1px dashed #000;
        padding-top: ${isThermal ? '8px' : '12px'};
        margin-bottom: ${isThermal ? '8px' : '12px'};
      }
      .payment-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 2px;
        font-size: ${isThermal ? '11px' : '13px'};
      }
      .change-due {
        font-weight: bold;
        font-size: ${isThermal ? '13px' : '15px'};
        background: #f0f0f0;
        padding: 4px;
        margin-top: 4px;
      }
      .footer {
        text-align: center;
        margin-top: ${isThermal ? '12px' : '20px'};
        padding-top: ${isThermal ? '8px' : '12px'};
        border-top: 1px dashed #000;
      }
      .footer-message {
        font-size: ${isThermal ? '12px' : '14px'};
        font-weight: bold;
        margin-bottom: 4px;
      }
      .footer-sub {
        font-size: ${isThermal ? '10px' : '12px'};
        color: #666;
      }
      @media print {
        body {
          width: 100%;
        }
      }
    </style>
  `;

  const headerHtml = `
    <div class="header">
      <div class="store-name">${escapeHtml(storeName)}</div>
      ${branchName ? `<div class="branch-name">${escapeHtml(branchName)}</div>` : ''}
      ${storeAddress ? `<div class="store-address">${escapeHtml(storeAddress)}</div>` : ''}
    </div>
  `;

  const orderInfoHtml = `
    <div class="order-info">
      <div class="order-number">Order #${escapeHtml(order.orderNumber)}</div>
      <div class="order-info-row">
        <span>Date:</span>
        <span>${formatDate(order.createdAt)}</span>
      </div>
      <div class="order-info-row">
        <span>Time:</span>
        <span>${formatTime(order.createdAt)}</span>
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
      ${order.customerName ? `
        <div class="order-info-row">
          <span>Customer:</span>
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
  `;

  const itemsHtml = `
    <table class="items-table">
      <thead>
        <tr>
          <th class="qty">Qty</th>
          <th>Item</th>
          <th class="price">Price</th>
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
              <div class="item-details">${formatCurrency(item.unitPrice)} each</div>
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
          <span>Discount:</span>
          <span>-${formatCurrency(order.discountTotal)}</span>
        </div>
      `
          : ''
      }
      ${
        Number(order.taxTotal) > 0
          ? `
        <div class="totals-row">
          <span>Tax:</span>
          <span>${formatCurrency(order.taxTotal)}</span>
        </div>
      `
          : ''
      }
      <div class="totals-row grand-total">
        <span>TOTAL:</span>
        <span>${formatCurrency(order.grandTotal)}</span>
      </div>
    </div>
  `;

  const paymentHtml = `
    <div class="payment-info">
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
          <span>Change Due:</span>
          <span>${formatCurrency(cashPayment.changeAmount)}</span>
        </div>
      `
          : ''
      }
    </div>
  `;

  const footerHtml = `
    <div class="footer">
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
      ${paymentHtml}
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
