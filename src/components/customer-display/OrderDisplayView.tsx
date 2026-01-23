import { useMemo } from 'react';
import { ShoppingCart, Tag, CreditCard, CheckCircle } from 'lucide-react';
import type { Order } from '@/types';

interface OrderDisplayViewProps {
  order: Order | null;
  accentColor: string;
}

export default function OrderDisplayView({ order, accentColor }: OrderDisplayViewProps) {
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
    }).format(amount);
  };

  // Get non-voided items
  const activeItems = useMemo(() => {
    return order?.orderItems?.filter((item) => !item.isVoided) || [];
  }, [order?.orderItems]);

  // Calculate item count
  const totalItems = useMemo(() => {
    return activeItems.reduce((sum, item) => sum + item.quantity, 0);
  }, [activeItems]);

  if (!order) {
    return (
      <div className="flex flex-col items-center justify-center text-white">
        <ShoppingCart className="w-24 h-24 text-white/30 mb-4" />
        <p className="text-2xl text-white/50">No active order</p>
      </div>
    );
  }

  const isCompleted = order.status === 'COMPLETED';

  return (
    <div className="w-full max-w-3xl mx-auto">
      {/* Order header */}
      <div className="bg-white/10 rounded-t-2xl p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div
              className="w-14 h-14 rounded-full flex items-center justify-center"
              style={{ backgroundColor: accentColor }}
            >
              {isCompleted ? (
                <CheckCircle className="w-8 h-8 text-white" />
              ) : (
                <ShoppingCart className="w-8 h-8 text-white" />
              )}
            </div>
            <div>
              <h2 className="text-white text-2xl font-bold">
                {isCompleted ? 'Thank You!' : 'Your Order'}
              </h2>
              <p className="text-white/60">
                {totalItems} {totalItems === 1 ? 'item' : 'items'}
              </p>
            </div>
          </div>
          <div className="text-right">
            <p className="text-white/60 text-sm">Order Type</p>
            <p className="text-white font-semibold">
              {order.orderType?.replace('_', ' ') || 'N/A'}
            </p>
          </div>
        </div>
      </div>

      {/* Items list */}
      <div className="bg-white/5 max-h-[45vh] overflow-y-auto">
        {activeItems.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-white/40 text-lg">No items yet</p>
          </div>
        ) : (
          <div className="divide-y divide-white/10">
            {activeItems.map((item, index) => (
              <div
                key={item.id}
                className="flex items-center justify-between p-4 hover:bg-white/5 transition-colors animate-fade-in"
                style={{ animationDelay: `${index * 50}ms` }}
              >
                <div className="flex items-center gap-4">
                  <div
                    className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
                    style={{ backgroundColor: `${accentColor}80` }}
                  >
                    {item.quantity}
                  </div>
                  <div>
                    <p className="text-white font-medium text-lg">
                      {item.itemName}
                    </p>
                    {item.notes && (
                      <p className="text-white/50 text-sm">{item.notes}</p>
                    )}
                  </div>
                </div>
                <p className="text-white font-semibold text-lg">
                  {formatCurrency(item.totalPrice)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Totals section */}
      <div className="bg-white/10 rounded-b-2xl p-6 space-y-3">
        {/* Subtotal */}
        <div className="flex justify-between text-white/70">
          <span>Subtotal</span>
          <span>{formatCurrency(order.subtotal)}</span>
        </div>

        {/* Discount */}
        {order.discountTotal > 0 && (
          <div className="flex justify-between text-green-400">
            <span className="flex items-center gap-2">
              <Tag className="w-4 h-4" />
              Discount
            </span>
            <span>-{formatCurrency(order.discountTotal)}</span>
          </div>
        )}

        {/* Tax */}
        {order.taxTotal > 0 && (
          <div className="flex justify-between text-white/70">
            <span>Tax</span>
            <span>{formatCurrency(order.taxTotal)}</span>
          </div>
        )}

        {/* Divider */}
        <div className="border-t border-white/20 pt-3">
          {/* Grand Total */}
          <div className="flex justify-between items-center">
            <span className="text-white text-2xl font-bold">Total</span>
            <span
              className="text-4xl font-bold"
              style={{ color: accentColor }}
            >
              {formatCurrency(order.grandTotal)}
            </span>
          </div>
        </div>

        {/* Payment info if completed */}
        {isCompleted && order.payments && order.payments.length > 0 && (
          <div className="mt-4 pt-4 border-t border-white/20">
            <div className="flex items-center gap-2 text-green-400">
              <CreditCard className="w-5 h-5" />
              <span className="font-medium">
                Paid with {order.payments[0].paymentMethod.replace('_', ' ')}
              </span>
            </div>
            {order.payments[0].changeAmount > 0 && (
              <p className="text-white/60 mt-1">
                Change: {formatCurrency(order.payments[0].changeAmount)}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
