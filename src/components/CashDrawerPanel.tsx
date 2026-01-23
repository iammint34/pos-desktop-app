import { useState } from 'react';
import {
  X,
  DollarSign,
  Plus,
  Minus,
  ArrowDownCircle,
  Receipt,
  Loader2,
} from 'lucide-react';
import { useShiftStore } from '@/store';
import clsx from 'clsx';

interface CashDrawerPanelProps {
  onClose: () => void;
}

type CashAction = 'cash-in' | 'cash-out' | 'paid-out' | 'cash-drop';

const TITLE_BAR_HEIGHT = 40;

export default function CashDrawerPanel({ onClose }: CashDrawerPanelProps) {
  const [action, setAction] = useState<CashAction | null>(null);
  const [amount, setAmount] = useState<string>('');
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const { currentShift, cashIn, cashOut, paidOut, cashDrop, isLoading } = useShiftStore();

  const expectedCash = currentShift?.summary?.expectedCash ?? 0;

  const handleSubmit = async () => {
    const amountNum = Number(amount);
    if (isNaN(amountNum) || amountNum <= 0) {
      setError('Please enter a valid amount');
      return;
    }

    if (action === 'paid-out' && !reason.trim()) {
      setError('Reason is required for paid out');
      return;
    }

    try {
      setError(null);
      setSuccess(null);

      switch (action) {
        case 'cash-in':
          await cashIn({ amount: amountNum, reason: reason || undefined });
          setSuccess(`$${amountNum.toFixed(2)} added to drawer`);
          break;
        case 'cash-out':
          await cashOut({ amount: amountNum, reason: reason || undefined });
          setSuccess(`$${amountNum.toFixed(2)} removed from drawer`);
          break;
        case 'paid-out':
          await paidOut({ amount: amountNum, reason });
          setSuccess(`$${amountNum.toFixed(2)} paid out`);
          break;
        case 'cash-drop':
          await cashDrop({ amount: amountNum, notes: reason || undefined });
          setSuccess(`$${amountNum.toFixed(2)} dropped to safe`);
          break;
      }

      // Reset form
      setAmount('');
      setReason('');
      setAction(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operation failed');
    }
  };

  const actions = [
    {
      id: 'cash-in' as CashAction,
      label: 'Cash In',
      description: 'Add cash to drawer',
      icon: Plus,
      color: 'green',
    },
    {
      id: 'cash-out' as CashAction,
      label: 'Cash Out',
      description: 'Remove cash from drawer',
      icon: Minus,
      color: 'red',
    },
    {
      id: 'paid-out' as CashAction,
      label: 'Paid Out',
      description: 'Pay for expense (requires reason)',
      icon: Receipt,
      color: 'orange',
    },
    {
      id: 'cash-drop' as CashAction,
      label: 'Cash Drop',
      description: 'Drop cash to safe',
      icon: ArrowDownCircle,
      color: 'blue',
    },
  ];

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Cash Drawer</h2>
            <p className="text-gray-500 text-sm">Current balance: ${expectedCash.toFixed(2)}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Success Message */}
          {success && (
            <div className="p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">
              {success}
            </div>
          )}

          {/* Action Selection */}
          {!action && (
            <div className="grid grid-cols-2 gap-3">
              {actions.map((a) => {
                const Icon = a.icon;
                return (
                  <button
                    key={a.id}
                    onClick={() => {
                      setAction(a.id);
                      setSuccess(null);
                    }}
                    className={clsx(
                      'p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all hover:shadow-md',
                      a.color === 'green' && 'border-green-200 hover:border-green-400 hover:bg-green-50',
                      a.color === 'red' && 'border-red-200 hover:border-red-400 hover:bg-red-50',
                      a.color === 'orange' && 'border-orange-200 hover:border-orange-400 hover:bg-orange-50',
                      a.color === 'blue' && 'border-blue-200 hover:border-blue-400 hover:bg-blue-50'
                    )}
                  >
                    <div className={clsx(
                      'w-12 h-12 rounded-full flex items-center justify-center',
                      a.color === 'green' && 'bg-green-100',
                      a.color === 'red' && 'bg-red-100',
                      a.color === 'orange' && 'bg-orange-100',
                      a.color === 'blue' && 'bg-blue-100'
                    )}>
                      <Icon className={clsx(
                        'w-6 h-6',
                        a.color === 'green' && 'text-green-600',
                        a.color === 'red' && 'text-red-600',
                        a.color === 'orange' && 'text-orange-600',
                        a.color === 'blue' && 'text-blue-600'
                      )} />
                    </div>
                    <span className="font-medium text-gray-900">{a.label}</span>
                    <span className="text-xs text-gray-500 text-center">{a.description}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Action Form */}
          {action && (
            <div className="space-y-4">
              <button
                onClick={() => {
                  setAction(null);
                  setAmount('');
                  setReason('');
                  setError(null);
                }}
                className="text-sm text-primary-600 hover:underline flex items-center gap-1"
              >
                &larr; Back to actions
              </button>

              <div className={clsx(
                'p-3 rounded-lg text-center',
                action === 'cash-in' && 'bg-green-50 text-green-700',
                action === 'cash-out' && 'bg-red-50 text-red-700',
                action === 'paid-out' && 'bg-orange-50 text-orange-700',
                action === 'cash-drop' && 'bg-blue-50 text-blue-700'
              )}>
                <span className="font-medium">
                  {actions.find(a => a.id === action)?.label}
                </span>
              </div>

              {/* Amount Input */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Amount
                </label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="input-pos pl-10 text-xl font-bold text-center"
                    placeholder="0.00"
                    min="0"
                    step="0.01"
                    autoFocus
                  />
                </div>
              </div>

              {/* Reason Input */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  {action === 'paid-out' ? 'Reason (Required)' : 'Reason (Optional)'}
                </label>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="input-pos"
                  placeholder={action === 'paid-out' ? 'Enter reason for paid out...' : 'Enter reason...'}
                />
              </div>

              {/* Error Message */}
              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                  {error}
                </div>
              )}

              {/* Submit Button */}
              <button
                onClick={handleSubmit}
                disabled={isLoading || !amount}
                className={clsx(
                  'w-full py-3 rounded-xl font-medium flex items-center justify-center gap-2 transition-colors',
                  action === 'cash-in' && 'bg-green-600 text-white hover:bg-green-700 disabled:bg-green-300',
                  action === 'cash-out' && 'bg-red-600 text-white hover:bg-red-700 disabled:bg-red-300',
                  action === 'paid-out' && 'bg-orange-600 text-white hover:bg-orange-700 disabled:bg-orange-300',
                  action === 'cash-drop' && 'bg-blue-600 text-white hover:bg-blue-700 disabled:bg-blue-300'
                )}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="w-5 h-5 animate-spin" />
                    Processing...
                  </>
                ) : (
                  'Confirm'
                )}
              </button>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50">
          <button onClick={onClose} className="btn-secondary w-full">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
