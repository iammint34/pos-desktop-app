// User types
export type UserRole = 'MANAGER' | 'STAFF';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  permissions?: string[];
}

export interface LoginResponse {
  accessToken: string;
  user: User;
  expiresAt: string;
}

// Device types
export interface DeviceConfig {
  id: string;
  deviceIdentifier: string;
  deviceName: string;
  storeId: string;
  storeName: string;
  branchId: string;
  branchName: string;
  isRegistered: boolean;
  lastSyncAt: string | null;
  // BIR Compliance Fields
  registeredName?: string;
  registeredAddress?: string;
  vatTin?: string;
  min?: string;
  serialNumber?: string;
  permitNumber?: string;
  ptuNo?: string;
  ptuDateIssued?: string;
  ptuValidUntil?: string;
  accreditationNo?: string;
  isVatRegistered?: boolean;
  nextInvoiceNumber?: number;
  grandTotalAccum?: number;
  zCounterNo?: number;
}

// Category types
export interface Category {
  id: string;
  portalId: string;
  name: string;
  description?: string;
  sortOrder: number;
  itemCount?: number;
  items?: Item[];
}

// Item types
export interface Item {
  id: string;
  portalId: string;
  sku?: string;
  name: string;
  description?: string;
  imageUrl?: string;
  price: number;
  category?: {
    id: string;
    name: string;
  };
}

// Order types
export type OrderStatus = 'OPEN' | 'HELD' | 'COMPLETED' | 'VOIDED';
export type OrderType = 'DINE_IN' | 'TAKEOUT' | 'DELIVERY' | 'DRIVE_THRU';

export interface Order {
  id: string;
  orderNumber: string;
  invoiceNumber?: string; // BIR sequential invoice number (e.g., "SI-000001")
  orderType: OrderType;
  status: OrderStatus;
  userId: string;
  customerName?: string;
  customerPhone?: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;

  // BIR VAT Breakdown
  vatableSales?: number;
  vatAmount?: number;
  vatExemptSales?: number;
  zeroRatedSales?: number;

  // B2B Customer Info (for claiming input tax)
  customerTin?: string;
  customerBusinessName?: string;
  customerBusinessAddress?: string;

  notes?: string;
  createdAt: string;
  closedAt?: string;
  orderItems: OrderItem[];
  discounts: OrderDiscount[];
  payments: Payment[];
  user?: {
    id: string;
    firstName: string;
    lastName: string;
  };
}

export interface OrderItem {
  id: string;
  orderId: string;
  itemId?: string;
  itemName: string;
  itemSku?: string;
  quantity: number;
  unitPrice: number;
  discountAmount: number;
  taxAmount: number;
  totalPrice: number;
  notes?: string;
  isVoided: boolean;
  voidReason?: string;
  item?: Item;
}

// Discount types
export type DiscountType = 'PERCENTAGE' | 'FIXED_AMOUNT';
export type DiscountScope = 'ORDER' | 'ITEM';

export interface OrderDiscount {
  id: string;
  orderId: string;
  orderItemId?: string;
  discountName: string;
  discountType: DiscountType;
  discountScope: DiscountScope;
  discountValue: number;
  discountAmount: number;
  reason?: string;
  appliedBy: string;
}

// Payment types
export type PaymentMethod = 'CASH' | 'CREDIT_CARD' | 'DEBIT_CARD' | 'MOBILE_PAYMENT' | 'GIFT_CARD' | 'STORE_CREDIT' | 'OTHER';
export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';

export interface Payment {
  id: string;
  orderId: string;
  paymentMethod: PaymentMethod;
  status: PaymentStatus;
  amount: number;
  tipAmount: number;
  changeAmount: number;
  referenceNumber?: string;
  processedAt: string;
  refunds?: Refund[];
}

export interface Refund {
  id: string;
  paymentId: string;
  orderId: string;
  amount: number;
  reason?: string;
  refundMethod: PaymentMethod;
  processedAt: string;
}

// Sync types
export interface SyncStatus {
  lastSyncAt: string | null;
  isOnline: boolean;
  pendingOrders: number;
}

