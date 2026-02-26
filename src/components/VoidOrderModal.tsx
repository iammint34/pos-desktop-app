import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X, AlertTriangle, Loader2 } from 'lucide-react';
import { ordersApi } from '@/api';
import { useAuthStore } from '@/store/authStore';
import { POS_PERMISSIONS } from '@/constants/permissions';
import ManagerApprovalModal from './ManagerApprovalModal';
import type { Order } from '@/types';

interface VoidOrderModalProps {
  order: Order;
  onClose: () => void;
  onSuccess: () => void;
}

const TITLE_BAR_HEIGHT = 40;

const VOID_REASONS = [
  'Customer cancelled order',
  'Duplicate order',
  'Payment issue',
  'System error',
  'Training/test order',
  'Other',
];

export default function VoidOrderModal({ order, onClose, onSuccess }: VoidOrderModalProps) {
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [showManagerApproval, setShowManagerApproval] = useState(false);
  const [approvedBy, setApprovedBy] = useState<{ id: string; firstName: string; lastName: string } | null>(null);

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const userHasPermission = hasPermission(POS_PERMISSIONS.VOID_ORDER);

  const voidMutation = useMutation({
    mutationFn: (manager?: { id: string; firstName: string; lastName: string }) => {
      const reason = selectedReason === 'Other' ? customReason : selectedReason;
      const managerInfo = manager || approvedBy;
      const fullReason = managerInfo
        ? `${reason} (Approved by: ${managerInfo.firstName} ${managerInfo.lastName})`
        : reason;
      return ordersApi.void(order.id, fullReason, managerInfo?.id);
    },
    onSuccess: () => {
      onSuccess();
      onClose();
    },
  });

  const handleSubmit = () => {
    if (!selectedReason) return;
    if (selectedReason === 'Other' && !customReason.trim()) return;
    if (confirmText !== 'VOID') return;

    // If user doesn't have permission, require manager approval
    if (!userHasPermission && !approvedBy) {
      setShowManagerApproval(true);
      return;
    }

    voidMutation.mutate(approvedBy || undefined);
  };

  const handleManagerApproval = (manager: { id: string; firstName: string; lastName: string }) => {
    setApprovedBy(manager);
    setShowManagerApproval(false);
    // Submit immediately with manager info passed directly
    voidMutation.mutate(manager);
  };

  const isValid =
    selectedReason &&
    (selectedReason !== 'Other' || customReason.trim()) &&
    confirmText === 'VOID';

  const activeItems = order.orderItems?.filter((item) => !item.isVoided) || [];

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
        style={{ paddingTop: TITLE_BAR_HEIGHT }}
      >
        <div className="bg-white rounded-2xl w-full max-w-lg mx-4 overflow-hidden max-h-[85vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b bg-red-50 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-red-100 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Void Entire Order</h2>
                <p className="text-sm text-gray-500">This will void all items in the order</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-red-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-4 space-y-4 overflow-y-auto flex-1">
            {/* Order Info */}
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="flex justify-between items-start mb-3">
                <div>
                  <p className="font-semibold text-gray-900">Order #{order.orderNumber}</p>
                  <p className="text-sm text-gray-500">
                    {new Date(order.createdAt).toLocaleString()}
                  </p>
                </div>
                <p className="text-lg font-bold text-red-600">
                  ₱{Number(order.grandTotal).toFixed(2)}
                </p>
              </div>
              <div className="border-t pt-2 mt-2">
                <p className="text-sm text-gray-500 mb-1">Items to be voided:</p>
                <ul className="space-y-1">
                  {activeItems.map((item) => (
                    <li key={item.id} className="text-sm flex justify-between">
                      <span>
                        {item.quantity}x {item.itemName}
                      </span>
                      <span className="text-gray-500">₱{Number(item.totalPrice).toFixed(2)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Warning */}
            <div className="bg-yellow-50 border border-yellow-200 p-3 rounded-lg">
              <p className="text-yellow-800 text-sm font-medium">Warning</p>
              <p className="text-yellow-700 text-sm mt-1">
                Voiding this order will mark all items as voided and the order status will change to
                VOIDED. This action cannot be undone.
              </p>
            </div>

            {/* Manager Approval Notice */}
            {!userHasPermission && !approvedBy && (
              <div className="bg-primary-50 border border-primary-200 p-3 rounded-lg">
                <p className="text-primary-800 text-sm font-medium">Manager Approval Required</p>
                <p className="text-primary-700 text-sm mt-1">
                  This action requires manager authorization.
                </p>
              </div>
            )}

            {/* Approved By Notice */}
            {approvedBy && (
              <div className="bg-green-50 border border-green-200 p-3 rounded-lg">
                <p className="text-green-800 text-sm font-medium">Approved</p>
                <p className="text-green-700 text-sm mt-1">
                  Authorized by: {approvedBy.firstName} {approvedBy.lastName}
                </p>
              </div>
            )}

            {/* Reason Selection */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Reason for voiding <span className="text-red-500">*</span>
              </label>
              <div className="space-y-2">
                {VOID_REASONS.map((reason) => (
                  <label
                    key={reason}
                    className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                      selectedReason === reason
                        ? 'border-red-500 bg-red-50'
                        : 'border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="voidReason"
                      value={reason}
                      checked={selectedReason === reason}
                      onChange={(e) => setSelectedReason(e.target.value)}
                      className="sr-only"
                    />
                    <div
                      className={`w-4 h-4 rounded-full border-2 mr-3 flex items-center justify-center ${
                        selectedReason === reason ? 'border-red-500' : 'border-gray-300'
                      }`}
                    >
                      {selectedReason === reason && (
                        <div className="w-2 h-2 rounded-full bg-red-500" />
                      )}
                    </div>
                    <span className="text-gray-700">{reason}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Custom Reason Input */}
            {selectedReason === 'Other' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Please specify <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={customReason}
                  onChange={(e) => setCustomReason(e.target.value)}
                  placeholder="Enter reason..."
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                />
              </div>
            )}

            {/* Confirmation Input */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Type <span className="font-mono bg-gray-100 px-1">VOID</span> to confirm{' '}
                <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value.toUpperCase())}
                placeholder="Type VOID"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500 font-mono"
              />
            </div>

            {/* Error */}
            {voidMutation.error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {voidMutation.error instanceof Error
                  ? voidMutation.error.message
                  : 'Failed to void order'}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t bg-gray-50 flex gap-3 flex-shrink-0">
            <button onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!isValid || voidMutation.isPending}
              className="btn-danger flex-1 flex items-center justify-center gap-2"
            >
              {voidMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Voiding...
                </>
              ) : !userHasPermission && !approvedBy ? (
                'Request Approval'
              ) : (
                'Void Order'
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Manager Approval Modal */}
      {showManagerApproval && (
        <ManagerApprovalModal
          title="Void Order"
          description={`Approve voiding Order #${order.orderNumber} (₱${Number(order.grandTotal).toFixed(2)})?`}
          requiredPermission={POS_PERMISSIONS.VOID_ORDER}
          onApprove={handleManagerApproval}
          onClose={() => setShowManagerApproval(false)}
        />
      )}
    </>
  );
}
