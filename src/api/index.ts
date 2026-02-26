import apiClient from './client';
import type {
  LoginResponse,
  User,
  DeviceConfig,
  Category,
  Item,
  Order,
  OrderItem,
  OrderDiscount,
  Payment,
  SyncStatus,
  SyncResult,
  TodaySummary,
  PaymentSummary,
  CreateOrderDto,
  AddOrderItemDto,
  UpdateOrderItemDto,
  ApplyDiscountDto,
  ProcessPaymentDto,
  CashPaymentDto,
  CashPaymentResult,
  Shift,
  CashMovement,
  OpenShiftDto,
  CloseShiftDto,
  CashInDto,
  CashOutDto,
  PaidOutDto,
  CashDropDto,
  ShiftSummary,
  BirConfig,
  ZReading,
  ElectronicJournal,
  VatBreakdown,
  DateRangeQuery,
  ReportQuery,
  ExportQuery,
  XReading,
  SalesSummary,
  SalesByCategory,
  SalesByItem,
  SalesByPaymentMethod,
  SalesByHour,
  TransactionReport,
  VoidedTransaction,
  DiscountReport,
  RefundReport,
  ShiftReport,
  ZReadingReport,
  PaginatedResponse,
  RewardsStatus,
  RewardsTransactionRequest,
  RewardsTransactionResult,
  RewardsRedemptionResult,
} from '@/types';

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    apiClient.post<LoginResponse>('/auth/login', { email, password }),

  loginWithPin: (pin: string) =>
    apiClient.post<LoginResponse>('/auth/login/pin', { pin }),

  logout: () =>
    apiClient.post<{ message: string }>('/auth/logout'),

  getCurrentUser: () =>
    apiClient.get<User>('/auth/me'),

  getActiveUsers: () =>
    apiClient.get<User[]>('/auth/users'),

  setPin: (pin: string) =>
    apiClient.post<{ message: string }>('/auth/pin', { pin }),

  removePin: () =>
    apiClient.delete<{ message: string }>('/auth/pin'),

  verifyManagerOverride: (data: {
    email?: string;
    password?: string;
    pin?: string;
    requiredPermission: string;
  }) =>
    apiClient.post<{ approved: boolean; manager: { id: string; firstName: string; lastName: string } }>(
      '/auth/manager-override',
      data
    ),
};

// Device API
export const deviceApi = {
  register: (registrationCode: string, deviceName: string) =>
    apiClient.post<DeviceConfig>('/device/register', { registrationCode, deviceName }),

  getConfig: () =>
    apiClient.get<DeviceConfig>('/device/config'),

  getStatus: () =>
    apiClient.get<{ isRegistered: boolean }>('/device/status'),

  unregister: () =>
    apiClient.delete<{ message: string }>('/device/unregister'),

  verifyPortal: () =>
    apiClient.post<{ registered: boolean; offline?: boolean; reason?: string }>('/device/verify-portal'),
};

// Sync API
export const syncApi = {
  getStatus: () =>
    apiClient.get<SyncStatus>('/sync/status'),

  trigger: () =>
    apiClient.post<SyncResult>('/sync/trigger'),

  getHistory: (limit?: number) =>
    apiClient.get<unknown[]>('/sync/history', { limit }),
};

// Categories API
export const categoriesApi = {
  getAll: () =>
    apiClient.get<Category[]>('/categories'),

  getWithItems: () =>
    apiClient.get<Category[]>('/categories/with-items'),

  getById: (id: string) =>
    apiClient.get<Category>(`/categories/${id}`),
};

// Items API
export const itemsApi = {
  getAll: (params?: { categoryId?: string; search?: string }) =>
    apiClient.get<Item[]>('/items', params),

  search: (query: string) =>
    apiClient.get<Item[]>('/items/search', { q: query }),

  getById: (id: string) =>
    apiClient.get<Item>(`/items/${id}`),

  getBySku: (sku: string) =>
    apiClient.get<Item>(`/items/sku/${sku}`),

  getStats: () =>
    apiClient.get<{ totalItems: number; activeItems: number; inactiveItems: number; categoriesCount: number }>('/items/stats'),
};

