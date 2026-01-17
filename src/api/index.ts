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

  voidItem: (orderId: string, itemId: string, reason: string) =>
    apiClient.post<OrderItem>(`/orders/${orderId}/items/${itemId}/void`, { reason }),

  applyDiscount: (orderId: string, dto: ApplyDiscountDto) =>
    apiClient.post<OrderDiscount>(`/orders/${orderId}/discounts`, dto),

  removeDiscount: (orderId: string, discountId: string) =>
    apiClient.delete<{ message: string }>(`/orders/${orderId}/discounts/${discountId}`),

  hold: (orderId: string) =>
    apiClient.post<Order>(`/orders/${orderId}/hold`),

  resume: (orderId: string) =>
    apiClient.post<Order>(`/orders/${orderId}/resume`),

  void: (orderId: string, reason: string) =>
    apiClient.post<Order>(`/orders/${orderId}/void`, { reason }),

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

  refund: (orderId: string, paymentId: string, amount: number, reason?: string) =>
    apiClient.post<unknown>(`/orders/${orderId}/payments/refund`, { paymentId, amount, reason }),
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
