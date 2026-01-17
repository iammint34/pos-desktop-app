import type { Order } from '@/types';

interface ReceiptProps {
  order: Order;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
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

export default function Receipt({
  order,
  storeName = 'Store Name',
  branchName,
  storeAddress,
  cashierName,
}: ReceiptProps) {
  const activeItems = order.orderItems.filter((item) => !item.isVoided);
  const cashPayment = order.payments.find((p) => p.paymentMethod === 'CASH');

  return (
    <div className="bg-white p-6 max-w-sm mx-auto font-mono text-sm">
      {/* Header */}
      <div className="text-center border-b border-dashed border-gray-400 pb-4 mb-4">
        <h1 className="text-lg font-bold">{storeName}</h1>
        {branchName && <p className="text-sm">{branchName}</p>}
        {storeAddress && <p className="text-xs text-gray-600">{storeAddress}</p>}
      </div>

      {/* Order Info */}
      <div className="border-b border-dashed border-gray-400 pb-4 mb-4">
        <p className="text-center font-bold text-base mb-3">Order #{order.orderNumber}</p>
        <div className="grid grid-cols-2 gap-1 text-xs">
          <span className="text-gray-600">Date:</span>
          <span className="text-right">{formatDate(order.createdAt)}</span>
          <span className="text-gray-600">Time:</span>
          <span className="text-right">{formatTime(order.createdAt)}</span>
          <span className="text-gray-600">Type:</span>
          <span className="text-right">{formatOrderType(order.orderType)}</span>
          {cashierName && (
            <>
              <span className="text-gray-600">Cashier:</span>
              <span className="text-right">{cashierName}</span>
            </>
          )}
          {order.customerName && (
            <>
              <span className="text-gray-600">Customer:</span>
              <span className="text-right">{order.customerName}</span>
            </>
          )}
          {order.customerPhone && (
            <>
              <span className="text-gray-600">Phone:</span>
              <span className="text-right">{order.customerPhone}</span>
            </>
          )}
        </div>
      </div>

      {/* Items */}
      <div className="mb-4">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-300">
              <th className="text-left py-1 w-8">Qty</th>
              <th className="text-left py-1">Item</th>
              <th className="text-right py-1 w-16">Price</th>
            </tr>
          </thead>
          <tbody>
            {activeItems.map((item) => (
              <tr key={item.id} className="border-b border-gray-100">
                <td className="py-2 text-center align-top">{item.quantity}</td>
                <td className="py-2">
                  <p className="font-medium">{item.itemName}</p>
                  {item.itemSku && <p className="text-gray-500 text-xs">{item.itemSku}</p>}
                  <p className="text-gray-500">{formatCurrency(item.unitPrice)} each</p>
                </td>
                <td className="py-2 text-right align-top">{formatCurrency(item.totalPrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Discounts */}
      {order.discounts.length > 0 && (
        <div className="border-t border-dashed border-gray-400 pt-2 mb-2">
          {order.discounts.map((discount) => (
            <div key={discount.id} className="flex justify-between text-xs text-green-600">
              <span>{discount.discountName}</span>
              <span>-{formatCurrency(discount.discountAmount)}</span>
            </div>
          ))}
        </div>
      )}

      {/* Totals */}
      <div className="border-t border-dashed border-gray-400 pt-3 mb-4">
        <div className="flex justify-between text-xs mb-1">
          <span>Subtotal:</span>
          <span>{formatCurrency(order.subtotal)}</span>
        </div>
        {Number(order.discountTotal) > 0 && (
          <div className="flex justify-between text-xs text-green-600 mb-1">
            <span>Discount:</span>
            <span>-{formatCurrency(order.discountTotal)}</span>
          </div>
        )}
        {Number(order.taxTotal) > 0 && (
          <div className="flex justify-between text-xs mb-1">
            <span>Tax:</span>
            <span>{formatCurrency(order.taxTotal)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-base border-t border-gray-300 pt-2 mt-2">
          <span>TOTAL:</span>
          <span>{formatCurrency(order.grandTotal)}</span>
        </div>
      </div>

      {/* Payment Info */}
      <div className="border-t border-dashed border-gray-400 pt-3 mb-4">
        {order.payments.map((payment) => (
          <div key={payment.id}>
            <div className="flex justify-between text-xs mb-1">
              <span>{formatPaymentMethod(payment.paymentMethod)}:</span>
              <span>{formatCurrency(payment.amount)}</span>
            </div>
            {Number(payment.tipAmount) > 0 && (
              <div className="flex justify-between text-xs mb-1">
                <span>Tip:</span>
                <span>{formatCurrency(payment.tipAmount)}</span>
              </div>
            )}
          </div>
        ))}
        {cashPayment && Number(cashPayment.changeAmount) > 0 && (
          <div className="flex justify-between font-bold text-sm bg-gray-100 p-2 mt-2">
            <span>Change Due:</span>
            <span>{formatCurrency(cashPayment.changeAmount)}</span>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="text-center border-t border-dashed border-gray-400 pt-4">
        <p className="font-bold">Thank you for your purchase!</p>
        <p className="text-xs text-gray-500">Please come again</p>
      </div>
    </div>
  );
}
