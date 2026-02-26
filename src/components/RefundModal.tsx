import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { X, RotateCcw, Loader2, DollarSign } from 'lucide-react';
import { paymentsApi } from '@/api';
import { useAuthStore } from '@/store/authStore';
import { POS_PERMISSIONS } from '@/constants/permissions';
import ManagerApprovalModal from './ManagerApprovalModal';
import type { Order, Payment } from '@/types';

interface RefundModalProps {
  order: Order;
  onClose: () => void;
  onSuccess: () => void;
}

const TITLE_BAR_HEIGHT = 40;

const REFUND_REASONS = [
  'Customer request',
  'Wrong item delivered',
  'Item quality issue',
  'Order error',
  'Price adjustment',
  'Other',
];

export default function RefundModal({ order, onClose, onSuccess }: RefundModalProps) {
  const [selectedPayment, setSelectedPayment] = useState<Payment | null>(null);
  const [refundAmount, setRefundAmount] = useState<string>('');
  const [selectedReason, setSelectedReason] = useState<string>('');
  const [customReason, setCustomReason] = useState('');
  const [showManagerApproval, setShowManagerApproval] = useState(false);
  const [approvedBy, setApprovedBy] = useState<{ id: string; firstName: string; lastName: string } | null>(null);

  const hasPermission = useAuthStore((s) => s.hasPermission);
  const userHasPermission = hasPermission(POS_PERMISSIONS.PROCESS_REFUND);

  // Get completed payments that can be refunded
  const refundablePayments = (order.payments || []).filter(
    (p) => p.status === 'COMPLETED'
  );

  // Calculate already refunded amount for selected payment
  const getRefundedAmount = (payment: Payment) => {
    return (payment.refunds || []).reduce((sum, r) => sum + Number(r.amount), 0);
  };

  const getAvailableRefundAmount = (payment: Payment) => {
    return Number(payment.amount) - getRefundedAmount(payment);
  };

  const refundMutation = useMutation({
    mutationFn: (manager?: { id: string; firstName: string; lastName: string }) => {
      if (!selectedPayment) throw new Error('No payment selected');
      const reason = selectedReason === 'Other' ? customReason : selectedReason;
      const managerInfo = manager || approvedBy;
      const fullReason = managerInfo
        ? `${reason} (Approved by: ${managerInfo.firstName} ${managerInfo.lastName})`
        : reason;
      return paymentsApi.refund(
        order.id,
        selectedPayment.id,
        Number(refundAmount),
        fullReason || undefined,
        managerInfo?.id
      );
    },
    onSuccess: () => {
      onSuccess();
      onClose();
    },
  });

  const handlePaymentSelect = (payment: Payment) => {
    setSelectedPayment(payment);
    // Default to full available amount
    setRefundAmount(getAvailableRefundAmount(payment).toFixed(2));
  };

  const handleSubmit = () => {
    if (!selectedPayment || !refundAmount) return;
    const amount = Number(refundAmount);
    if (amount <= 0 || amount > getAvailableRefundAmount(selectedPayment)) return;

    // If user doesn't have permission, require manager approval
    if (!userHasPermission && !approvedBy) {
      setShowManagerApproval(true);
      return;
    }

    refundMutation.mutate(approvedBy || undefined);
  };

  const handleManagerApproval = (manager: { id: string; firstName: string; lastName: string }) => {
    setApprovedBy(manager);
    setShowManagerApproval(false);
    // Submit immediately with manager info passed directly
    refundMutation.mutate(manager);
  };

  const isValid =
    selectedPayment &&
    refundAmount &&
    Number(refundAmount) > 0 &&
    Number(refundAmount) <= getAvailableRefundAmount(selectedPayment) &&
    selectedReason &&
    (selectedReason !== 'Other' || customReason.trim());

  return (
    <>
      <div
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
        style={{ paddingTop: TITLE_BAR_HEIGHT }}
      >
        <div className="bg-white rounded-2xl w-full max-w-lg mx-4 overflow-hidden max-h-[85vh] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b bg-orange-50 flex-shrink-0">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-orange-100 rounded-full flex items-center justify-center">
                <RotateCcw className="w-5 h-5 text-orange-600" />
              </div>
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Process Refund</h2>
                <p className="text-sm text-gray-500">Order #{order.orderNumber}</p>
              </div>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-orange-100 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Content */}
          <div className="p-4 space-y-4 overflow-y-auto flex-1">
            {/* No Refundable Payments */}
            {refundablePayments.length === 0 ? (
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                  <DollarSign className="w-8 h-8 text-gray-400" />
                </div>
                <p className="text-gray-500">No payments available for refund</p>
                <p className="text-sm text-gray-400 mt-1">
                  Only completed payments can be refunded
                </p>
              </div>
            ) : (
              <>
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

                {/* Payment Selection */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Select Payment to Refund
                  </label>
                  <div className="space-y-2">
                    {refundablePayments.map((payment) => {
                      const refunded = getRefundedAmount(payment);
                      const available = getAvailableRefundAmount(payment);
                      const isFullyRefunded = available <= 0;

                      return (
                        <button
                          key={payment.id}
                          onClick={() => !isFullyRefunded && handlePaymentSelect(payment)}
                          disabled={isFullyRefunded}
                          className={`w-full p-3 border rounded-lg text-left transition-colors ${
                            selectedPayment?.id === payment.id
                              ? 'border-orange-500 bg-orange-50'
                              : isFullyRefunded
                              ? 'border-gray-200 bg-gray-50 opacity-50 cursor-not-allowed'
                              : 'border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-medium text-gray-900">
                                {payment.paymentMethod.replace('_', ' ')}
                              </p>
                              <p className="text-sm text-gray-500">
                                {new Date(payment.processedAt).toLocaleString()}
                              </p>
                            </div>
                            <div className="text-right">
                              <p className="font-medium">₱{Number(payment.amount).toFixed(2)}</p>
                              {refunded > 0 && (
                                <p className="text-sm text-orange-600">
                                  -₱{refunded.toFixed(2)} refunded
                                </p>
                              )}
                              {isFullyRefunded ? (
                                <p className="text-sm text-gray-500">Fully refunded</p>
                              ) : (
                                <p className="text-sm text-green-600">
                                  ₱{available.toFixed(2)} available
                                </p>
                              )}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Refund Amount */}
                {selectedPayment && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Refund Amount <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">
                        ₱
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max={getAvailableRefundAmount(selectedPayment)}
                        value={refundAmount}
                        onChange={(e) => setRefundAmount(e.target.value)}
                        className="w-full pl-8 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                      />
                    </div>
                    <div className="flex justify-between mt-1">
                      <button
                        onClick={() =>
                          setRefundAmount(getAvailableRefundAmount(selectedPayment).toFixed(2))
                        }
                        className="text-sm text-orange-600 hover:text-orange-700"
                      >
                        Full refund
                      </button>
                      <span className="text-sm text-gray-500">
                        Max: ₱{getAvailableRefundAmount(selectedPayment).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

                {/* Reason Selection */}
                {selectedPayment && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Reason for refund <span className="text-red-500">*</span>
                    </label>
                    <div className="space-y-2">
                      {REFUND_REASONS.map((reason) => (
                        <label
                          key={reason}
                          className={`flex items-center p-3 border rounded-lg cursor-pointer transition-colors ${
                            selectedReason === reason
                              ? 'border-orange-500 bg-orange-50'
                              : 'border-gray-200 hover:bg-gray-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="refundReason"
                            value={reason}
                            checked={selectedReason === reason}
                            onChange={(e) => setSelectedReason(e.target.value)}
                            className="sr-only"
                          />
                          <div
                            className={`w-4 h-4 rounded-full border-2 mr-3 flex items-center justify-center ${
                              selectedReason === reason ? 'border-orange-500' : 'border-gray-300'
                            }`}
                          >
                            {selectedReason === reason && (
                              <div className="w-2 h-2 rounded-full bg-orange-500" />
                            )}
                          </div>
                          <span className="text-gray-700">{reason}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}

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
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                    />
                  </div>
                )}
              </>
            )}

            {/* Error */}
            {refundMutation.error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
                {refundMutation.error instanceof Error
                  ? refundMutation.error.message
                  : 'Failed to process refund'}
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-4 border-t bg-gray-50 flex gap-3 flex-shrink-0">
            <button onClick={onClose} className="btn-secondary flex-1">
              Cancel
            </button>
            {refundablePayments.length > 0 && (
              <button
                onClick={handleSubmit}
                disabled={!isValid || refundMutation.isPending}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-orange-600 text-white rounded-lg font-medium hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {refundMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Processing...
                  </>
                ) : !userHasPermission && !approvedBy ? (
                  'Request Approval'
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    Refund ₱{refundAmount || '0.00'}
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Manager Approval Modal */}
      {showManagerApproval && (
        <ManagerApprovalModal
          title="Process Refund"
          description={`Approve refund of ₱${refundAmount} for Order #${order.orderNumber}?`}
          requiredPermission={POS_PERMISSIONS.PROCESS_REFUND}
          onApprove={handleManagerApproval}
          onClose={() => setShowManagerApproval(false)}
        />
      )}
    </>
  );
}