export interface SyncResult {
  success: boolean;
  usersSync: { created: number; updated: number; errors: number };
  categoriesSync: { created: number; updated: number; errors: number };
  itemsSync: { created: number; updated: number; errors: number };
  syncedAt: string;
  errorMessage?: string;
}

// Summary types
export interface TodaySummary {
  completedOrders: number;
  totalSales: number;
  totalItems: number;
  voidedOrders: number;
  averageOrderValue: number;
}

export interface PaymentSummary {
  orderTotal: number;
  totalPaid: number;
  totalRefunded: number;
  totalTips: number;
  netPaid: number;
  remaining: number;
  isPaid: boolean;
}

// DTO types
export interface CreateOrderDto {
  orderType?: OrderType;
  customerName?: string;
  customerPhone?: string;
  notes?: string;
}

export interface AddOrderItemDto {
  itemId: string;
  quantity?: number;
  notes?: string;
}

export interface UpdateOrderItemDto {
  quantity?: number;
  notes?: string;
}

export interface ApplyDiscountDto {
  discountName: string;
  discountType: DiscountType;
  discountScope: DiscountScope;
  discountValue: number;
  orderItemId?: string;
  reason?: string;
}

export interface ProcessPaymentDto {
  paymentMethod: PaymentMethod;
  amount: number;
  tipAmount?: number;
  referenceNumber?: string;
}

export interface CashPaymentDto {
  amountTendered: number;
  tipAmount?: number;
}

export interface CashPaymentResult {
  payment: Payment;
  amountTendered: number;
  changeAmount: number;
}

// Print types
export type PrinterType = 'thermal' | 'desktop' | 'none';
export type ThermalPaperWidth = '58mm' | '80mm';

export interface PrinterInfo {
  name: string;
  displayName: string;
  description?: string;
  isDefault: boolean;
  status: number;
}

export interface PrintSettings {
  printerType: PrinterType;
  thermalPrinterName: string | null;
  thermalPaperWidth: ThermalPaperWidth;
  desktopPrinterName: string | null;
  autoPrintAfterPayment: boolean;
  autoPrintKitchenAfterOrder: boolean; // Print kitchen order when order is created
  autoPrintKitchenAfterPayment: boolean; // Print kitchen order after payment
  printCopies: number;
  usePrintDialog: boolean; // Use print dialog instead of silent printing
  useRawPrinting: boolean; // Use raw ESC/POS commands (recommended for thermal)
}

export interface PrintReceiptOptions {
  order: Order;
  printerType: PrinterType;
  printerName: string | null;
  paperWidth?: ThermalPaperWidth;
  copies?: number;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  showDialog?: boolean;
  useRawPrinting?: boolean;
  birConfig?: BirConfig;
}

export interface PrintResult {
  success: boolean;
  error?: string;
}

