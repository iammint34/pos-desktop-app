import { BrowserWindow, app, ipcMain } from "electron";
import path from "path";
import { fileURLToPath } from "url";
function formatCurrency(amount) {
  return `$${Number(amount).toFixed(2)}`;
}
function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}
function formatTime(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit"
  });
}
function formatOrderType(type) {
  return type.replace(/_/g, " ");
}
function formatPaymentMethod(method) {
  return method.replace(/_/g, " ");
}
function generateReceiptHtml(options) {
  const {
    order,
    paperWidth,
    storeName = "Store Name",
    branchName,
    storeAddress,
    cashierName,
    isThermal
  } = options;
  const widthPx = paperWidth === "58mm" ? 200 : paperWidth === "80mm" ? 280 : 400;
  const fontSize = isThermal ? "12px" : "14px";
  const fontFamily = isThermal ? "'Courier New', Courier, monospace" : "Arial, sans-serif";
  const activeItems = order.orderItems.filter((item) => !item.isVoided);
  const cashPayment = order.payments.find((p) => p.paymentMethod === "CASH");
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
        padding: ${isThermal ? "8px" : "20px"};
        background: white;
        color: black;
      }
      .header {
        text-align: center;
        margin-bottom: ${isThermal ? "8px" : "16px"};
        border-bottom: 1px dashed #000;
        padding-bottom: ${isThermal ? "8px" : "12px"};
      }
      .store-name {
        font-size: ${isThermal ? "16px" : "20px"};
        font-weight: bold;
        margin-bottom: 4px;
      }
      .branch-name {
        font-size: ${isThermal ? "12px" : "14px"};
        margin-bottom: 2px;
      }
      .store-address {
        font-size: ${isThermal ? "10px" : "12px"};
        color: #333;
      }
      .order-info {
        margin-bottom: ${isThermal ? "8px" : "12px"};
        padding-bottom: ${isThermal ? "8px" : "12px"};
        border-bottom: 1px dashed #000;
      }
      .order-info-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 2px;
        font-size: ${isThermal ? "11px" : "13px"};
      }
      .order-number {
        font-size: ${isThermal ? "14px" : "16px"};
        font-weight: bold;
        text-align: center;
        margin-bottom: 8px;
      }
      .items-table {
        width: 100%;
        margin-bottom: ${isThermal ? "8px" : "12px"};
        border-collapse: collapse;
      }
      .items-table th {
        text-align: left;
        font-size: ${isThermal ? "10px" : "12px"};
        border-bottom: 1px solid #000;
        padding: 2px 0;
      }
      .items-table td {
        padding: ${isThermal ? "2px 0" : "4px 0"};
        vertical-align: top;
        font-size: ${isThermal ? "11px" : "13px"};
      }
      .items-table .qty {
        width: 30px;
        text-align: center;
      }
      .items-table .price {
        width: ${isThermal ? "50px" : "60px"};
        text-align: right;
      }
      .item-name {
        font-weight: 500;
      }
      .item-sku {
        font-size: ${isThermal ? "9px" : "11px"};
        color: #666;
      }
      .item-details {
        font-size: ${isThermal ? "10px" : "12px"};
        color: #666;
      }
      .discounts {
        margin-bottom: ${isThermal ? "8px" : "12px"};
        padding-top: ${isThermal ? "4px" : "8px"};
        border-top: 1px dashed #000;
      }
      .discount-row {
        display: flex;
        justify-content: space-between;
        font-size: ${isThermal ? "11px" : "13px"};
        color: #008000;
      }
      .totals {
        border-top: 1px dashed #000;
        padding-top: ${isThermal ? "8px" : "12px"};
        margin-bottom: ${isThermal ? "8px" : "12px"};
      }
      .totals-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 2px;
        font-size: ${isThermal ? "11px" : "13px"};
      }
      .totals-row.grand-total {
        font-size: ${isThermal ? "14px" : "18px"};
        font-weight: bold;
        margin-top: ${isThermal ? "4px" : "8px"};
        padding-top: ${isThermal ? "4px" : "8px"};
        border-top: 1px solid #000;
      }
      .payment-info {
        border-top: 1px dashed #000;
        padding-top: ${isThermal ? "8px" : "12px"};
        margin-bottom: ${isThermal ? "8px" : "12px"};
      }
      .payment-row {
        display: flex;
        justify-content: space-between;
        margin-bottom: 2px;
        font-size: ${isThermal ? "11px" : "13px"};
      }
      .change-due {
        font-weight: bold;
        font-size: ${isThermal ? "13px" : "15px"};
        background: #f0f0f0;
        padding: 4px;
        margin-top: 4px;
      }
      .footer {
        text-align: center;
        margin-top: ${isThermal ? "12px" : "20px"};
        padding-top: ${isThermal ? "8px" : "12px"};
        border-top: 1px dashed #000;
      }
      .footer-message {
        font-size: ${isThermal ? "12px" : "14px"};
        font-weight: bold;
        margin-bottom: 4px;
      }
      .footer-sub {
        font-size: ${isThermal ? "10px" : "12px"};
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
      ${branchName ? `<div class="branch-name">${escapeHtml(branchName)}</div>` : ""}
      ${storeAddress ? `<div class="store-address">${escapeHtml(storeAddress)}</div>` : ""}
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
      ` : ""}
      ${order.customerName ? `
        <div class="order-info-row">
          <span>Customer:</span>
          <span>${escapeHtml(order.customerName)}</span>
        </div>
      ` : ""}
      ${order.customerPhone ? `
        <div class="order-info-row">
          <span>Phone:</span>
          <span>${escapeHtml(order.customerPhone)}</span>
        </div>
      ` : ""}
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
        ${activeItems.map(
    (item) => `
          <tr>
            <td class="qty">${item.quantity}</td>
            <td>
              <div class="item-name">${escapeHtml(item.itemName)}</div>
              ${item.itemSku ? `<div class="item-sku">${escapeHtml(item.itemSku)}</div>` : ""}
              <div class="item-details">${formatCurrency(item.unitPrice)} each</div>
            </td>
            <td class="price">${formatCurrency(item.totalPrice)}</td>
          </tr>
        `
  ).join("")}
      </tbody>
    </table>
  `;
  const discountsHtml = order.discounts.length > 0 ? `
    <div class="discounts">
      ${order.discounts.map(
    (discount) => `
        <div class="discount-row">
          <span>${escapeHtml(discount.discountName)}</span>
          <span>-${formatCurrency(discount.discountAmount)}</span>
        </div>
      `
  ).join("")}
    </div>
  ` : "";
  const totalsHtml = `
    <div class="totals">
      <div class="totals-row">
        <span>Subtotal:</span>
        <span>${formatCurrency(order.subtotal)}</span>
      </div>
      ${Number(order.discountTotal) > 0 ? `
        <div class="totals-row" style="color: #008000;">
          <span>Discount:</span>
          <span>-${formatCurrency(order.discountTotal)}</span>
        </div>
      ` : ""}
      ${Number(order.taxTotal) > 0 ? `
        <div class="totals-row">
          <span>Tax:</span>
          <span>${formatCurrency(order.taxTotal)}</span>
        </div>
      ` : ""}
      <div class="totals-row grand-total">
        <span>TOTAL:</span>
        <span>${formatCurrency(order.grandTotal)}</span>
      </div>
    </div>
  `;
  const paymentHtml = `
    <div class="payment-info">
      ${order.payments.map(
    (payment) => `
        <div class="payment-row">
          <span>${formatPaymentMethod(payment.paymentMethod)}:</span>
          <span>${formatCurrency(payment.amount)}</span>
        </div>
        ${Number(payment.tipAmount) > 0 ? `
          <div class="payment-row">
            <span>Tip:</span>
            <span>${formatCurrency(payment.tipAmount)}</span>
          </div>
        ` : ""}
      `
  ).join("")}
      ${cashPayment && Number(cashPayment.changeAmount) > 0 ? `
        <div class="payment-row change-due">
          <span>Change Due:</span>
          <span>${formatCurrency(cashPayment.changeAmount)}</span>
        </div>
      ` : ""}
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
function escapeHtml(text) {
  const map = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  };
  return text.replace(/[&<>"']/g, (char) => map[char]);
}
async function getAvailablePrinters(mainWindow2) {
  try {
    const printers = await mainWindow2.webContents.getPrintersAsync();
    return printers.map((printer) => ({
      name: printer.name,
      displayName: printer.displayName || printer.name,
      description: printer.description,
      isDefault: printer.isDefault,
      status: printer.status
    }));
  } catch (error) {
    console.error("Error getting printers:", error);
    return [];
  }
}
async function printReceipt(mainWindow2, options) {
  const {
    order,
    printerType,
    printerName,
    paperWidth = "80mm",
    copies = 1,
    storeName,
    branchName,
    storeAddress,
    cashierName
  } = options;
  if (printerType === "none" || !printerName) {
    return { success: false, error: "No printer configured" };
  }
  try {
    if (printerType === "thermal") {
      return await printThermal(mainWindow2, {
        order,
        printerName,
        paperWidth,
        copies,
        storeName,
        branchName,
        storeAddress,
        cashierName
      });
    } else {
      return await printDesktop(mainWindow2, {
        order,
        printerName,
        copies,
        storeName,
        branchName,
        storeAddress,
        cashierName
      });
    }
  } catch (error) {
    console.error("Print error:", error);
    return {
      success: false,
      error: error instanceof Error ? error.message : "Unknown print error"
    };
  }
}
async function printThermal(mainWindow2, options) {
  const { order, printerName, paperWidth, copies, storeName, branchName, storeAddress, cashierName } = options;
  const html = generateReceiptHtml({
    order,
    paperWidth,
    storeName,
    branchName,
    storeAddress,
    cashierName,
    isThermal: true
  });
  const printWindow = new BrowserWindow({
    show: false,
    width: paperWidth === "58mm" ? 220 : 302,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
    for (let i = 0; i < copies; i++) {
      await new Promise((resolve, reject) => {
        printWindow.webContents.print(
          {
            silent: true,
            printBackground: true,
            deviceName: printerName,
            margins: { marginType: "none" },
            pageSize: {
              width: paperWidth === "58mm" ? 58e3 : 8e4,
              height: 297e3
              // Will be cut based on content
            }
          },
          (success, errorType) => {
            if (success) {
              resolve();
            } else {
              reject(new Error(errorType || "Print failed"));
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
async function printDesktop(mainWindow2, options) {
  const { order, printerName, copies, storeName, branchName, storeAddress, cashierName } = options;
  const html = generateReceiptHtml({
    order,
    paperWidth: "desktop",
    storeName,
    branchName,
    storeAddress,
    cashierName,
    isThermal: false
  });
  const printWindow = new BrowserWindow({
    show: false,
    width: 800,
    height: 1e3,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });
  try {
    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
    await new Promise((resolve) => setTimeout(resolve, 500));
    await new Promise((resolve, reject) => {
      printWindow.webContents.print(
        {
          silent: true,
          printBackground: true,
          deviceName: printerName,
          copies
        },
        (success, errorType) => {
          if (success) {
            resolve();
          } else {
            reject(new Error(errorType || "Print failed"));
          }
        }
      );
    });
    return { success: true };
  } finally {
    printWindow.destroy();
  }
}
async function testPrint(mainWindow2, printerName, printerType) {
  const testOrder = {
    id: "test",
    orderNumber: "0000",
    orderType: "DINE_IN",
    status: "COMPLETED",
    userId: "test",
    subtotal: 10,
    discountTotal: 0,
    taxTotal: 0.8,
    grandTotal: 10.8,
    createdAt: (/* @__PURE__ */ new Date()).toISOString(),
    orderItems: [
      {
        id: "test-item",
        orderId: "test",
        itemName: "Test Item",
        itemSku: "TEST001",
        quantity: 1,
        unitPrice: 10,
        discountAmount: 0,
        taxAmount: 0.8,
        totalPrice: 10,
        isVoided: false
      }
    ],
    discounts: [],
    payments: [
      {
        id: "test-payment",
        orderId: "test",
        paymentMethod: "CASH",
        status: "COMPLETED",
        amount: 10.8,
        tipAmount: 0,
        changeAmount: 0,
        processedAt: (/* @__PURE__ */ new Date()).toISOString()
      }
    ]
  };
  return printReceipt(mainWindow2, {
    order: testOrder,
    printerType,
    printerName,
    paperWidth: "80mm",
    copies: 1,
    storeName: "Test Store",
    branchName: "Test Branch",
    storeAddress: "123 Test Street",
    cashierName: "Test Cashier"
  });
}
const __filename$1 = fileURLToPath(import.meta.url);
const __dirname$1 = path.dirname(__filename$1);
let mainWindow = null;
const createWindow = () => {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 1024,
    minHeight: 768,
    webPreferences: {
      preload: path.join(__dirname$1, "preload.js"),
      nodeIntegration: false,
      contextIsolation: true
    },
    titleBarStyle: "hidden",
    titleBarOverlay: {
      color: "#1e40af",
      symbolColor: "#ffffff",
      height: 40
    },
    autoHideMenuBar: true
  });
  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname$1, "../dist/index.html"));
  }
  mainWindow.webContents.on("did-fail-load", (event, errorCode, errorDescription) => {
    console.error("Failed to load:", errorCode, errorDescription);
  });
  mainWindow.webContents.on("render-process-gone", (event, details) => {
    console.error("Render process gone:", details);
  });
  mainWindow.webContents.on("unresponsive", () => {
    console.error("Window became unresponsive");
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
  });
};
app.whenReady().then(() => {
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") {
    app.quit();
  }
});
ipcMain.handle("app:getVersion", () => {
  return app.getVersion();
});
ipcMain.handle("app:minimize", () => {
  mainWindow == null ? void 0 : mainWindow.minimize();
});
ipcMain.handle("app:maximize", () => {
  if (mainWindow == null ? void 0 : mainWindow.isMaximized()) {
    mainWindow.unmaximize();
  } else {
    mainWindow == null ? void 0 : mainWindow.maximize();
  }
});
ipcMain.handle("app:close", () => {
  mainWindow == null ? void 0 : mainWindow.close();
});
ipcMain.handle("app:isMaximized", () => {
  return (mainWindow == null ? void 0 : mainWindow.isMaximized()) ?? false;
});
ipcMain.handle("print:getAvailablePrinters", async () => {
  if (!mainWindow) return [];
  return getAvailablePrinters(mainWindow);
});
ipcMain.handle("print:printReceipt", async (_event, options) => {
  if (!mainWindow) return { success: false, error: "No main window" };
  return printReceipt(mainWindow, options);
});
ipcMain.handle("print:testPrint", async (_event, printerName, printerType) => {
  if (!mainWindow) return { success: false, error: "No main window" };
  return testPrint(mainWindow, printerName, printerType);
});
