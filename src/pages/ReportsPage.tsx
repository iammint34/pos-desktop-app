import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  FileText,
  Download,
  Calendar,
  DollarSign,
  ShoppingCart,
  CreditCard,
  Clock,
  TrendingUp,
  ChevronLeft,
  ChevronRight,
  Printer,
  RefreshCw,
  Ban,
  Percent,
  Users,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import { reportsApi, birApi } from '@/api';
import clsx from 'clsx';
import { useAuthStore } from '@/store';
import { POS_PERMISSIONS } from '@/constants/permissions';

type ReportTab = 'x-reading' | 'daily-sales' | 'by-category' | 'by-item' | 'by-payment' | 'by-hour' | 'transactions' | 'voids' | 'discounts' | 'refunds' | 'shifts' | 'z-readings';

const TABS: { id: ReportTab; label: string; icon: React.ElementType }[] = [
  { id: 'x-reading', label: 'X-Reading', icon: FileText },
  { id: 'daily-sales', label: 'Daily Sales', icon: DollarSign },
  { id: 'by-category', label: 'By Category', icon: ShoppingCart },
  { id: 'by-item', label: 'By Item', icon: ShoppingCart },
  { id: 'by-payment', label: 'By Payment', icon: CreditCard },
  { id: 'by-hour', label: 'By Hour', icon: Clock },
  { id: 'transactions', label: 'Transactions', icon: FileText },
  { id: 'voids', label: 'Voids', icon: Ban },
  { id: 'discounts', label: 'Discounts', icon: Percent },
  { id: 'refunds', label: 'Refunds', icon: RefreshCw },
  { id: 'shifts', label: 'Shifts', icon: Users },
  { id: 'z-readings', label: 'Z-Readings', icon: FileText },
];

export default function ReportsPage() {
  const { hasPermission } = useAuthStore();
  const canGenerateZReading = hasPermission(POS_PERMISSIONS.GENERATE_Z_READING);
  const canExportReports = hasPermission(POS_PERMISSIONS.EXPORT_REPORTS);

  const [activeTab, setActiveTab] = useState<ReportTab>('x-reading');
  const [startDate, setStartDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });
  const [endDate, setEndDate] = useState(() => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  });

  const dateParams = { startDate, endDate };

  return (
    <div className="h-full flex flex-col p-4">
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-bold text-gray-900">Reports</h1>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white rounded-lg border px-3 py-2">
            <Calendar className="w-4 h-4 text-gray-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="border-none focus:outline-none text-sm"
            />
            <span className="text-gray-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="border-none focus:outline-none text-sm"
            />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-4 overflow-x-auto pb-2">
        {TABS.filter((tab) => tab.id !== 'z-readings' || canGenerateZReading).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={clsx(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                activeTab === tab.id
                  ? 'bg-primary-600 text-white'
                  : 'bg-white text-gray-600 hover:bg-gray-100'
              )}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div className="flex-1 overflow-hidden">
        {activeTab === 'x-reading' && <XReadingReport />}
        {activeTab === 'daily-sales' && <DailySalesReport dateParams={dateParams} canExport={canExportReports} />}
        {activeTab === 'by-category' && <SalesByCategoryReport dateParams={dateParams} canExport={canExportReports} />}
        {activeTab === 'by-item' && <SalesByItemReport dateParams={dateParams} canExport={canExportReports} />}
        {activeTab === 'by-payment' && <SalesByPaymentReport dateParams={dateParams} />}
        {activeTab === 'by-hour' && <SalesByHourReport dateParams={dateParams} />}
        {activeTab === 'transactions' && <TransactionsReport dateParams={dateParams} canExport={canExportReports} />}
        {activeTab === 'voids' && <VoidsReport dateParams={dateParams} />}
        {activeTab === 'discounts' && <DiscountsReport dateParams={dateParams} />}
        {activeTab === 'refunds' && <RefundsReport dateParams={dateParams} />}
        {activeTab === 'shifts' && <ShiftsReport dateParams={dateParams} />}
        {activeTab === 'z-readings' && <ZReadingsReport dateParams={dateParams} canExport={canExportReports} />}
      </div>
    </div>
  );
}