// Orders API
export const ordersApi = {
  create: (dto: CreateOrderDto) =>
    apiClient.post<Order>('/orders', dto),

  getOpen: () =>
    apiClient.get<Order[]>('/orders/open'),

  getById: (id: string) =>
    apiClient.get<Order>(`/orders/${id}`),

  getAll: (params?: { status?: string; userId?: string; page?: number; limit?: number }) =>
    apiClient.get<{ data: Order[]; meta: { total: number; page: number; limit: number; totalPages: number } }>('/orders', params),

  update: (id: string, dto: Partial<CreateOrderDto>) =>
    apiClient.put<Order>(`/orders/${id}`, dto),

  addItem: (orderId: string, dto: AddOrderItemDto) =>
    apiClient.post<OrderItem>(`/orders/${orderId}/items`, dto),

  updateItem: (orderId: string, itemId: string, dto: UpdateOrderItemDto) =>
    apiClient.put<OrderItem>(`/orders/${orderId}/items/${itemId}`, dto),

  removeItem: (orderId: string, itemId: string) =>
    apiClient.delete<{ message: string }>(`/orders/${orderId}/items/${itemId}`),

  voidItem: (orderId: string, itemId: string, reason: string, approvedBy?: string) =>
    apiClient.post<OrderItem>(`/orders/${orderId}/items/${itemId}/void`, { reason, approvedBy }),

  applyDiscount: (orderId: string, dto: ApplyDiscountDto) =>
    apiClient.post<OrderDiscount>(`/orders/${orderId}/discounts`, dto),

  removeDiscount: (orderId: string, discountId: string) =>
    apiClient.delete<{ message: string }>(`/orders/${orderId}/discounts/${discountId}`),

  hold: (orderId: string) =>
    apiClient.post<Order>(`/orders/${orderId}/hold`),

  resume: (orderId: string) =>
    apiClient.post<Order>(`/orders/${orderId}/resume`),

  void: (orderId: string, reason: string, approvedBy?: string) =>
    apiClient.post<Order>(`/orders/${orderId}/void`, { reason, approvedBy }),

  getTodaySummary: () =>
    apiClient.get<TodaySummary>('/orders/summary/today'),
};

// Payments API
export const paymentsApi = {
  getForOrder: (orderId: string) =>
    apiClient.get<Payment[]>(`/orders/${orderId}/payments`),

  getSummary: (orderId: string) =>
    apiClient.get<PaymentSummary>(`/orders/${orderId}/payments/summary`),

  process: (orderId: string, dto: ProcessPaymentDto) =>
    apiClient.post<Payment>(`/orders/${orderId}/payments`, dto),

  processCash: (orderId: string, dto: CashPaymentDto) =>
    apiClient.post<CashPaymentResult>(`/orders/${orderId}/payments/cash`, dto),

  processSplit: (orderId: string, payments: ProcessPaymentDto[]) =>
    apiClient.post<Payment[]>(`/orders/${orderId}/payments/split`, { payments }),

  refund: (orderId: string, paymentId: string, amount: number, reason?: string, approvedBy?: string) =>
    apiClient.post<unknown>(`/orders/${orderId}/payments/refund`, { paymentId, amount, reason, approvedBy }),
};

// Sales Sync API
export const salesSyncApi = {
  getStatus: () =>
    apiClient.get<{ pending: number; inProgress: number; completed: number; failed: number; total: number }>('/sales-sync/status'),

  trigger: () =>
    apiClient.post<{ synced: number; failed: number; message: string }>('/sales-sync/trigger'),

  getFailed: () =>
    apiClient.get<unknown[]>('/sales-sync/failed'),

  retry: (id: string) =>
    apiClient.post<{ message: string }>(`/sales-sync/retry/${id}`),
};

// Shifts API
export const shiftsApi = {
  open: (dto: OpenShiftDto) =>
    apiClient.post<Shift>('/shifts/open', dto),

  close: (dto: CloseShiftDto) =>
    apiClient.post<Shift & { summary: ShiftSummary }>('/shifts/close', dto),

  getCurrent: () =>
    apiClient.get<(Shift & { summary: ShiftSummary }) | null>('/shifts/current'),

  getById: (id: string) =>
    apiClient.get<Shift & { summary: ShiftSummary }>(`/shifts/${id}`),

  getMovements: (shiftId: string) =>
    apiClient.get<CashMovement[]>(`/shifts/${shiftId}/movements`),

  getSummary: (shiftId: string) =>
    apiClient.get<{ shift: Shift; summary: ShiftSummary }>(`/shifts/${shiftId}/summary`),

  cashIn: (dto: CashInDto) =>
    apiClient.post<CashMovement>('/shifts/cash-in', dto),

  cashOut: (dto: CashOutDto) =>
    apiClient.post<CashMovement>('/shifts/cash-out', dto),

  paidOut: (dto: PaidOutDto) =>
    apiClient.post<CashMovement>('/shifts/paid-out', dto),

  cashDrop: (dto: CashDropDto) =>
    apiClient.post<CashMovement>('/shifts/cash-drop', dto),
};

