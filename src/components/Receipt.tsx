import type { Order, BirConfig } from '@/types';

interface ReceiptProps {
  order: Order;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  birConfig?: BirConfig;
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

export default function Receipt({
  order,
  storeName = 'Store Name',
  branchName,
  storeAddress,
  cashierName,
  birConfig,
}: ReceiptProps) {
  const activeItems = order.orderItems.filter((item) => !item.isVoided);
  const cashPayment = order.payments.find((p) => p.paymentMethod === 'CASH');
  const hasBirConfig = !!birConfig;
  const isVatRegistered = birConfig?.isVatRegistered ?? true;

  return (
    <div className="bg-white p-6 max-w-sm mx-auto font-mono text-sm">
      {/* BIR Header - Required Business Info */}
      <div className="text-center border-b border-dashed border-gray-400 pb-4 mb-4">
        <h1 className="text-lg font-bold">{birConfig?.registeredName || storeName}</h1>
        {branchName && <p className="text-sm">{branchName}</p>}
        <p className="text-xs text-gray-600 mt-1">
          {birConfig?.registeredAddress || storeAddress || 'Address'}
        </p>

        {/* BIR Required Fields */}
        {hasBirConfig && (
          <div className="mt-2 text-xs">
            <p>VAT REG TIN: {birConfig.vatTin}</p>
            <p>MIN: {birConfig.min}</p>
            {birConfig.serialNumber && <p>S/N: {birConfig.serialNumber}</p>}
          </div>
        )}

        {/* VAT Registration Status */}
        <p className="text-xs font-bold mt-2">
          {isVatRegistered ? 'VAT REGISTERED' : 'NON-VAT'}
        </p>
      </div>

      {/* Invoice/Order Info */}
      <div className="border-b border-dashed border-gray-400 pb-4 mb-4">
        {/* BIR Invoice Number */}
        {order.invoiceNumber && (
          <p className="text-center font-bold text-base mb-2">
            SALES INVOICE: {order.invoiceNumber}
          </p>
        )}
        <p className="text-center text-sm mb-3">Order #{order.orderNumber}</p>

        <div className="grid grid-cols-2 gap-1 text-xs">
          <span className="text-gray-600">Date:</span>
          <span className="text-right">{formatDate(order.closedAt || order.createdAt)}</span>
          <span className="text-gray-600">Time:</span>
          <span className="text-right">{formatTime(order.closedAt || order.createdAt)}</span>
          <span className="text-gray-600">Type:</span>
          <span className="text-right">{formatOrderType(order.orderType)}</span>
          {cashierName && (
            <>
              <span className="text-gray-600">Cashier:</span>
              <span className="text-right">{cashierName}</span>
            </>
          )}
        </div>

        {/* Customer Info */}
        {(order.customerName || order.customerPhone) && (
          <div className="mt-2 pt-2 border-t border-gray-200">
            <p className="text-xs font-semibold mb-1">CUSTOMER:</p>
            <div className="grid grid-cols-2 gap-1 text-xs">
              {order.customerName && (
                <>
                  <span className="text-gray-600">Name:</span>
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
        )}

        {/* B2B Customer Info (for claiming input tax) */}
        {order.customerTin && (
          <div className="mt-2 pt-2 border-t border-gray-200">
            <p className="text-xs font-semibold mb-1">SOLD TO:</p>
            <div className="text-xs">
              {order.customerBusinessName && <p>{order.customerBusinessName}</p>}
              {order.customerBusinessAddress && (
                <p className="text-gray-600">{order.customerBusinessAddress}</p>
              )}
              <p>TIN: {order.customerTin}</p>
            </div>
          </div>
        )}
      </div>

      {/* Items */}
      <div className="mb-4">
        <table className="w-full text-xs">
          <thead>
            <tr className="border-b border-gray-300">
              <th className="text-left py-1 w-8">Qty</th>
              <th className="text-left py-1">Item</th>
              <th className="text-right py-1 w-16">Amount</th>
            </tr>
          </thead>
          <tbody>
            {activeItems.map((item) => (
              <tr key={item.id} className="border-b border-gray-100">
                <td className="py-2 text-center align-top">{item.quantity}</td>
                <td className="py-2">
                  <p className="font-medium">{item.itemName}</p>
                  {item.itemSku && <p className="text-gray-500 text-xs">{item.itemSku}</p>}
                  <p className="text-gray-500">@ {formatCurrency(item.unitPrice)}</p>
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
            <span>Less: Discount</span>
            <span>-{formatCurrency(order.discountTotal)}</span>
          </div>
        )}
        <div className="flex justify-between font-bold text-base border-t border-gray-300 pt-2 mt-2">
          <span>TOTAL DUE:</span>
          <span>{formatCurrency(order.grandTotal)}</span>
        </div>
      </div>

      {/* BIR VAT Breakdown - Required */}
      {isVatRegistered && (
        <div className="border-t border-dashed border-gray-400 pt-3 mb-4 text-xs">
          <p className="font-semibold mb-2">VAT BREAKDOWN:</p>
          <div className="space-y-1">
            <div className="flex justify-between">
              <span>VATable Sales:</span>
              <span>{formatCurrency(order.vatableSales || 0)}</span>
            </div>
            <div className="flex justify-between">
              <span>VAT (12%):</span>
              <span>{formatCurrency(order.vatAmount || 0)}</span>
            </div>
            {(order.vatExemptSales ?? 0) > 0 && (
              <div className="flex justify-between">
                <span>VAT Exempt Sales:</span>
                <span>{formatCurrency(order.vatExemptSales || 0)}</span>
              </div>
            )}
            {(order.zeroRatedSales ?? 0) > 0 && (
              <div className="flex justify-between">
                <span>Zero-Rated Sales:</span>
                <span>{formatCurrency(order.zeroRatedSales || 0)}</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Payment Info */}
      <div className="border-t border-dashed border-gray-400 pt-3 mb-4">
        <p className="text-xs font-semibold mb-2">PAYMENT:</p>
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
            <span>CHANGE:</span>
            <span>{formatCurrency(cashPayment.changeAmount)}</span>
          </div>
        )}
      </div>

      {/* BIR Footer - Required Statements */}
      <div className="text-center border-t border-dashed border-gray-400 pt-4">
        {/* PTU Info */}
        {hasBirConfig && birConfig.ptuNo && (
          <div className="text-xs text-gray-600 mb-3">
            <p>Permit to Use No.: {birConfig.ptuNo}</p>
            <p>
              Date Issued: {birConfig.ptuDateIssued ? formatDate(birConfig.ptuDateIssued) : 'N/A'}
            </p>
            <p>
              Valid Until: {birConfig.ptuValidUntil ? formatDate(birConfig.ptuValidUntil) : 'N/A'}
            </p>
          </div>
        )}

        {/* BIR Required Statement */}
        <p className="font-bold text-xs mb-2">THIS SERVES AS YOUR SALES INVOICE</p>
        <p className="text-xs text-gray-500 mb-2">
          This receipt is system-generated and does not require signature.
        </p>

        <div className="border-t border-gray-200 pt-3 mt-2">
          <p className="font-bold">Thank you for your purchase!</p>
          <p className="text-xs text-gray-500">Please come again</p>
        </div>
      </div>
    </div>
  );
}