// X-Reading Report Component
function XReadingReport() {
  const { data, isLoading, refetch } = useQuery({
    queryKey: ['x-reading'],
    queryFn: () => reportsApi.getXReading(),
    refetchInterval: 15000, // Auto-refresh every 15 seconds for real-time data
  });

  const handlePrint = () => {
    window.print();
  };

  if (isLoading) {
    return <LoadingState />;
  }

  if (!data) {
    return <EmptyState message="No data available" />;
  }

  return (
    <div className="card h-full overflow-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-gray-900">X-Reading Report</h2>
          <p className="text-gray-500 text-sm">Current day summary (no reset)</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => refetch()} className="btn-secondary flex items-center gap-2">
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
          <button onClick={handlePrint} className="btn-primary flex items-center gap-2">
            <Printer className="w-4 h-4" />
            Print
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-4 gap-4">
          <SummaryCard label="Completed Orders" value={data.completedOrders} />
          <SummaryCard label="Gross Sales" value={formatCurrency(data.grossSales)} color="green" />
          <SummaryCard label="Discounts" value={formatCurrency(data.totalDiscounts)} color="orange" />
          <SummaryCard label="Net Sales" value={formatCurrency(data.netSales)} color="blue" />
        </div>

        {/* Transaction Info */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-gray-50 rounded-xl p-4">
            <h3 className="font-medium text-gray-900 mb-3">Transaction Info</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">First Transaction</span>
                <span className="font-medium">{data.firstTransaction || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Last Transaction</span>
                <span className="font-medium">{data.lastTransaction || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Transaction Count</span>
                <span className="font-medium">{data.transactionCount}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Voided Orders</span>
                <span className="font-medium text-red-600">{data.voidedOrders}</span>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-4">
            <h3 className="font-medium text-gray-900 mb-3">VAT Breakdown</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">VATable Sales</span>
                <span className="font-medium">{formatCurrency(data.vatableSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">VAT Amount (12%)</span>
                <span className="font-medium">{formatCurrency(data.vatAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">VAT Exempt</span>
                <span className="font-medium">{formatCurrency(data.vatExemptSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Zero Rated</span>
                <span className="font-medium">{formatCurrency(data.zeroRatedSales)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Payment Breakdown */}
        <div className="bg-gray-50 rounded-xl p-4">
          <h3 className="font-medium text-gray-900 mb-3">Payment Breakdown</h3>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">Cash</span>
              <span className="font-medium">{formatCurrency(data.cashSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Card</span>
              <span className="font-medium">{formatCurrency(data.cardSales)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Other</span>
              <span className="font-medium">{formatCurrency(data.otherSales)}</span>
            </div>
          </div>
        </div>

        {/* Shift Info */}
        {data.shiftId && (
          <div className="bg-gray-50 rounded-xl p-4">
            <h3 className="font-medium text-gray-900 mb-3">Shift Info</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Cashier</span>
                <span className="font-medium">{data.cashierName || '-'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Opening Cash</span>
                <span className="font-medium">{formatCurrency(data.openingCash || 0)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Expected Cash</span>
                <span className="font-medium">{formatCurrency(data.expectedCash || 0)}</span>
              </div>
            </div>
          </div>
        )}

        <p className="text-xs text-gray-400 text-center">
          Generated at {new Date(data.generatedAt).toLocaleString()}
        </p>
      </div>
    </div>
  );
}

// Daily Sales Report Component
function DailySalesReport({ dateParams, canExport = true }: { dateParams: { startDate: string; endDate: string }; canExport?: boolean }) {
  const { data, isLoading } = useQuery({
    queryKey: ['daily-sales', dateParams],
    queryFn: () => reportsApi.getDailySales(dateParams),
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const handleExport = async () => {
    try {
      const blob = await reportsApi.exportDailySales(dateParams);
      downloadBlob(blob, `daily-sales-${dateParams.startDate}.csv`);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  if (isLoading) return <LoadingState />;
  if (!data) return <EmptyState message="No sales data for selected period" />;

  return (
    <div className="card h-full overflow-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">Daily Sales Summary</h2>
        {canExport && (
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      <div className="space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <SummaryCard label="Total Orders" value={data.totalOrders} />
          <SummaryCard label="Completed" value={data.completedOrders} color="green" />
          <SummaryCard label="Voided" value={data.voidedOrders} color="red" />
          <SummaryCard label="Avg. Order Value" value={formatCurrency(data.averageOrderValue)} color="blue" />
        </div>

        <div className="grid grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-xl p-4">
            <h3 className="font-medium text-gray-900 mb-3">Sales</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Gross Sales</span>
                <span className="font-medium">{formatCurrency(data.grossSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Discounts</span>
                <span className="font-medium text-orange-600">-{formatCurrency(data.totalDiscounts)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Refunds</span>
                <span className="font-medium text-red-600">-{formatCurrency(data.totalRefunds)}</span>
              </div>
              <div className="flex justify-between border-t pt-2">
                <span className="font-medium">Net Sales</span>
                <span className="font-bold text-green-600">{formatCurrency(data.netSales)}</span>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-4">
            <h3 className="font-medium text-gray-900 mb-3">VAT Breakdown</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">VATable Sales</span>
                <span className="font-medium">{formatCurrency(data.vatableSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">VAT Amount</span>
                <span className="font-medium">{formatCurrency(data.vatAmount)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">VAT Exempt</span>
                <span className="font-medium">{formatCurrency(data.vatExemptSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Zero Rated</span>
                <span className="font-medium">{formatCurrency(data.zeroRatedSales)}</span>
              </div>
            </div>
          </div>

          <div className="bg-gray-50 rounded-xl p-4">
            <h3 className="font-medium text-gray-900 mb-3">By Payment Method</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">Cash</span>
                <span className="font-medium">{formatCurrency(data.cashSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Card</span>
                <span className="font-medium">{formatCurrency(data.cardSales)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">Other</span>
                <span className="font-medium">{formatCurrency(data.otherSales)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Sales by Category Report
function SalesByCategoryReport({ dateParams, canExport = true }: { dateParams: { startDate: string; endDate: string }; canExport?: boolean }) {
  const { data, isLoading } = useQuery({
    queryKey: ['sales-by-category', dateParams],
    queryFn: () => reportsApi.getSalesByCategory(dateParams),
    refetchInterval: 30000, // Auto-refresh every 30 seconds
  });

  const handleExport = async () => {
    try {
      const blob = await reportsApi.exportSalesByCategory(dateParams);
      downloadBlob(blob, `sales-by-category-${dateParams.startDate}.csv`);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  if (isLoading) return <LoadingState />;
  if (!data || data.length === 0) return <EmptyState message="No category sales data" />;

  const totalSales = data.reduce((sum, c) => sum + c.netSales, 0);

  return (
    <div className="card h-full overflow-auto p-6">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-bold text-gray-900">Sales by Category</h2>
        {canExport && (
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Items</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qty Sold</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Gross</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Discounts</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Net Sales</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">%</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {data.map((cat) => (
            <tr key={cat.categoryId} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-900">{cat.categoryName}</td>
              <td className="px-4 py-3 text-right text-gray-600">{cat.itemCount}</td>
              <td className="px-4 py-3 text-right text-gray-600">{cat.quantitySold}</td>
              <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(cat.grossSales)}</td>
              <td className="px-4 py-3 text-right text-orange-600">{formatCurrency(cat.discounts)}</td>
              <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(cat.netSales)}</td>
              <td className="px-4 py-3 text-right text-gray-600">{cat.percentage.toFixed(1)}%</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-gray-50">
          <tr>
            <td className="px-4 py-3 font-bold text-gray-900">Total</td>
            <td className="px-4 py-3 text-right font-bold">{data.reduce((s, c) => s + c.itemCount, 0)}</td>
            <td className="px-4 py-3 text-right font-bold">{data.reduce((s, c) => s + c.quantitySold, 0)}</td>
            <td className="px-4 py-3 text-right font-bold">{formatCurrency(data.reduce((s, c) => s + c.grossSales, 0))}</td>
            <td className="px-4 py-3 text-right font-bold text-orange-600">{formatCurrency(data.reduce((s, c) => s + c.discounts, 0))}</td>
            <td className="px-4 py-3 text-right font-bold text-green-600">{formatCurrency(totalSales)}</td>
            <td className="px-4 py-3 text-right font-bold">100%</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// Sales by Item Report
function SalesByItemReport({ dateParams, canExport = true }: { dateParams: { startDate: string; endDate: string }; canExport?: boolean }) {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['sales-by-item', dateParams, page],
    queryFn: () => reportsApi.getSalesByItem({ ...dateParams, page, limit: 20 }),
    refetchInterval: 30000,
  });

  const handleExport = async () => {
    try {
      const blob = await reportsApi.exportSalesByItem(dateParams);
      downloadBlob(blob, `sales-by-item-${dateParams.startDate}.csv`);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  if (isLoading) return <LoadingState />;
  if (!data || data.data.length === 0) return <EmptyState message="No item sales data" />;

  return (
    <div className="card h-full overflow-hidden flex flex-col">
      <div className="flex justify-between items-center p-4 border-b">
        <h2 className="text-xl font-bold text-gray-900">Sales by Item</h2>
        {canExport && (
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Item</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">SKU</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Qty Sold</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Gross</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Discounts</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Net Sales</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Avg Price</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.data.map((item) => (
              <tr key={item.itemId} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{item.itemName}</td>
                <td className="px-4 py-3 text-gray-500 text-sm">{item.itemSku || '-'}</td>
                <td className="px-4 py-3 text-gray-500">{item.categoryName || '-'}</td>
                <td className="px-4 py-3 text-right font-medium">{item.quantitySold}</td>
                <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(item.grossSales)}</td>
                <td className="px-4 py-3 text-right text-orange-600">{formatCurrency(item.discounts)}</td>
                <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(item.netSales)}</td>
                <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(item.averagePrice)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination meta={data.meta} page={page} setPage={setPage} />
    </div>
  );
}

// Sales by Payment Method Report
function SalesByPaymentReport({ dateParams }: { dateParams: { startDate: string; endDate: string } }) {
  const { data, isLoading } = useQuery({
    queryKey: ['sales-by-payment', dateParams],
    queryFn: () => reportsApi.getSalesByPaymentMethod(dateParams),
    refetchInterval: 30000,
  });

  if (isLoading) return <LoadingState />;
  if (!data || data.length === 0) return <EmptyState message="No payment data" />;

  return (
    <div className="card h-full overflow-auto p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Sales by Payment Method</h2>

      <div className="grid grid-cols-2 gap-6">
        <div>
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Method</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Transactions</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Tips</th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {data.map((pm) => (
                <tr key={pm.paymentMethod} className="hover:bg-gray-50">
                  <td className="px-4 py-3 font-medium text-gray-900">{pm.paymentMethod.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-right text-gray-600">{pm.transactionCount}</td>
                  <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(pm.totalAmount)}</td>
                  <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(pm.tipAmount)}</td>
                  <td className="px-4 py-3 text-right text-gray-600">{pm.percentage.toFixed(1)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-center">
          {/* Simple bar chart representation */}
          <div className="space-y-3 w-full max-w-md">
            {data.map((pm) => (
              <div key={pm.paymentMethod}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-600">{pm.paymentMethod.replace('_', ' ')}</span>
                  <span className="font-medium">{pm.percentage.toFixed(1)}%</span>
                </div>
                <div className="h-4 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary-600 rounded-full"
                    style={{ width: `${pm.percentage}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// Sales by Hour Report
function SalesByHourReport({ dateParams }: { dateParams: { startDate: string; endDate: string } }) {
  const { data, isLoading } = useQuery({
    queryKey: ['sales-by-hour', dateParams],
    queryFn: () => reportsApi.getSalesByHour(dateParams),
    refetchInterval: 30000,
  });

  if (isLoading) return <LoadingState />;
  if (!data || data.length === 0) return <EmptyState message="No hourly data" />;

  const maxSales = Math.max(...data.map(h => h.totalSales));

  return (
    <div className="card h-full overflow-auto p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Hourly Sales Breakdown</h2>

      <div className="space-y-2">
        {data.filter(h => h.orderCount > 0).map((h) => (
          <div key={h.hour} className="flex items-center gap-4">
            <span className="w-32 text-sm text-gray-600">{h.hourLabel}</span>
            <div className="flex-1 h-8 bg-gray-100 rounded-lg overflow-hidden">
              <div
                className="h-full bg-primary-600 rounded-lg flex items-center justify-end px-2"
                style={{ width: maxSales > 0 ? `${(h.totalSales / maxSales) * 100}%` : '0%' }}
              >
                {h.totalSales > 0 && (
                  <span className="text-xs text-white font-medium">{formatCurrency(h.totalSales)}</span>
                )}
              </div>
            </div>
            <span className="w-16 text-sm text-right text-gray-500">{h.orderCount} orders</span>
          </div>
        ))}
      </div>

      {data.filter(h => h.orderCount > 0).length === 0 && (
        <EmptyState message="No sales during this period" />
      )}
    </div>
  );
}

// Transactions Report
function TransactionsReport({ dateParams, canExport = true }: { dateParams: { startDate: string; endDate: string }; canExport?: boolean }) {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['transactions', dateParams, page],
    queryFn: () => reportsApi.getTransactions({ ...dateParams, page, limit: 20 }),
    refetchInterval: 30000,
  });

  const handleExport = async () => {
    try {
      const blob = await reportsApi.exportTransactions(dateParams);
      downloadBlob(blob, `transactions-${dateParams.startDate}.csv`);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  if (isLoading) return <LoadingState />;
  if (!data || data.data.length === 0) return <EmptyState message="No transactions found" />;

  return (
    <div className="card h-full overflow-hidden flex flex-col">
      <div className="flex justify-between items-center p-4 border-b">
        <h2 className="text-xl font-bold text-gray-900">Transaction History</h2>
        {canExport && (
          <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order #</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Invoice #</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Time</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Items</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Payment</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Cashier</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.data.map((t) => (
              <tr key={t.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">#{t.orderNumber}</td>
                <td className="px-4 py-3 text-gray-500 text-sm">{t.invoiceNumber || '-'}</td>
                <td className="px-4 py-3 text-gray-500 text-sm">{new Date(t.createdAt).toLocaleString()}</td>
                <td className="px-4 py-3 text-gray-500">{t.orderType.replace('_', ' ')}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={t.status} />
                </td>
                <td className="px-4 py-3 text-right text-gray-600">{t.itemCount}</td>
                <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(t.grandTotal)}</td>
                <td className="px-4 py-3 text-gray-500">{t.paymentMethod?.replace('_', ' ') || '-'}</td>
                <td className="px-4 py-3 text-gray-500">{t.cashierName || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination meta={data.meta} page={page} setPage={setPage} />
    </div>
  );
}

// Voids Report
function VoidsReport({ dateParams }: { dateParams: { startDate: string; endDate: string } }) {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['voids', dateParams, page],
    queryFn: () => reportsApi.getVoidedTransactions({ ...dateParams, page, limit: 20 }),
    refetchInterval: 30000,
  });

  if (isLoading) return <LoadingState />;
  if (!data || data.data.length === 0) return <EmptyState message="No voided transactions" />;

  return (
    <div className="card h-full overflow-hidden flex flex-col">
      <div className="flex justify-between items-center p-4 border-b">
        <h2 className="text-xl font-bold text-gray-900">Voided Transactions</h2>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order #</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Invoice #</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Voided At</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Original Total</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Voided By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.data.map((v) => (
              <tr key={v.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">#{v.orderNumber}</td>
                <td className="px-4 py-3 text-gray-500 text-sm">{v.invoiceNumber || '-'}</td>
                <td className="px-4 py-3 text-gray-500 text-sm">{new Date(v.voidedAt).toLocaleString()}</td>
                <td className="px-4 py-3 text-right font-medium text-red-600">{formatCurrency(v.originalTotal)}</td>
                <td className="px-4 py-3 text-gray-500">{v.voidReason || '-'}</td>
                <td className="px-4 py-3 text-gray-500">{v.voidedBy || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination meta={data.meta} page={page} setPage={setPage} />
    </div>
  );
}

// Discounts Report
function DiscountsReport({ dateParams }: { dateParams: { startDate: string; endDate: string } }) {
  const { data, isLoading } = useQuery({
    queryKey: ['discounts', dateParams],
    queryFn: () => reportsApi.getDiscountReport(dateParams),
    refetchInterval: 30000,
  });

  if (isLoading) return <LoadingState />;
  if (!data || data.length === 0) return <EmptyState message="No discounts applied" />;

  return (
    <div className="card h-full overflow-auto p-6">
      <h2 className="text-xl font-bold text-gray-900 mb-6">Discount Report</h2>

      <table className="w-full">
        <thead className="bg-gray-50">
          <tr>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Discount Name</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Type</th>
            <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Scope</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Times Applied</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Orders Affected</th>
            <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {data.map((d) => (
            <tr key={d.discountId} className="hover:bg-gray-50">
              <td className="px-4 py-3 font-medium text-gray-900">{d.discountName}</td>
              <td className="px-4 py-3 text-gray-500">{d.discountType}</td>
              <td className="px-4 py-3 text-gray-500">{d.discountScope}</td>
              <td className="px-4 py-3 text-right text-gray-600">{d.timesApplied}</td>
              <td className="px-4 py-3 text-right text-gray-600">{d.ordersAffected}</td>
              <td className="px-4 py-3 text-right font-medium text-orange-600">{formatCurrency(d.totalDiscountAmount)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot className="bg-gray-50">
          <tr>
            <td colSpan={5} className="px-4 py-3 font-bold text-gray-900">Total</td>
            <td className="px-4 py-3 text-right font-bold text-orange-600">
              {formatCurrency(data.reduce((s, d) => s + d.totalDiscountAmount, 0))}
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

// Refunds Report
function RefundsReport({ dateParams }: { dateParams: { startDate: string; endDate: string } }) {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['refunds', dateParams, page],
    queryFn: () => reportsApi.getRefundReport({ ...dateParams, page, limit: 20 }),
    refetchInterval: 30000,
  });

  if (isLoading) return <LoadingState />;
  if (!data || data.data.length === 0) return <EmptyState message="No refunds processed" />;

  return (
    <div className="card h-full overflow-hidden flex flex-col">
      <div className="flex justify-between items-center p-4 border-b">
        <h2 className="text-xl font-bold text-gray-900">Refund Report</h2>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Order #</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Processed At</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Original Method</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Refund Method</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Amount</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Reason</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Processed By</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.data.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">#{r.orderNumber}</td>
                <td className="px-4 py-3 text-gray-500 text-sm">{new Date(r.processedAt).toLocaleString()}</td>
                <td className="px-4 py-3 text-gray-500">{r.paymentMethod.replace('_', ' ')}</td>
                <td className="px-4 py-3 text-gray-500">{r.refundMethod.replace('_', ' ')}</td>
                <td className="px-4 py-3 text-right font-medium text-red-600">{formatCurrency(r.amount)}</td>
                <td className="px-4 py-3 text-gray-500">{r.reason || '-'}</td>
                <td className="px-4 py-3 text-gray-500">{r.processedBy || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination meta={data.meta} page={page} setPage={setPage} />
    </div>
  );
}

// Shifts Report
function ShiftsReport({ dateParams }: { dateParams: { startDate: string; endDate: string } }) {
  const [page, setPage] = useState(1);

  const { data, isLoading } = useQuery({
    queryKey: ['shifts', dateParams, page],
    queryFn: () => reportsApi.getShiftHistory({ ...dateParams, page, limit: 20 }),
    refetchInterval: 30000,
  });

  if (isLoading) return <LoadingState />;
  if (!data || data.data.length === 0) return <EmptyState message="No shifts found" />;

  return (
    <div className="card h-full overflow-hidden flex flex-col">
      <div className="flex justify-between items-center p-4 border-b">
        <h2 className="text-xl font-bold text-gray-900">Shift History</h2>
      </div>

      <div className="flex-1 overflow-auto">
        <table className="w-full">
          <thead className="bg-gray-50 sticky top-0">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Operator</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Opened</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Closed</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Duration</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Orders</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Total Sales</th>
              <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Variance</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {data.data.map((s) => (
              <tr key={s.id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium text-gray-900">{s.operatorName}</td>
                <td className="px-4 py-3">
                  <span className={clsx(
                    'px-2 py-1 rounded-full text-xs font-medium',
                    s.status === 'OPEN' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'
                  )}>
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-gray-500 text-sm">{new Date(s.openedAt).toLocaleString()}</td>
                <td className="px-4 py-3 text-gray-500 text-sm">{s.closedAt ? new Date(s.closedAt).toLocaleString() : '-'}</td>
                <td className="px-4 py-3 text-gray-500">{s.duration || '-'}</td>
                <td className="px-4 py-3 text-right text-gray-600">{s.orderCount}</td>
                <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(s.totalSales)}</td>
                <td className={clsx(
                  'px-4 py-3 text-right font-medium',
                  s.variance === undefined ? 'text-gray-400' :
                  s.variance === 0 ? 'text-green-600' :
                  s.variance > 0 ? 'text-green-600' : 'text-red-600'
                )}>
                  {s.variance !== undefined ? formatCurrency(s.variance) : '-'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Pagination meta={data.meta} page={page} setPage={setPage} />
    </div>
  );
}

// Z-Readings Report
function ZReadingsReport({ dateParams, canExport = true }: { dateParams: { startDate: string; endDate: string }; canExport?: boolean }) {
  const [page, setPage] = useState(1);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [closeDayResult, setCloseDayResult] = useState<{ success: boolean; message: string } | null>(null);
  const queryClient = useQueryClient();

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['z-readings', dateParams, page],
    queryFn: () => reportsApi.getZReadingHistory({ ...dateParams, page, limit: 20 }),
    refetchInterval: 30000,
  });

  const closeDayMutation = useMutation({
    mutationFn: () => birApi.generateZReading(),
    onSuccess: (data) => {
      setCloseDayResult({ success: true, message: `Z-Reading #${data.zCounterNo} generated successfully!` });
      queryClient.invalidateQueries({ queryKey: ['z-readings'] });
      refetch();
    },
    onError: (error: any) => {
      setCloseDayResult({ success: false, message: error?.message || 'Failed to generate Z-Reading' });
    },
  });

  const handleCloseDay = () => {
    setShowConfirmDialog(false);
    setCloseDayResult(null);
    closeDayMutation.mutate();
  };

  const handleExport = async () => {
    try {
      const blob = await reportsApi.exportZReadings(dateParams);
      downloadBlob(blob, `z-readings-${dateParams.startDate}.csv`);
    } catch (error) {
      console.error('Export failed:', error);
    }
  };

  if (isLoading) return <LoadingState />;

  return (
    <div className="card h-full overflow-hidden flex flex-col">
      <div className="flex justify-between items-center p-4 border-b">
        <h2 className="text-xl font-bold text-gray-900">Z-Reading History</h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowConfirmDialog(true)}
            className="btn-primary flex items-center gap-2"
            disabled={closeDayMutation.isPending}
          >
            <FileText className="w-4 h-4" />
            {closeDayMutation.isPending ? 'Generating...' : 'Close Day (Z-Reading)'}
          </button>
          {canExport && (
            <button onClick={handleExport} className="btn-secondary flex items-center gap-2">
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          )}
        </div>
      </div>

      {/* Result Alert */}
      {closeDayResult && (
        <div className={clsx(
          'mx-4 mt-4 p-4 rounded-lg flex items-center gap-3',
          closeDayResult.success ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'
        )}>
          {closeDayResult.success ? (
            <CheckCircle className="w-5 h-5 text-green-500" />
          ) : (
            <AlertCircle className="w-5 h-5 text-red-500" />
          )}
          <span>{closeDayResult.message}</span>
          <button
            onClick={() => setCloseDayResult(null)}
            className="ml-auto text-gray-500 hover:text-gray-700"
          >
            &times;
          </button>
        </div>
      )}

      {/* Confirm Dialog */}
      {showConfirmDialog && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4 shadow-xl">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Close Day - Generate Z-Reading</h3>
            <p className="text-gray-600 mb-4">
              This will generate an official Z-Reading report for today and close the day.
              This action is required by BIR regulations at the end of each business day.
            </p>
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-4">
              <p className="text-sm text-yellow-800">
                <strong>Important:</strong> Z-Reading cannot be reversed.
                Make sure all transactions for the day are complete.
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setShowConfirmDialog(false)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button
                onClick={handleCloseDay}
                className="btn-primary"
              >
                Generate Z-Reading
              </button>
            </div>
          </div>
        </div>
      )}

      {(!data || data.data.length === 0) ? (
        <div className="flex-1 flex items-center justify-center">
          <EmptyState message="No Z-Readings found. Click 'Close Day' to generate your first Z-Reading." />
        </div>
      ) : (
        <>
          <div className="flex-1 overflow-auto">
            <table className="w-full">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Z-Counter</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Date</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Invoice Range</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Transactions</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Gross Sales</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Net Sales</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">VAT</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Opening GT</th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Closing GT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data?.data.map((z) => (
                  <tr key={z.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 font-medium text-gray-900">{z.zCounterNo}</td>
                    <td className="px-4 py-3 text-gray-500 text-sm">{new Date(z.readingDate).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-gray-500 text-sm">{z.beginningInvoice} - {z.endingInvoice}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{z.transactionCount}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(z.grossSales)}</td>
                    <td className="px-4 py-3 text-right font-medium text-gray-900">{formatCurrency(z.netSales)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(z.vatAmount)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(z.openingGrandTotal)}</td>
                    <td className="px-4 py-3 text-right text-gray-600">{formatCurrency(z.closingGrandTotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {data && <Pagination meta={data.meta} page={page} setPage={setPage} />}
        </>
      )}
    </div>
  );
}

// Helper Components
function SummaryCard({ label, value, color = 'default' }: { label: string; value: string | number; color?: 'default' | 'green' | 'red' | 'orange' | 'blue' }) {
  const colorClasses = {
    default: 'text-gray-900',
    green: 'text-green-600',
    red: 'text-red-600',
    orange: 'text-orange-600',
    blue: 'text-primary-600',
  };

  return (
    <div className="bg-gray-50 rounded-xl p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className={clsx('text-2xl font-bold', colorClasses[color])}>{value}</p>
    </div>
  );
}

function LoadingState() {
  return (
    <div className="card h-full flex items-center justify-center">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-gray-500">Loading report...</p>
      </div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="card h-full flex items-center justify-center">
      <div className="text-center">
        <TrendingUp className="w-12 h-12 text-gray-300 mx-auto mb-4" />
        <p className="text-gray-500">{message}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const config: Record<string, { bg: string; text: string }> = {
    COMPLETED: { bg: 'bg-green-100', text: 'text-green-700' },
    VOIDED: { bg: 'bg-red-100', text: 'text-red-700' },
    OPEN: { bg: 'bg-blue-100', text: 'text-blue-700' },
    HELD: { bg: 'bg-yellow-100', text: 'text-yellow-700' },
  };

  const { bg, text } = config[status] || { bg: 'bg-gray-100', text: 'text-gray-700' };

  return (
    <span className={clsx('px-2 py-1 rounded-full text-xs font-medium', bg, text)}>
      {status}
    </span>
  );
}

function Pagination({ meta, page, setPage }: { meta: { total: number; page: number; limit: number; totalPages: number }; page: number; setPage: (p: number) => void }) {
  if (meta.totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between px-4 py-3 border-t bg-gray-50">
      <p className="text-sm text-gray-500">
        Showing {(page - 1) * meta.limit + 1} to {Math.min(page * meta.limit, meta.total)} of {meta.total}
      </p>
      <div className="flex gap-2">
        <button
          onClick={() => setPage(Math.max(1, page - 1))}
          disabled={page === 1}
          className="btn-secondary px-3 py-1 text-sm flex items-center gap-1 disabled:opacity-50"
        >
          <ChevronLeft className="w-4 h-4" />
          Previous
        </button>
        <button
          onClick={() => setPage(Math.min(meta.totalPages, page + 1))}
          disabled={page === meta.totalPages}
          className="btn-secondary px-3 py-1 text-sm flex items-center gap-1 disabled:opacity-50"
        >
          Next
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

// Utility functions
function formatCurrency(value: number): string {
  return new Intl.NumberFormat('en-PH', {
    style: 'currency',
    currency: 'PHP',
    minimumFractionDigits: 2,
  }).format(value);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
