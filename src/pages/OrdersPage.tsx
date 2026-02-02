import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Search,
  Eye,
  X,
  Clock,
  CheckCircle,
  XCircle,
  Pause,
  Printer,
  Loader2,
  ChefHat,
  Ban,
  RotateCcw,
} from 'lucide-react';
import { ordersApi } from '@/api';
import type { Order, OrderItem, OrderStatus } from '@/types';
import { usePrintReceipt } from '@/hooks/usePrintReceipt';
import VoidItemModal from '@/components/VoidItemModal';
import VoidOrderModal from '@/components/VoidOrderModal';
import RefundModal from '@/components/RefundModal';
import clsx from 'clsx';

const STATUS_CONFIG: Record<OrderStatus, { label: string; color: string; icon: React.ElementType }> = {
  OPEN: { label: 'Open', color: 'text-blue-600 bg-blue-100', icon: Clock },
  HELD: { label: 'Held', color: 'text-yellow-600 bg-yellow-100', icon: Pause },
  COMPLETED: { label: 'Completed', color: 'text-green-600 bg-green-100', icon: CheckCircle },
  VOIDED: { label: 'Voided', color: 'text-red-600 bg-red-100', icon: XCircle },
};

export default function OrdersPage() {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<OrderStatus | ''>('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [page, setPage] = useState(1);
  const [printingOrderId, setPrintingOrderId] = useState<string | null>(null);

  const { printReceipt, printKitchenOrder, isConfigured } = usePrintReceipt();
  const [printingKitchenOrderId, setPrintingKitchenOrderId] = useState<string | null>(null);

  const handlePrintReceipt = async (order: Order) => {
    if (!isConfigured) return;
    setPrintingOrderId(order.id);
    await printReceipt(order);
    setPrintingOrderId(null);
  };

  const handlePrintKitchenOrder = async (order: Order) => {
    if (!isConfigured) return;
    setPrintingKitchenOrderId(order.id);
    await printKitchenOrder(order);
    setPrintingKitchenOrderId(null);
  };

  const { data, isLoading } = useQuery({
    queryKey: ['orders', statusFilter, page],
    queryFn: () => ordersApi.getAll({
      status: statusFilter || undefined,
      page,
      limit: 20,
    }),
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const { data: todaySummary } = useQuery({
    queryKey: ['today-summary'],
    queryFn: () => ordersApi.getTodaySummary(),
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const orders = data?.data || [];
  const meta = data?.meta;

  const filteredOrders = searchQuery
    ? orders.filter(o =>
        o.orderNumber.includes(searchQuery) ||
        o.customerName?.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : orders;

  return (
    <div className="h-full flex flex-col p-4">
      {/* Summary Cards */}
      {todaySummary && (
        <div className="grid grid-cols-4 gap-4 mb-4">
          <div className="card p-4">
            <p className="text-sm text-gray-500">Today's Orders</p>
            <p className="text-2xl font-bold text-gray-900">{todaySummary.completedOrders}</p>
          </div>
          <div className="card p-4">
            <p className="text-sm text-gray-500">Total Sales</p>
            <p className="text-2xl font-bold text-green-600">₱{Number(todaySummary.totalSales).toFixed(2)}</p>
          </div>
          <div className="card p-4">
            <p className="text-sm text-gray-500">Avg. Order Value</p>
            <p className="text-2xl font-bold text-primary-600">₱{Number(todaySummary.averageOrderValue).toFixed(2)}</p>
          </div>
          <div className="card p-4">
            <p className="text-sm text-gray-500">Voided Orders</p>
            <p className="text-2xl font-bold text-red-600">{todaySummary.voidedOrders}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="flex gap-4 mb-4">
        <div className="relative flex-[3]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none z-10" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order number or customer..."
            className="w-full pl-12 pr-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value as OrderStatus | '');
            setPage(1); // Reset to first page when filter changes
          }}
          className="input-pos flex-[1]"
        >
          <option value="">All Status</option>
          <option value="OPEN">Open</option>
          <option value="HELD">Held</option>
          <option value="COMPLETED">Completed</option>
          <option value="VOIDED">Voided</option>
        </select>
      </div>

      {/* Orders Table */}
      <div className="card flex-1 overflow-hidden flex flex-col">
        <div className="overflow-x-auto flex-1">
          <table className="w-full">
            <thead className="bg-gray-50 sticky top-0">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order #</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Customer</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Items</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Total</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredOrders.map((order) => {
                const statusConfig = STATUS_CONFIG[order.status];
                const StatusIcon = statusConfig.icon;
                return (
                  <tr key={order.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">#{order.orderNumber}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">{order.orderType.replace('_', ' ')}</td>
                    <td className="px-4 py-3">
                      <span className={clsx('inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium', statusConfig.color)}>
                        <StatusIcon className="w-3 h-3" />
                        {statusConfig.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-500">{order.customerName || '-'}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {order.orderItems?.filter(i => !i.isVoided).length || 0} items
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-900">₱{Number(order.grandTotal).toFixed(2)}</td>
                    <td className="px-4 py-3 text-sm text-gray-500">
                      {new Date(order.createdAt).toLocaleTimeString()}
                    </td>
                    <td className="px-4 py-3 flex gap-1">
                      <button
                        onClick={() => setSelectedOrder(order)}
                        className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors"
                        title="View Details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      {isConfigured && (
                        <button
                          onClick={() => handlePrintKitchenOrder(order)}
                          disabled={printingKitchenOrderId === order.id}
                          className="p-2 text-gray-400 hover:text-orange-600 hover:bg-orange-50 rounded-lg transition-colors disabled:opacity-50"
                          title="Print Kitchen Order"
                        >
                          {printingKitchenOrderId === order.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <ChefHat className="w-4 h-4" />
                          )}
                        </button>
                      )}
                      {isConfigured && order.status === 'COMPLETED' && (
                        <button
                          onClick={() => handlePrintReceipt(order)}
                          disabled={printingOrderId === order.id}
                          className="p-2 text-gray-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg transition-colors disabled:opacity-50"
                          title="Print Receipt"
                        >
                          {printingOrderId === order.id ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Printer className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {filteredOrders.length === 0 && !isLoading && (
            <div className="text-center py-12 text-gray-400">
              <p>No orders found</p>
            </div>
          )}
        </div>

        {/* Pagination */}
        {meta && meta.totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50">
            <p className="text-sm text-gray-500">
              Showing {(page - 1) * meta.limit + 1} to {Math.min(page * meta.limit, meta.total)} of {meta.total}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="btn-secondary px-3 py-1 text-sm"
              >
                Previous
              </button>
              <button
                onClick={() => setPage(p => Math.min(meta.totalPages, p + 1))}
                disabled={page === meta.totalPages}
                className="btn-secondary px-3 py-1 text-sm"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Order Detail Modal */}
      {selectedOrder && (
        <OrderDetailModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onRefresh={() => {
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            queryClient.invalidateQueries({ queryKey: ['today-summary'] });
          }}
        />
      )}
    </div>
  );
}

function OrderDetailModal({
  order,
  onClose,
  onRefresh,
}: {
  order: Order;
  onClose: () => void;
  onRefresh: () => void;
}) {
  const statusConfig = STATUS_CONFIG[order.status];
  const StatusIcon = statusConfig.icon;
  const TITLE_BAR_HEIGHT = 40;
  const [isPrinting, setIsPrinting] = useState(false);
  const [isPrintingKitchen, setIsPrintingKitchen] = useState(false);
  const [showVoidOrder, setShowVoidOrder] = useState(false);
  const [showRefund, setShowRefund] = useState(false);
  const [voidingItem, setVoidingItem] = useState<OrderItem | null>(null);

  const { printReceipt, printKitchenOrder, isConfigured } = usePrintReceipt();

  const handlePrint = async () => {
    if (!isConfigured) return;
    setIsPrinting(true);
    await printReceipt(order);
    setIsPrinting(false);
  };

  const handlePrintKitchen = async () => {
    if (!isConfigured) return;
    setIsPrintingKitchen(true);
    await printKitchenOrder(order);
    setIsPrintingKitchen(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[75vh] overflow-hidden flex flex-col mx-4">
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Order #{order.orderNumber}</h2>
            <p className="text-gray-500 text-sm">
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className={clsx('inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-sm font-medium', statusConfig.color)}>
              <StatusIcon className="w-4 h-4" />
              {statusConfig.label}
            </span>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Order Info */}
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Type</p>
              <p className="font-medium">{order.orderType.replace('_', ' ')}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Cashier</p>
              <p className="font-medium">{order.user?.firstName} {order.user?.lastName}</p>
            </div>
            {order.customerName && (
              <div>
                <p className="text-sm text-gray-500">Customer</p>
                <p className="font-medium">{order.customerName}</p>
              </div>
            )}
            {order.customerPhone && (
              <div>
                <p className="text-sm text-gray-500">Phone</p>
                <p className="font-medium">{order.customerPhone}</p>
              </div>
            )}
          </div>

          {/* Items */}
          <div>
            <h3 className="font-medium text-gray-900 mb-2">Items</h3>
            <div className="space-y-2">
              {order.orderItems.map((item) => (
                <div
                  key={item.id}
                  className={clsx(
                    'flex justify-between items-center p-3 bg-gray-50 rounded-lg',
                    item.isVoided && 'opacity-50'
                  )}
                >
                  <div className={clsx(item.isVoided && 'line-through')}>
                    <p className="font-medium">{item.itemName}</p>
                    <p className="text-sm text-gray-500">
                      ₱{Number(item.unitPrice).toFixed(2)} x {item.quantity}
                    </p>
                    {item.isVoided && (
                      <p className="text-xs text-red-500 mt-1">
                        Voided{item.voidReason ? `: ${item.voidReason}` : ''}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <p className={clsx('font-medium', item.isVoided && 'line-through')}>
                      ₱{Number(item.totalPrice).toFixed(2)}
                    </p>
                    {!item.isVoided && order.status !== 'VOIDED' && (
                      <button
                        onClick={() => setVoidingItem(item)}
                        className="p-1.5 text-red-500 hover:bg-red-50 rounded transition-colors"
                        title="Void Item"
                      >
                        <Ban className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Totals */}
          <div className="bg-gray-50 rounded-xl p-4 space-y-2">
            <div className="flex justify-between text-sm">
              <span className="text-gray-500">Subtotal</span>
              <span>₱{Number(order.subtotal).toFixed(2)}</span>
            </div>
            {Number(order.discountTotal) > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount</span>
                <span>-₱{Number(order.discountTotal).toFixed(2)}</span>
              </div>
            )}
            {Number(order.taxTotal) > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-gray-500">Tax</span>
                <span>₱{Number(order.taxTotal).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-lg border-t pt-2">
              <span>Total</span>
              <span className="text-primary-600">₱{Number(order.grandTotal).toFixed(2)}</span>
            </div>
          </div>

          {/* Payments */}
          {order.payments && order.payments.length > 0 && (
            <div>
              <h3 className="font-medium text-gray-900 mb-2">Payments</h3>
              <div className="space-y-2">
                {order.payments.map((payment) => (
                  <div key={payment.id} className="flex justify-between items-center p-3 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium">{payment.paymentMethod.replace('_', ' ')}</p>
                      <p className="text-sm text-gray-500">
                        {new Date(payment.processedAt).toLocaleString()}
                      </p>
                    </div>
                    <p className="font-medium">₱{Number(payment.amount).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 border-t flex flex-wrap gap-3">
          {/* Void Order - only for non-voided orders */}
          {order.status !== 'VOIDED' && (
            <button
              onClick={() => setShowVoidOrder(true)}
              className="flex items-center justify-center gap-2 px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
            >
              <Ban className="w-4 h-4" />
              Void Order
            </button>
          )}

          {/* Refund - only for completed orders with payments */}
          {order.status === 'COMPLETED' && order.payments && order.payments.length > 0 && (
            <button
              onClick={() => setShowRefund(true)}
              className="flex items-center justify-center gap-2 px-4 py-2 border border-orange-300 text-orange-600 rounded-lg hover:bg-orange-50 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Refund
            </button>
          )}

          {isConfigured && (
            <button
              onClick={handlePrintKitchen}
              disabled={isPrintingKitchen}
              className="flex items-center justify-center gap-2 px-4 py-2 border border-orange-300 text-orange-600 rounded-lg hover:bg-orange-50 transition-colors"
            >
              {isPrintingKitchen ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Printing...
                </>
              ) : (
                <>
                  <ChefHat className="w-4 h-4" />
                  Kitchen
                </>
              )}
            </button>
          )}
          {isConfigured && order.status === 'COMPLETED' && (
            <button
              onClick={handlePrint}
              disabled={isPrinting}
              className="btn-primary flex items-center justify-center gap-2"
            >
              {isPrinting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Printing...
                </>
              ) : (
                <>
                  <Printer className="w-4 h-4" />
                  Reprint
                </>
              )}
            </button>
          )}
          <button onClick={onClose} className="btn-secondary flex-1">
            Close
          </button>
        </div>

        {/* Void Item Modal */}
        {voidingItem && (
          <VoidItemModal
            orderId={order.id}
            item={voidingItem}
            onClose={() => setVoidingItem(null)}
            onSuccess={() => {
              setVoidingItem(null);
              onRefresh();
            }}
          />
        )}

        {/* Void Order Modal */}
        {showVoidOrder && (
          <VoidOrderModal
            order={order}
            onClose={() => setShowVoidOrder(false)}
            onSuccess={() => {
              setShowVoidOrder(false);
              onRefresh();
              onClose();
            }}
          />
        )}

        {/* Refund Modal */}
        {showRefund && (
          <RefundModal
            order={order}
            onClose={() => setShowRefund(false)}
            onSuccess={() => {
              setShowRefund(false);
              onRefresh();
            }}
          />
        )}
      </div>
    </div>
  );
}
