import { useEffect } from 'react';
import { Clock, User, DollarSign, PlayCircle, StopCircle } from 'lucide-react';
import { useShiftStore, useAuthStore } from '@/store';
import { POS_PERMISSIONS } from '@/constants/permissions';

interface ShiftStatusBarProps {
  onOpenShift: () => void;
  onCloseShift: () => void;
}

export default function ShiftStatusBar({ onOpenShift, onCloseShift }: ShiftStatusBarProps) {
  const { currentShift, refreshSummary } = useShiftStore();

  // Auto-refresh summary every 30 seconds when shift is active
  useEffect(() => {
    if (!currentShift) return;

    // Initial refresh
    refreshSummary();

    // Periodic refresh
    const interval = setInterval(() => {
      refreshSummary();
    }, 30000);

    return () => clearInterval(interval);
  }, [currentShift?.id, refreshSummary]);
  const { user, hasPermission } = useAuthStore();

  const formatTime = (dateString: string) => {
    return new Date(dateString).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatDuration = (startDate: string) => {
    const start = new Date(startDate);
    const now = new Date();
    const diff = now.getTime() - start.getTime();

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));

    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  if (!currentShift) {
    return (
      <div className="bg-yellow-50 border-b border-yellow-200">
        <div className="px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2 text-yellow-700">
            <Clock className="w-4 h-4" />
            <span className="text-sm font-medium">No active shift</span>
          </div>
          <button
            onClick={onOpenShift}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary-600 text-white rounded-lg text-sm font-medium hover:bg-primary-700 transition-colors"
          >
            <PlayCircle className="w-4 h-4" />
            Start Shift
          </button>
        </div>
      </div>
    );
  }

  const expectedCash = currentShift.summary?.expectedCash ?? 0;
  const orderCount = currentShift.summary?.orderCount ?? currentShift._count?.orders ?? 0;

  return (
    <div className="bg-gradient-to-r from-primary-50 to-primary-100 border-b border-primary-200">
      <div className="px-4 py-2 flex items-center justify-between">
        <div className="flex items-center gap-6">
          {/* Operator */}
          <div className="flex items-center gap-2 text-primary-700">
            <User className="w-4 h-4" />
            <span className="text-sm font-medium">
              {currentShift.operator?.firstName || user?.firstName} {currentShift.operator?.lastName || user?.lastName}
            </span>
          </div>

          {/* Shift Duration */}
          <div className="flex items-center gap-2 text-primary-600">
            <Clock className="w-4 h-4" />
            <span className="text-sm">
              Started {formatTime(currentShift.openedAt)} ({formatDuration(currentShift.openedAt)})
            </span>
          </div>

          {/* Cash in Drawer */}
          <div className="flex items-center gap-2">
            <DollarSign className="w-4 h-4 text-green-600" />
            <span className="text-sm font-medium text-green-700">
              ₱{expectedCash.toFixed(2)} in drawer
            </span>
          </div>

          {/* Order Count */}
          <div className="text-sm text-primary-600">
            {orderCount} orders
          </div>
        </div>

        {hasPermission(POS_PERMISSIONS.CLOSE_SHIFT) && (
          <button
            onClick={onCloseShift}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-red-100 text-red-700 rounded-lg text-sm font-medium hover:bg-red-200 transition-colors"
          >
            <StopCircle className="w-4 h-4" />
            End Shift
          </button>
        )}
      </div>
    </div>
  );
}
