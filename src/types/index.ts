// User types
export type UserRole = 'MANAGER' | 'STAFF';

export interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  role: UserRole;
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
  orderType: OrderType;
  status: OrderStatus;
  userId: string;
  customerName?: string;
  customerPhone?: string;
  subtotal: number;
  discountTotal: number;
  taxTotal: number;
  grandTotal: number;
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
  printCopies: number;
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
}

export interface PrintResult {
  success: boolean;
  error?: string;
}
