import { useState, useEffect } from 'react';
import {
  X,
  StopCircle,
  Loader2,
  DollarSign,
  CheckCircle,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
} from 'lucide-react';
import { useShiftStore, useAuthStore } from '@/store';
import clsx from 'clsx';

interface ShiftCloseModalProps {
  onClose: () => void;
  onComplete: () => void;
}

const TITLE_BAR_HEIGHT = 40;

export default function ShiftCloseModal({ onClose, onComplete }: ShiftCloseModalProps) {
  const [closingCash, setClosingCash] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [closedResult, setClosedResult] = useState<{
    variance: number;
    expectedCash: number;
    closingCash: number;
  } | null>(null);

  const { currentShift, closeShift, isLoading, refreshSummary } = useShiftStore();
  const { user } = useAuthStore();

  // Refresh summary when modal opens
  useEffect(() => {
    refreshSummary();
  }, [refreshSummary]);

  const expectedCash = currentShift?.summary?.expectedCash ?? 0;
  const enteredCash = Number(closingCash) || 0;
  const variance = enteredCash - expectedCash;

  const handleClose = async () => {
    const cash = Number(closingCash);
    if (isNaN(cash) || cash < 0) {
      setError('Please enter a valid closing cash amount');
      return;
    }

    try {
      setError(null);
      const result = await closeShift({ closingCash: cash, notes: notes || undefined });
      setClosedResult({
        variance: Number(result.variance ?? variance),
        expectedCash: Number(result.expectedCash ?? expectedCash),
        closingCash: cash,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to close shift');
    }
  };

  const handleSetExpected = () => {
    setClosingCash(String(expectedCash.toFixed(2)));
  };

  // Show success screen after closing
  if (closedResult) {
    const hasVariance = Math.abs(closedResult.variance) > 0.01;
    const isOver = closedResult.variance > 0;

    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
        <div className="bg-white rounded-2xl p-8 w-full max-w-md text-center mx-4">
          <div className={clsx(
            'w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4',
            hasVariance ? 'bg-yellow-100' : 'bg-success-500'
          )}>
            {hasVariance ? (
              <AlertTriangle className="w-10 h-10 text-yellow-600" />
            ) : (
              <CheckCircle className="w-10 h-10 text-white" />
            )}
          </div>

          <h2 className="text-2xl font-bold text-gray-900 mb-2">
            Shift Closed
          </h2>
          <p className="text-gray-500 mb-6">
            {user?.firstName} {user?.lastName}
          </p>

          {/* Summary */}
          <div className="bg-gray-50 rounded-xl p-4 mb-4 text-left space-y-2">
            <div className="flex justify-between">
              <span className="text-gray-500">Expected Cash</span>
              <span className="font-medium">₱{closedResult.expectedCash.toFixed(2)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">Counted Cash</span>
              <span className="font-medium">₱{closedResult.closingCash.toFixed(2)}</span>
            </div>
            <div className="flex justify-between border-t pt-2">
              <span className="text-gray-700 font-medium">Variance</span>
              <span className={clsx(
                'font-bold flex items-center gap-1',
                !hasVariance && 'text-green-600',
                hasVariance && isOver && 'text-blue-600',
                hasVariance && !isOver && 'text-red-600'
              )}>
                {hasVariance && (isOver ? (
                  <TrendingUp className="w-4 h-4" />
                ) : (
                  <TrendingDown className="w-4 h-4" />
                ))}
                {closedResult.variance >= 0 ? '+' : ''}₱{closedResult.variance.toFixed(2)}
              </span>
            </div>
          </div>

          {hasVariance && (
            <div className={clsx(
              'p-3 rounded-lg mb-4 text-sm',
              isOver ? 'bg-blue-50 text-blue-700' : 'bg-red-50 text-red-700'
            )}>
              {isOver ? (
                <>Cash drawer is <strong>over</strong> by ₱{Math.abs(closedResult.variance).toFixed(2)}</>
              ) : (
                <>Cash drawer is <strong>short</strong> by ₱{Math.abs(closedResult.variance).toFixed(2)}</>
              )}
            </div>
          )}

          <button
            onClick={onComplete}
            className="btn-primary w-full"
          >
            Done
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b bg-red-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-red-600 flex items-center justify-center">
              <StopCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Close Shift</h2>
              <p className="text-gray-500 text-sm">
                {user?.firstName} {user?.lastName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/50 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Shift Summary */}
          {currentShift?.summary && (
            <div className="bg-gray-50 rounded-xl p-4">
              <h3 className="font-medium text-gray-900 mb-3">Shift Summary</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">Opening Cash</span>
                  <span className="font-medium">₱{currentShift.summary.openingCash.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Cash Sales</span>
                  <span className="font-medium text-green-600">+₱{currentShift.summary.totalCashSales.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">Change Given</span>
                  <span className="font-medium text-red-600">-₱{currentShift.summary.totalChangeGiven.toFixed(2)}</span>
                </div>
                {currentShift.summary.totalCashRefunds > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Refunds</span>
                    <span className="font-medium text-red-600">-₱{currentShift.summary.totalCashRefunds.toFixed(2)}</span>
                  </div>
                )}
                {currentShift.summary.totalPaidOuts > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Paid Outs</span>
                    <span className="font-medium text-red-600">-₱{currentShift.summary.totalPaidOuts.toFixed(2)}</span>
                  </div>
                )}
                {currentShift.summary.totalDrops > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Cash Drops</span>
                    <span className="font-medium text-red-600">-₱{currentShift.summary.totalDrops.toFixed(2)}</span>
                  </div>
                )}
                {currentShift.summary.totalCashIn > 0 && (
                  <div className="flex justify-between">
                    <span className="text-gray-500">Cash In</span>
                    <span className="font-medium text-green-600">+₱{currentShift.summary.totalCashIn.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between border-t pt-2">
                  <span className="text-gray-700 font-medium">Expected in Drawer</span>
                  <span className="font-bold text-primary-600">₱{expectedCash.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-gray-500">
                  <span>Orders</span>
                  <span>{currentShift.summary.orderCount}</span>
                </div>
              </div>
            </div>
          )}

          {/* Closing Cash Input */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Count Cash in Drawer
            </label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="number"
                value={closingCash}
                onChange={(e) => setClosingCash(e.target.value)}
                className="input-pos pl-10 text-2xl font-bold text-center"
                placeholder="0.00"
                min="0"
                step="0.01"
                autoFocus
              />
            </div>

            <button
              onClick={handleSetExpected}
              className="mt-2 w-full py-2 bg-primary-100 text-primary-700 rounded-lg font-medium hover:bg-primary-200 transition-colors"
            >
              Set to Expected (₱{expectedCash.toFixed(2)})
            </button>
          </div>

          {/* Variance Preview */}
          {closingCash && (
            <div className={clsx(
              'p-4 rounded-xl',
              Math.abs(variance) < 0.01 && 'bg-green-50',
              variance > 0.01 && 'bg-blue-50',
              variance < -0.01 && 'bg-red-50'
            )}>
              <div className="flex justify-between items-center">
                <span className={clsx(
                  'font-medium',
                  Math.abs(variance) < 0.01 && 'text-green-700',
                  variance > 0.01 && 'text-blue-700',
                  variance < -0.01 && 'text-red-700'
                )}>
                  {Math.abs(variance) < 0.01 && 'Balanced'}
                  {variance > 0.01 && 'Over'}
                  {variance < -0.01 && 'Short'}
                </span>
                <span className={clsx(
                  'text-xl font-bold',
                  Math.abs(variance) < 0.01 && 'text-green-600',
                  variance > 0.01 && 'text-blue-600',
                  variance < -0.01 && 'text-red-600'
                )}>
                  {variance >= 0 ? '+' : ''}₱{variance.toFixed(2)}
                </span>
              </div>
            </div>
          )}

          {/* Notes */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-pos resize-none"
              placeholder="Any notes for this shift closing..."
              rows={2}
            />
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50">
          <div className="flex gap-3">
            <button
              onClick={onClose}
              className="btn-secondary flex-1"
            >
              Cancel
            </button>
            <button
              onClick={handleClose}
              disabled={isLoading || !closingCash}
              className="btn-danger flex-1 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Closing...
                </>
              ) : (
                <>
                  <StopCircle className="w-5 h-5" />
                  End Shift
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
