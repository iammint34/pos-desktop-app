import { useState, useCallback } from 'react';
import { usePrintStore } from '@/store/printStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useAuthStore } from '@/store/authStore';
import type { Order, PrintResult } from '@/types';

interface UsePrintReceiptReturn {
  printReceipt: (order: Order) => Promise<PrintResult>;
  isPrinting: boolean;
  isConfigured: boolean;
}

export function usePrintReceipt(): UsePrintReceiptReturn {
  const [isPrinting, setIsPrinting] = useState(false);

  const {
    printerType,
    thermalPrinterName,
    thermalPaperWidth,
    desktopPrinterName,
    printCopies,
  } = usePrintStore();

  const { deviceConfig } = useDeviceStore();
  const { user } = useAuthStore();

  const isConfigured: boolean =
    printerType !== 'none' &&
    ((printerType === 'thermal' && !!thermalPrinterName) ||
      (printerType === 'desktop' && !!desktopPrinterName));

  const printReceipt = useCallback(
    async (order: Order): Promise<PrintResult> => {
      if (!isConfigured) {
        return { success: false, error: 'No printer configured' };
      }

      setIsPrinting(true);

      try {
        const printerName =
          printerType === 'thermal' ? thermalPrinterName : desktopPrinterName;

        const cashierName = user
          ? `${user.firstName} ${user.lastName}`
          : undefined;

        const result = await window.electronAPI.print.printReceipt({
          order,
          printerType,
          printerName,
          paperWidth: printerType === 'thermal' ? thermalPaperWidth : undefined,
          copies: printCopies,
          storeName: deviceConfig?.storeName,
          branchName: deviceConfig?.branchName,
          storeAddress: undefined,
          cashierName,
        });

        return result;
      } catch (error) {
        console.error('Print error:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Print failed',
        };
      } finally {
        setIsPrinting(false);
      }
    },
    [
      isConfigured,
      printerType,
      thermalPrinterName,
      desktopPrinterName,
      thermalPaperWidth,
      printCopies,
      deviceConfig,
      user,
    ]
  );

  return {
    printReceipt,
    isPrinting,
    isConfigured,
  };
}
