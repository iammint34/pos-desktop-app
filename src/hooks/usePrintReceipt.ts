import { useState, useCallback } from 'react';
import { usePrintStore } from '@/store/printStore';
import { useDeviceStore } from '@/store/deviceStore';
import { useAuthStore } from '@/store/authStore';
import type { Order, PrintResult, BirConfig } from '@/types';

interface UsePrintReceiptReturn {
  printReceipt: (order: Order, rewardsQrImage?: string) => Promise<PrintResult>;
  printKitchenOrder: (order: Order) => Promise<PrintResult>;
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
    usePrintDialog,
    useRawPrinting,
  } = usePrintStore();

  const { deviceConfig } = useDeviceStore();
  const { user } = useAuthStore();

  const isConfigured: boolean =
    printerType !== 'none' &&
    ((printerType === 'thermal' && !!thermalPrinterName) ||
      (printerType === 'desktop' && !!desktopPrinterName));

  const printReceipt = useCallback(
    async (order: Order, rewardsQrImage?: string): Promise<PrintResult> => {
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

        // Build BIR config from device config - include whatever is available
        let birConfig: BirConfig | undefined;
        console.log('[DEBUG usePrintReceipt] deviceConfig:', JSON.stringify(deviceConfig, null, 2));
        if (deviceConfig) {
          birConfig = {
            registeredName: deviceConfig.registeredName || deviceConfig.storeName || '',
            registeredAddress: deviceConfig.registeredAddress || '',
            vatTin: deviceConfig.vatTin || '',
            min: deviceConfig.min || '',
            serialNumber: deviceConfig.serialNumber || '',
            permitNumber: deviceConfig.permitNumber || '',
            ptuNo: deviceConfig.ptuNo || '',
            ptuDateIssued: deviceConfig.ptuDateIssued || '',
            ptuValidUntil: deviceConfig.ptuValidUntil || '',
            accreditationNo: deviceConfig.accreditationNo || '',
            isVatRegistered: deviceConfig.isVatRegistered ?? true,
            nextInvoiceNumber: deviceConfig.nextInvoiceNumber || 1,
            grandTotalAccum: deviceConfig.grandTotalAccum || 0,
            zCounterNo: deviceConfig.zCounterNo || 0,
          };
          console.log('[DEBUG usePrintReceipt] birConfig built:', JSON.stringify(birConfig, null, 2));
        }

        const result = await window.electronAPI.print.printReceipt({
          order,
          printerType,
          printerName,
          paperWidth: printerType === 'thermal' ? thermalPaperWidth : undefined,
          copies: printCopies,
          storeName: deviceConfig?.storeName,
          branchName: deviceConfig?.branchName,
          storeAddress: deviceConfig?.registeredAddress,
          cashierName,
          showDialog: usePrintDialog,
          useRawPrinting: printerType === 'thermal' ? useRawPrinting : false,
          birConfig,
          rewardsQrImage,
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
      usePrintDialog,
      useRawPrinting,
      deviceConfig,
      user,
    ]
  );

  const printKitchenOrder = useCallback(
    async (order: Order): Promise<PrintResult> => {
      if (!isConfigured) {
        return { success: false, error: 'No printer configured' };
      }

      setIsPrinting(true);

      try {
        const printerName =
          printerType === 'thermal' ? thermalPrinterName : desktopPrinterName;

        const result = await window.electronAPI.print.printKitchenOrder({
          order,
          printerName: printerName || '',
          paperWidth: printerType === 'thermal' ? thermalPaperWidth : '80mm',
          copies: 1,
          storeName: deviceConfig?.storeName,
          branchName: deviceConfig?.branchName,
        });

        return result;
      } catch (error) {
        console.error('Kitchen order print error:', error);
        return {
          success: false,
          error: error instanceof Error ? error.message : 'Kitchen order print failed',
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
      deviceConfig,
    ]
  );

  return {
    printReceipt,
    printKitchenOrder,
    isPrinting,
    isConfigured,
  };
}
