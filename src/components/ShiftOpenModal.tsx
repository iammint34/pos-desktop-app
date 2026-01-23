import { useState } from 'react';
import { X, PlayCircle, Loader2, DollarSign } from 'lucide-react';
import { useShiftStore, useAuthStore } from '@/store';

interface ShiftOpenModalProps {
  onClose: () => void;
  onComplete: () => void;
}

const QUICK_AMOUNTS = [50, 100, 150, 200, 250, 300];

const TITLE_BAR_HEIGHT = 40;

export default function ShiftOpenModal({ onClose, onComplete }: ShiftOpenModalProps) {
  const [openingCash, setOpeningCash] = useState<string>('');
  const [notes, setNotes] = useState<string>('');
  const [error, setError] = useState<string | null>(null);

  const { openShift, isLoading } = useShiftStore();
  const { user } = useAuthStore();

  const handleOpen = async () => {
    const cash = Number(openingCash);
    if (isNaN(cash) || cash < 0) {
      setError('Please enter a valid opening cash amount');
      return;
    }

    try {
      setError(null);
      await openShift({ openingCash: cash, notes: notes || undefined });
      onComplete();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to open shift');
    }
  };

  const handleQuickAmount = (amount: number) => {
    setOpeningCash(String(amount));
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl w-full max-w-lg max-h-[85vh] overflow-hidden flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b bg-primary-50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-600 flex items-center justify-center">
              <PlayCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-xl font-semibold text-gray-900">Open Shift</h2>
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
          {/* Opening Cash */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Opening Cash (Float)
            </label>
            <div className="relative">
              <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
              <input
                type="number"
                value={openingCash}
                onChange={(e) => setOpeningCash(e.target.value)}
                className="input-pos pl-10 text-2xl font-bold text-center"
                placeholder="0.00"
                min="0"
                step="0.01"
                autoFocus
              />
            </div>

            {/* Quick Amount Buttons */}
            <div className="grid grid-cols-3 gap-2 mt-3">
              {QUICK_AMOUNTS.map((amount) => (
                <button
                  key={amount}
                  onClick={() => handleQuickAmount(amount)}
                  className="py-3 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                >
                  ₱{amount}
                </button>
              ))}
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Notes (Optional)
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="input-pos resize-none"
              placeholder="Any notes for this shift..."
              rows={3}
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
              onClick={handleOpen}
              disabled={isLoading || !openingCash}
              className="btn-primary flex-1 flex items-center justify-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Opening...
                </>
              ) : (
                <>
                  <PlayCircle className="w-5 h-5" />
                  Start Shift
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