// Customer Display types
export interface DisplayInfo {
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

export type CustomerDisplayMode = 'idle' | 'order';

export interface CustomerDisplaySettings {
  enabled: boolean;
  displayId: number | null;
  idleTimeoutSeconds: number;
  adImages: string[];
  adIntervalSeconds: number;
  showStoreName: boolean;
  backgroundColor: string;
  accentColor: string;
}

export interface CustomerDisplayState {
  mode: CustomerDisplayMode;
  currentOrder: Order | null;
  storeName: string;
  branchName: string;
}

// Shift types
export type ShiftStatus = 'OPEN' | 'CLOSED';

export type CashMovementType =
  | 'OPENING_FLOAT'
  | 'CASH_SALE'
  | 'CHANGE_GIVEN'
  | 'TIP_CASH'
  | 'PAID_OUT'
  | 'DROP'
  | 'CASH_IN'
  | 'REFUND'
  | 'CLOSING_COUNT';

export interface Shift {
  id: string;
  operatorId: string;
  status: ShiftStatus;
  openedAt: string;
  closedAt?: string;
  openingCash: number;
  closingCash?: number;
  expectedCash?: number;
  variance?: number;
  notes?: string;
  operator?: {
    id: string;
    firstName: string;
    lastName: string;
  };
  cashMovements?: CashMovement[];
  _count?: {
    orders: number;
    cashMovements: number;
  };
  summary?: ShiftSummary;
}

export interface CashMovement {
  id: string;
  shiftId: string;
  movementType: CashMovementType;
  amount: number;
  referenceType?: string;
  referenceId?: string;
  reason?: string;
  performedBy: string;
  performedAt: string;
  createdAt: string;
}

export interface ShiftSummary {
  openingCash: number;
  totalCashSales: number;
  totalChangeGiven: number;
  totalCashRefunds: number;
  totalTips: number;
  totalPaidOuts: number;
  totalDrops: number;
  totalCashIn: number;
  expectedCash: number;
  orderCount: number;
}

// Shift DTOs
export interface OpenShiftDto {
  openingCash: number;
  notes?: string;
}

export interface CloseShiftDto {
  closingCash: number;
  notes?: string;
}

export interface CashInDto {
  amount: number;
  reason?: string;
}

export interface CashOutDto {
  amount: number;
  reason?: string;
}

export interface PaidOutDto {
  amount: number;
  reason: string;
}

export interface CashDropDto {
  amount: number;
  notes?: string;
}

export interface ShiftCloseResult {
  id: string;
  status: ShiftStatus;
  closingCash: number;
  expectedCash: number;
  variance: number;
  summary: ShiftSummary;
}

// BIR Compliance types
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
  nextInvoiceNumber: number;
  grandTotalAccum: number;
  zCounterNo: number;
}

export interface ZReading {
  id: string;
  zCounterNo: number;
  readingDate: string;
  openingGrandTotal: number;
  closingGrandTotal: number;
  grossSales: number;
  netSales: number;
  vatableSales: number;
  vatAmount: number;
  vatExemptSales: number;
  zeroRatedSales: number;
  totalDiscounts: number;
  totalRefunds: number;
  totalVoids: number;
  transactionCount: number;
  beginningInvoice: string;
  endingInvoice: string;
  cashierIds: string;
  generatedAt: string;
  generatedBy: string;
}

export interface ElectronicJournal {
  id: string;
  orderId: string;
  invoiceNumber: string;
  transactionType: 'SALE' | 'REFUND' | 'VOID';
  receiptData: string;
  receiptHash: string;
  transactionDate: string;
  operatorId: string;
  operatorName: string;
  createdAt: string;
}

export interface GrandTotalLog {
  id: string;
  invoiceNumber: string;
  orderId: string;
  amount: number;
  runningTotal: number;
  transactionType: 'SALE' | 'REFUND' | 'VOID';
  createdAt: string;
}

export interface VatBreakdown {
  vatableSales: number;
  vatAmount: number;
  vatExemptSales: number;
  zeroRatedSales: number;
}

export interface BirReceiptData {
  registeredName: string;
  registeredAddress: string;
  vatTin: string;
  min: string;
  ptuNo: string;
  ptuDateIssued: string;
  ptuValidUntil: string;
  invoiceNumber: string;
  transactionDate: string;
  cashierName: string;
  items: {
    name: string;
    quantity: number;
    unitPrice: number;
    totalPrice: number;
  }[];
  subtotal: number;
  discountTotal: number;
  grandTotal: number;
  vatableSales: number;
  vatAmount: number;
  vatExemptSales: number;
  zeroRatedSales: number;
  customerTin?: string;
  customerBusinessName?: string;
  customerBusinessAddress?: string;
  isVatRegistered: boolean;
}

// Report types
export interface DateRangeQuery {
  startDate?: string;
  endDate?: string;
  [key: string]: string | number | undefined;
}

export interface ReportQuery extends DateRangeQuery {
  page?: number;
  limit?: number;
}

export interface ExportQuery extends DateRangeQuery {
  format?: 'json' | 'csv';
}

export interface SalesSummary {
  totalOrders: number;
  completedOrders: number;
  voidedOrders: number;
  grossSales: number;
  totalDiscounts: number;
  totalRefunds: number;
  netSales: number;
  totalTax: number;
  vatableSales: number;
  vatAmount: number;
  vatExemptSales: number;
  zeroRatedSales: number;
  cashSales: number;
  cardSales: number;
  otherSales: number;
  averageOrderValue: number;
  periodStart: string;
  periodEnd: string;
}