// BIR Compliance API
export const birApi = {
  getConfig: () =>
    apiClient.get<BirConfig>('/bir/config'),

  getVatBreakdown: (grandTotal: number) =>
    apiClient.get<VatBreakdown>('/bir/vat-breakdown', { grandTotal }),

  generateZReading: () =>
    apiClient.post<ZReading>('/bir/z-reading'),

  getZReadings: (params?: { startDate?: string; endDate?: string; limit?: number }) =>
    apiClient.get<ZReading[]>('/bir/z-readings', params),

  getLatestZReading: () =>
    apiClient.get<ZReading | null>('/bir/z-reading/latest'),

  getJournalEntries: (params?: { startDate?: string; endDate?: string; limit?: number }) =>
    apiClient.get<ElectronicJournal[]>('/bir/journal', params),

  getJournalEntry: (id: string) =>
    apiClient.get<ElectronicJournal>(`/bir/journal/${id}`),

  getGrandTotalLog: (params?: { limit?: number }) =>
    apiClient.get<{ logs: unknown[]; currentTotal: number }>('/bir/grand-total-log', params),
};

// Reports API
export const reportsApi = {
  // X-Reading (current day summary)
  getXReading: () =>
    apiClient.get<XReading>('/reports/x-reading'),

  // Sales Reports
  getDailySales: (params?: DateRangeQuery) =>
    apiClient.get<SalesSummary>('/reports/sales/daily', params),

  getSalesByCategory: (params?: DateRangeQuery) =>
    apiClient.get<SalesByCategory[]>('/reports/sales/by-category', params),

  getSalesByItem: (params?: ReportQuery) =>
    apiClient.get<PaginatedResponse<SalesByItem>>('/reports/sales/by-item', params),

  getSalesByPaymentMethod: (params?: DateRangeQuery) =>
    apiClient.get<SalesByPaymentMethod[]>('/reports/sales/by-payment-method', params),

  getSalesByHour: (params?: DateRangeQuery) =>
    apiClient.get<SalesByHour[]>('/reports/sales/hourly', params),

  // Transaction Reports
  getTransactions: (params?: ReportQuery) =>
    apiClient.get<PaginatedResponse<TransactionReport>>('/reports/transactions', params),

  getVoidedTransactions: (params?: ReportQuery) =>
    apiClient.get<PaginatedResponse<VoidedTransaction>>('/reports/voids', params),

  getDiscountReport: (params?: DateRangeQuery) =>
    apiClient.get<DiscountReport[]>('/reports/discounts', params),

  getRefundReport: (params?: ReportQuery) =>
    apiClient.get<PaginatedResponse<RefundReport>>('/reports/refunds', params),

  // Shift Reports
  getShiftHistory: (params?: ReportQuery) =>
    apiClient.get<PaginatedResponse<ShiftReport>>('/reports/shifts', params),

  getShiftReport: (id: string) =>
    apiClient.get<ShiftReport>(`/reports/shifts/${id}`),

  // Z-Reading History
  getZReadingHistory: (params?: ReportQuery) =>
    apiClient.get<PaginatedResponse<ZReadingReport>>('/reports/z-readings', params),

  // Export endpoints
  exportDailySales: (params?: ExportQuery) =>
    apiClient.get<Blob>('/reports/sales/daily/export', { ...params, format: 'csv' }, { responseType: 'blob' }),

  exportSalesByCategory: (params?: ExportQuery) =>
    apiClient.get<Blob>('/reports/sales/by-category/export', { ...params, format: 'csv' }, { responseType: 'blob' }),

  exportSalesByItem: (params?: ExportQuery) =>
    apiClient.get<Blob>('/reports/sales/by-item/export', { ...params, format: 'csv' }, { responseType: 'blob' }),

  exportTransactions: (params?: ExportQuery) =>
    apiClient.get<Blob>('/reports/transactions/export', { ...params, format: 'csv' }, { responseType: 'blob' }),

  exportZReadings: (params?: ExportQuery) =>
    apiClient.get<Blob>('/reports/z-readings/export', { ...params, format: 'csv' }, { responseType: 'blob' }),
};

// Rewards API
export const rewardsApi = {
  getStatus: () =>
    apiClient.get<RewardsStatus>('/rewards/status'),

  createTransaction: (dto: RewardsTransactionRequest) =>
    apiClient.post<RewardsTransactionResult>('/rewards/transaction', dto),

  verifyRedemption: (redemptionId: string) =>
    apiClient.post<RewardsRedemptionResult>('/rewards/redemptions/verify', { redemptionId }),
};
