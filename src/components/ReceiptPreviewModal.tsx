import { useState } from 'react';
import { X, Printer, Loader2, CheckCircle, AlertCircle } from 'lucide-react';
import Receipt from './Receipt';
import { usePrintReceipt } from '@/hooks/usePrintReceipt';
import type { Order, BirConfig } from '@/types';

interface ReceiptPreviewModalProps {
  order: Order;
  onClose: () => void;
  storeName?: string;
  branchName?: string;
  storeAddress?: string;
  cashierName?: string;
  birConfig?: BirConfig;
}

const TITLE_BAR_HEIGHT = 40;

export default function ReceiptPreviewModal({
  order,
  onClose,
  storeName,
  branchName,
  storeAddress,
  cashierName,
  birConfig,
}: ReceiptPreviewModalProps) {
  const { printReceipt, isPrinting } = usePrintReceipt();
  const [printStatus, setPrintStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [printError, setPrintError] = useState<string | null>(null);

  const handlePrint = async () => {
    setPrintStatus('idle');
    setPrintError(null);

    const result = await printReceipt(order);

    if (result.success) {
      setPrintStatus('success');
    } else {
      setPrintStatus('error');
      setPrintError(result.error || 'Print failed');
    }
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50"
      style={{ paddingTop: TITLE_BAR_HEIGHT }}
    >
      <div className="bg-white rounded-2xl w-full max-w-md max-h-[85vh] overflow-hidden flex flex-col mx-4">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Receipt Preview</h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt Preview */}
        <div className="flex-1 overflow-y-auto bg-gray-100 p-4">
          <div className="shadow-lg">
            <Receipt
              order={order}
              storeName={storeName}
              branchName={branchName}
              storeAddress={storeAddress}
              cashierName={cashierName}
              birConfig={birConfig}
            />
          </div>
        </div>

        {/* Print Status */}
        {printStatus === 'success' && (
          <div className="px-4 py-2 bg-green-50 border-t border-green-200 flex items-center gap-2 text-green-700">
            <CheckCircle className="w-4 h-4" />
            <span className="text-sm">Receipt printed successfully</span>
          </div>
        )}
        {printStatus === 'error' && (
          <div className="px-4 py-2 bg-red-50 border-t border-red-200 flex items-center gap-2 text-red-700">
            <AlertCircle className="w-4 h-4" />
            <span className="text-sm">{printError}</span>
          </div>
        )}

        {/* Footer */}
        <div className="p-4 border-t bg-gray-50 flex gap-3">
          <button onClick={onClose} className="btn-secondary flex-1">
            Close
          </button>
          <button
            onClick={handlePrint}
            disabled={isPrinting}
            className="btn-primary flex-1 flex items-center justify-center gap-2"
          >
            {isPrinting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Printing...
              </>
            ) : (
              <>
                <Printer className="w-4 h-4" />
                Print Receipt
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
