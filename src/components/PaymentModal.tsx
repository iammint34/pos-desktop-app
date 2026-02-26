import { useState, useEffect, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import {
  X,
  CreditCard,
  Banknote,
  Smartphone,
  CheckCircle,
  Loader2,
  Printer,
  Gift,
  Clock,
} from 'lucide-react';
import { paymentsApi, rewardsApi } from '@/api';
import type { Order, PaymentMethod, CashPaymentResult, RewardsTransactionResult } from '@/types';
import { usePrintReceipt } from '@/hooks/usePrintReceipt';
import { usePrintStore } from '@/store/printStore';
import { useAuthStore } from '@/store/authStore';
import clsx from 'clsx';

interface PaymentModalProps {
  order: Order;
  onClose: () => void;
  onComplete: () => void;
}

const PAYMENT_METHODS: { method: PaymentMethod; label: string; icon: React.ElementType }[] = [
  { method: 'CASH', label: 'Cash', icon: Banknote },
  { method: 'CREDIT_CARD', label: 'Credit Card', icon: CreditCard },
  { method: 'DEBIT_CARD', label: 'Debit Card', icon: CreditCard },
  { method: 'MOBILE_PAYMENT', label: 'Mobile', icon: Smartphone },
];

const QUICK_AMOUNTS = [1, 5, 10, 20, 50, 100];

// Account for Windows title bar overlay (40px from Electron config)
const TITLE_BAR_HEIGHT = 40;

export default function PaymentModal({ order, onClose, onComplete }: PaymentModalProps) {
  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>('CASH');
  const [cashTendered, setCashTendered] = useState<string>('');
  const [tipAmount, setTipAmount] = useState<string>('0');
  const [paymentComplete, setPaymentComplete] = useState(false);
  const [changeAmount, setChangeAmount] = useState<number>(0);
  const [printStatus, setPrintStatus] = useState<'idle' | 'printing' | 'success' | 'error'>('idle');
  const [printError, setPrintError] = useState<string | null>(null);

  const { printReceipt, printKitchenOrder, isPrinting, isConfigured } = usePrintReceipt();
  const { autoPrintAfterPayment, autoPrintKitchenAfterPayment } = usePrintStore();
  const { user } = useAuthStore();

  // Rewards state
  const [rewardsResult, setRewardsResult] = useState<RewardsTransactionResult | null>(null);
  const [rewardsLoading, setRewardsLoading] = useState(false);
  const [rewardsResolved, setRewardsResolved] = useState(false);
  const [qrTimeRemaining, setQrTimeRemaining] = useState<number | null>(null);
  const qrTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const orderTotal = Number(order.grandTotal);
  const tip = Number(tipAmount) || 0;
  const totalDue = orderTotal + tip;

  // Cash payment mutation
  const cashPaymentMutation = useMutation({
    mutationFn: () =>
      paymentsApi.processCash(order.id, {
        amountTendered: Number(cashTendered),
        tipAmount: tip,
      }),
    onSuccess: (result: CashPaymentResult) => {
      setChangeAmount(result.changeAmount);
      setPaymentComplete(true);
    },
  });

  // Card payment mutation
  const cardPaymentMutation = useMutation({
    mutationFn: () =>
      paymentsApi.process(order.id, {
        paymentMethod: selectedMethod,
        amount: orderTotal,
        tipAmount: tip,
      }),
    onSuccess: () => {
      setPaymentComplete(true);
    },
  });

  const handlePayment = () => {
    if (selectedMethod === 'CASH') {
      const tendered = Number(cashTendered);
      if (tendered < totalDue) {
        alert('Amount tendered is less than total due');
        return;
      }
      cashPaymentMutation.mutate();
    } else {
      cardPaymentMutation.mutate();
    }
  };

  const handleQuickAmount = (amount: number) => {
    const current = Number(cashTendered) || 0;
    setCashTendered(String(current + amount));
  };

  const handleExactAmount = () => {
    setCashTendered(String(totalDue));
  };

  const isLoading = cashPaymentMutation.isPending || cardPaymentMutation.isPending;
  const error = cashPaymentMutation.error || cardPaymentMutation.error;

  // Auto-print after payment success (waits for rewards QR to be resolved first)
  useEffect(() => {
    if (paymentComplete && rewardsResolved && isConfigured && printStatus === 'idle') {
      if (autoPrintAfterPayment || autoPrintKitchenAfterPayment) {
        handlePrint();
      }
    }
  }, [paymentComplete, rewardsResolved, autoPrintAfterPayment, autoPrintKitchenAfterPayment, isConfigured]);

  // Fetch rewards QR after payment success
  useEffect(() => {
    if (!paymentComplete) return;

    let cancelled = false;
    const fetchRewards = async () => {
      try {
        const status = await rewardsApi.getStatus();
        if (!status.enabled || cancelled) return;

        setRewardsLoading(true);
        const activeItems = order.orderItems.filter(oi => !oi.isVoided);
        const cashierName = user ? `${user.firstName} ${user.lastName}` : undefined;

        const result = await rewardsApi.createTransaction({
          orderId: order.id,
          orderNumber: order.orderNumber,
          amount: Number(order.grandTotal),
          cashierName,
          items: activeItems.map(oi => ({
            name: oi.itemName,
            quantity: oi.quantity,
            amount: Number(oi.unitPrice),
          })),
        });

        if (!cancelled) {
          setRewardsResult(result);
        }
      } catch {
        // Non-blocking — rewards failure should not affect payment flow
      } finally {
        if (!cancelled) {
          setRewardsLoading(false);
          setRewardsResolved(true);
        }
      }
    };

    fetchRewards();
    return () => { cancelled = true; };
  }, [paymentComplete]);

  // QR countdown timer
  useEffect(() => {
    if (!rewardsResult?.qrExpiresAt) return;

    const updateTimer = () => {
      const remaining = Math.max(
        0,
        Math.floor((new Date(rewardsResult.qrExpiresAt!).getTime() - Date.now()) / 1000),
      );
      setQrTimeRemaining(remaining);
      if (remaining <= 0 && qrTimerRef.current) {
        clearInterval(qrTimerRef.current);
      }
    };

    updateTimer();
    qrTimerRef.current = setInterval(updateTimer, 1000);
    return () => {
      if (qrTimerRef.current) clearInterval(qrTimerRef.current);
    };
  }, [rewardsResult?.qrExpiresAt]);

  const handlePrint = async () => {
    if (!isConfigured) {
      setPrintError('No printer configured');
      setPrintStatus('error');
      return;
    }

    setPrintStatus('printing');
    setPrintError(null);

    let hasError = false;

    // Print receipt if enabled
    if (autoPrintAfterPayment) {
      const result = await printReceipt(order, rewardsResult?.qrImage);
      if (!result.success) {
        hasError = true;
        setPrintError(result.error || 'Receipt print failed');
      }
    }

    // Print kitchen order if enabled
    if (autoPrintKitchenAfterPayment) {
      const kitchenResult = await printKitchenOrder(order);
      if (!kitchenResult.success && !hasError) {
        hasError = true;
        setPrintError(kitchenResult.error || 'Kitchen order print failed');
      }
    }

    if (hasError) {
      setPrintStatus('error');
    } else {
      setPrintStatus('success');
    }
  };

  if (paymentComplete) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
        <div className="bg-white rounded-2xl p-8 w-full max-w-md text-center">
          <div className="w-20 h-20 bg-success-500 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-10 h-10 text-white" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">Payment Complete!</h2>
          <p className="text-gray-500 mb-4">Order #{order.orderNumber}</p>

          {selectedMethod === 'CASH' && changeAmount > 0 && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6">
              <p className="text-yellow-800 text-sm">Change Due</p>
              <p className="text-3xl font-bold text-yellow-600">
                ₱{changeAmount.toFixed(2)}
              </p>
            </div>
          )}

          {/* Rewards QR Code */}
          {rewardsLoading && (
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 mb-4 flex items-center justify-center gap-2 text-purple-700">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Generating rewards QR...</span>
            </div>
          )}
          {rewardsResult?.success && rewardsResult.qrImage && (
            <div className="bg-purple-50 border border-purple-200 rounded-xl p-4 mb-4">
              <div className="flex items-center justify-center gap-2 text-purple-700 mb-3">
                <Gift className="w-4 h-4" />
                <span className="font-medium text-sm">Chix Inasal Rewards</span>
              </div>
              <div className="flex justify-center mb-3">
                <img
                  src={rewardsResult.qrImage}
                  alt="Rewards QR Code"
                  className="w-40 h-40 rounded-lg"
                />
              </div>
              <p className="text-center text-purple-600 text-xs">
                Scan to collect your rewards points
              </p>
              {qrTimeRemaining !== null && (
                <div className="flex items-center justify-center gap-1 mt-2 text-xs text-purple-500">
                  <Clock className="w-3 h-3" />
                  {qrTimeRemaining > 0 ? (
                    <span>
                      Expires in {Math.floor(qrTimeRemaining / 60)}:{String(qrTimeRemaining % 60).padStart(2, '0')}
                    </span>
                  ) : (
                    <span className="text-gray-400">(expired)</span>
                  )}
                </div>
              )}
            </div>
          )}
          {rewardsResult && !rewardsResult.success && rewardsResult.error && (
            <p className="text-gray-400 text-xs text-center mb-4">
              Rewards: {rewardsResult.error}
            </p>
          )}

          {/* Print Status */}
          {printStatus === 'printing' && (
            <div className="bg-primary-50 border border-primary-200 rounded-xl p-3 mb-4 flex items-center justify-center gap-2 text-primary-700">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Printing receipt...</span>
            </div>
          )}
          {printStatus === 'success' && (
            <div className="bg-green-50 border border-green-200 rounded-xl p-3 mb-4 flex items-center justify-center gap-2 text-green-700">
              <CheckCircle className="w-4 h-4" />
              <span>Receipt printed</span>
            </div>
          )}
          {printStatus === 'error' && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-red-700 text-sm">
              {printError || 'Print failed'}
            </div>
          )}

          <div className="flex gap-3">
            {isConfigured && (
              <button
                onClick={handlePrint}
                disabled={isPrinting}
                className="btn-secondary flex-1 flex items-center justify-center gap-2"
              >
                {isPrinting ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                Print Receipt
              </button>
            )}
            <button
              onClick={onComplete}
              className="btn-primary flex-1"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[85vh] overflow-hidden flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <div>
            <h2 className="text-xl font-semibold text-gray-900">Payment</h2>
            <p className="text-gray-500 text-sm">Order #{order.orderNumber}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-6">
          {/* Order Summary */}
          <div className="bg-gray-50 rounded-xl p-4">
            <div className="flex justify-between text-sm text-gray-500 mb-2">
              <span>Subtotal</span>
              <span>₱{Number(order.subtotal).toFixed(2)}</span>
            </div>
            {Number(order.discountTotal) > 0 && (
              <div className="flex justify-between text-sm text-green-600 mb-2">
                <span>Discount</span>
                <span>-₱{Number(order.discountTotal).toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between font-semibold text-lg border-t pt-2">
              <span>Total</span>
              <span className="text-primary-600">₱{orderTotal.toFixed(2)}</span>
            </div>
          </div>

          {/* Payment Method Selection */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Payment Method
            </label>
            <div className="grid grid-cols-4 gap-2">
              {PAYMENT_METHODS.map(({ method, label, icon: Icon }) => (
                <button
                  key={method}
                  onClick={() => setSelectedMethod(method)}
                  className={clsx(
                    'p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all',
                    selectedMethod === method
                      ? 'border-primary-600 bg-primary-50'
                      : 'border-gray-200 hover:border-gray-300'
                  )}
                >
                  <Icon className={clsx(
                    'w-6 h-6',
                    selectedMethod === method ? 'text-primary-600' : 'text-gray-400'
                  )} />
                  <span className={clsx(
                    'text-xs font-medium',
                    selectedMethod === method ? 'text-primary-600' : 'text-gray-600'
                  )}>
                    {label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Tip Amount */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Tip Amount
            </label>
            <div className="flex gap-2">
              {[0, 10, 15, 20].map((percent) => (
                <button
                  key={percent}
                  onClick={() => setTipAmount(String((orderTotal * percent / 100).toFixed(2)))}
                  className={clsx(
                    'flex-1 py-2 rounded-lg text-sm font-medium transition-all',
                    Number(tipAmount) === orderTotal * percent / 100
                      ? 'bg-primary-600 text-white'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  )}
                >
                  {percent === 0 ? 'No Tip' : `${percent}%`}
                </button>
              ))}
            </div>
            <input
              type="number"
              value={tipAmount}
              onChange={(e) => setTipAmount(e.target.value)}
              className="input-pos mt-2"
              placeholder="Custom tip amount"
              min="0"
              step="0.01"
            />
          </div>

          {/* Cash Payment Section */}
          {selectedMethod === 'CASH' && (
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Amount Tendered
              </label>
              <input
                type="number"
                value={cashTendered}
                onChange={(e) => setCashTendered(e.target.value)}
                className="input-pos text-2xl font-bold text-center"
                placeholder="0.00"
                min="0"
                step="0.01"
              />

              {/* Quick Amount Buttons */}
              <div className="grid grid-cols-4 gap-2 mt-3">
                <button
                  onClick={handleExactAmount}
                  className="col-span-2 py-3 bg-primary-100 text-primary-700 rounded-lg font-medium hover:bg-primary-200 transition-colors"
                >
                  Exact ₱{totalDue.toFixed(2)}
                </button>
                <button
                  onClick={() => setCashTendered('')}
                  className="py-3 bg-gray-100 text-gray-600 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                >
                  Clear
                </button>
                <button
                  onClick={() => {
                    const current = Number(cashTendered) || 0;
                    const rounded = Math.ceil(current);
                    setCashTendered(String(rounded));
                  }}
                  className="py-3 bg-gray-100 text-gray-600 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                >
                  Round
                </button>
              </div>

              <div className="grid grid-cols-6 gap-2 mt-2">
                {QUICK_AMOUNTS.map((amount) => (
                  <button
                    key={amount}
                    onClick={() => handleQuickAmount(amount)}
                    className="py-3 bg-gray-100 text-gray-700 rounded-lg font-medium hover:bg-gray-200 transition-colors"
                  >
                    +${amount}
                  </button>
                ))}
              </div>

              {/* Change Preview */}
              {Number(cashTendered) > 0 && (
                <div className="mt-4 p-4 bg-yellow-50 rounded-xl">
                  <div className="flex justify-between text-sm text-gray-500 mb-1">
                    <span>Total Due</span>
                    <span>₱{totalDue.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between text-sm text-gray-500 mb-1">
                    <span>Tendered</span>
                    <span>₱{Number(cashTendered).toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-lg border-t border-yellow-200 pt-2">
                    <span>Change</span>
                    <span className={Number(cashTendered) >= totalDue ? 'text-green-600' : 'text-red-600'}>
                      ₱{Math.max(0, Number(cashTendered) - totalDue).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Error Message */}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
              {error instanceof Error ? error.message : 'Payment failed'}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50">
          <div className="flex justify-between items-center mb-4">
            <span className="text-gray-500">Total Due</span>
            <span className="text-2xl font-bold text-primary-600">
              ₱{totalDue.toFixed(2)}
            </span>
          </div>
          <button
            onClick={handlePayment}
            disabled={isLoading || (selectedMethod === 'CASH' && Number(cashTendered) < totalDue)}
            className="btn-success w-full text-lg py-4 flex items-center justify-center gap-2"
          >
            {isLoading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <CheckCircle className="w-5 h-5" />
                Complete Payment
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