export interface XReading extends SalesSummary {
  generatedAt: string;
  cashierName?: string;
  shiftId?: string;
  openingCash?: number;
  expectedCash?: number;
  firstTransaction?: string;
  lastTransaction?: string;
  transactionCount: number;
}

export interface SalesByCategory {
  categoryId: string;
  categoryName: string;
  itemCount: number;
  quantitySold: number;
  grossSales: number;
  discounts: number;
  netSales: number;
  percentage: number;
}

export interface SalesByItem {
  itemId: string;
  itemName: string;
  itemSku?: string;
  categoryName?: string;
  quantitySold: number;
  grossSales: number;
  discounts: number;
  netSales: number;
  averagePrice: number;
}

export interface SalesByPaymentMethod {
  paymentMethod: string;
  transactionCount: number;
  totalAmount: number;
  tipAmount: number;
  percentage: number;
}

export interface SalesByHour {
  hour: number;
  hourLabel: string;
  orderCount: number;
  totalSales: number;
  itemsSold: number;
}

export interface TransactionReport {
  id: string;
  orderNumber: string;
  invoiceNumber?: string;
  orderType: string;
  status: string;
  customerName?: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
  itemCount: number;
  paymentMethod?: string;
  cashierName?: string;
  createdAt: string;
  closedAt?: string;
}

export interface VoidedTransaction {
  id: string;
  orderNumber: string;
  invoiceNumber?: string;
  originalTotal: number;
  voidReason?: string;
  voidedBy?: string;
  voidedAt: string;
  cashierName?: string;
  itemCount: number;
}

export interface DiscountReport {
  discountId: string;
  discountName: string;
  discountType: string;
  discountScope: string;
  timesApplied: number;
  totalDiscountAmount: number;
  ordersAffected: number;
}

export interface RefundReport {
  id: string;
  orderId: string;
  orderNumber: string;
  paymentMethod: string;
  refundMethod: string;
  amount: number;
  reason?: string;
  processedBy?: string;
  processedAt: string;
}

export interface ShiftReport {
  id: string;
  operatorId: string;
  operatorName: string;
  status: ShiftStatus;
  openedAt: string;
  closedAt?: string;
  duration?: string;
  openingCash: number;
  closingCash?: number;
  expectedCash: number;
  variance?: number;
  orderCount: number;
  totalSales: number;
  cashSales: number;
  cardSales: number;
  totalCashIn: number;
  totalCashOut: number;
  totalPaidOuts: number;
  totalDrops: number;
  totalRefunds: number;
}

export interface ZReadingReport {
  id: string;
  zCounterNo: number;
  readingDate: string;
  beginningInvoice: string;
  endingInvoice: string;
  openingGrandTotal: number;
  closingGrandTotal: number;
  grossSales: number;
  netSales: number;
  vatableSales: number;
  vatAmount: number;
  vatExemptSales: number;
  zeroRatedSales: number;
  totalDiscounts: number;
  totalRefunds: number;
  totalVoids: number;
  transactionCount: number;
  voidCount: number;
  refundCount: number;
  closedBy: string;
  syncStatus: string;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

// Rewards types
export interface RewardsStatus {
  enabled: boolean;
}

export interface RewardsTransactionRequest {
  orderId: string;
  orderNumber: string;
  amount: number;
  cashierName?: string;
  items: {
    name: string;
    quantity: number;
    amount: number;
  }[];
}

export interface RewardsTransactionResult {
  success: boolean;
  qrImage?: string;
  qrExpiresAt?: string;
  pointsEarned?: number;
  error?: string;
}

export interface RewardsRedemptionResult {
  success: boolean;
  redemptionId?: string;
  rewardName?: string;
  rewardType?: string;
  customerFirstName?: string;
  customerLastName?: string;
  pointsSpent?: number;
  status?: string;
  error?: string;
}
