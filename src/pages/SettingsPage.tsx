import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Monitor,
  RefreshCw,
  Wifi,
  WifiOff,
  AlertCircle,
  CheckCircle,
  Loader2,
  LogOut,
  Key,
  Printer,
  MonitorPlay,
  Trash2,
  Plus,
  Image,
  FolderOpen
} from 'lucide-react';
import { deviceApi, syncApi, authApi } from '@/api';
import { useDeviceStore, useAuthStore, usePrintStore, useCustomerDisplayStore } from '@/store';
import { useNavigate } from 'react-router-dom';
import type { PrinterInfo, PrinterType, ThermalPaperWidth, DisplayInfo } from '@/types';
import PermissionGate from '@/components/PermissionGate';
import { POS_PERMISSIONS } from '@/constants/permissions';

// Helper to interpret printer status codes
function getPrinterStatusText(status: number): { text: string; isOk: boolean } {
  // Status 0 means ready in most cases
  if (status === 0) return { text: 'Ready', isOk: true };
  // Common status flags (these can be combined)
  const issues: string[] = [];
  if (status & 1) issues.push('Paused');
  if (status & 2) issues.push('Error');
  if (status & 8) issues.push('Offline');
  if (status & 16) issues.push('Paper Out');
  if (status & 64) issues.push('Paper Jam');
  if (status & 128) issues.push('Door Open');
  if (status & 4096) issues.push('Busy');
  if (issues.length === 0) issues.push(`Status: ${status}`);
  return { text: issues.join(', '), isOk: false };
}

export default function SettingsPage() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const { deviceConfig, syncStatus, setSyncStatus, clear: clearDevice } = useDeviceStore();
  const { user, logout } = useAuthStore();
  const [newPin, setNewPin] = useState('');
  const [showPinInput, setShowPinInput] = useState(false);

  // Printer settings
  const {
    printerType,
    thermalPrinterName,
    thermalPaperWidth,
    desktopPrinterName,
    autoPrintAfterPayment,
    autoPrintKitchenAfterOrder,
    autoPrintKitchenAfterPayment,
    printCopies,
    usePrintDialog,
    useRawPrinting,
    setPrinterType,
    setThermalPrinterName,
    setThermalPaperWidth,
    setDesktopPrinterName,
    setAutoPrintAfterPayment,
    setAutoPrintKitchenAfterOrder,
    setAutoPrintKitchenAfterPayment,
    setPrintCopies,
    setUsePrintDialog,
    setUseRawPrinting,
  } = usePrintStore();

  const [availablePrinters, setAvailablePrinters] = useState<PrinterInfo[]>([]);
  const [loadingPrinters, setLoadingPrinters] = useState(false);
  const [testPrintStatus, setTestPrintStatus] = useState<'idle' | 'printing' | 'success' | 'error'>('idle');
  const [testPrintError, setTestPrintError] = useState<string | null>(null);

  // Customer Display settings
  const {
    settings: displaySettings,
    isWindowOpen: isDisplayOpen,
    setSettings: setDisplaySettings,
    setEnabled: setDisplayEnabled,
    setDisplayId: setSelectedDisplayId,
    addAdImage,
    removeAdImage,
    setWindowOpen,
  } = useCustomerDisplayStore();

  const [availableDisplays, setAvailableDisplays] = useState<DisplayInfo[]>([]);
  const [loadingDisplays, setLoadingDisplays] = useState(false);
  const [newAdImageUrl, setNewAdImageUrl] = useState('');

  // Load available printers
  const loadPrinters = async () => {
    setLoadingPrinters(true);
    try {
      const printers = await window.electronAPI.print.getAvailablePrinters();
      setAvailablePrinters(printers);
    } catch (error) {
      console.error('Failed to load printers:', error);
    } finally {
      setLoadingPrinters(false);
    }
  };

  // Check if display API is available
  const isDisplayApiAvailable = !!window.electronAPI?.display;

  // Load available displays
  const loadDisplays = async () => {
    if (!window.electronAPI?.display) return;
    setLoadingDisplays(true);
    try {
      const displays = await window.electronAPI.display.getAvailableDisplays();
      setAvailableDisplays(displays);
    } catch (error) {
      console.error('Failed to load displays:', error);
    } finally {
      setLoadingDisplays(false);
    }
  };

  // Check display window status
  const checkDisplayStatus = async () => {
    if (!isDisplayApiAvailable) return;
    try {
      const isOpen = await window.electronAPI.display.isOpen();
      setWindowOpen(isOpen);
    } catch (error) {
      console.error('Failed to check display status:', error);
    }
  };

  useEffect(() => {
    loadPrinters();
    loadDisplays();
    checkDisplayStatus();

    if (isDisplayApiAvailable) {
      // Listen for display closed event
      const unsubClose = window.electronAPI.display.onDisplayClosed(() => {
        setWindowOpen(false);
      });

      // Listen for display added/removed events
      const unsubChanged = window.electronAPI.display.onDisplayChanged(() => {
        console.log('Display configuration changed, refreshing...');
        loadDisplays();
      });

      return () => {
        unsubClose();
        unsubChanged();
      };
    }
  }, []);

  // Push settings to customer display whenever they change
  useEffect(() => {
    if (!isDisplayApiAvailable || !isDisplayOpen) return;
    window.electronAPI.display.sendToCustomerDisplay('customer-display:settings-update', displaySettings);
  }, [displaySettings, isDisplayOpen]);

  // Open customer display
  const handleOpenDisplay = async () => {
    if (!isDisplayApiAvailable) return;
    if (!displaySettings.displayId) {
      alert('Please select a display first');
      return;
    }
    try {
      await window.electronAPI.display.openCustomerDisplay(displaySettings.displayId);
      setWindowOpen(true);
      // Send initial settings to display
      await window.electronAPI.display.sendToCustomerDisplay('customer-display:settings-update', displaySettings);
      // Send store info
      await window.electronAPI.display.sendToCustomerDisplay('customer-display:order-update', {
        order: null,
        storeName: deviceConfig?.storeName || '',
        branchName: deviceConfig?.branchName || '',
      });
    } catch (error) {
      console.error('Failed to open customer display:', error);
    }
  };

  // Close customer display
  const handleCloseDisplay = async () => {
    if (!isDisplayApiAvailable) return;
    try {
      await window.electronAPI.display.closeCustomerDisplay();
      setWindowOpen(false);
    } catch (error) {
      console.error('Failed to close customer display:', error);
    }
  };

  // Add advertisement image from URL
  const handleAddAdImage = () => {
    if (newAdImageUrl.trim()) {
      addAdImage(newAdImageUrl.trim());
      setNewAdImageUrl('');
    }
  };

  // Browse for local advertisement images
  const handleBrowseAdImages = async () => {
    if (!window.electronAPI?.dialog) return;
    const fileUrls = await window.electronAPI.dialog.selectImages();
    for (const url of fileUrls) {
      addAdImage(url);
    }
  };

  const handleTestPrint = async (showDialog: boolean = false, rawMode: boolean = false) => {
    const printerName = printerType === 'thermal' ? thermalPrinterName : desktopPrinterName;
    if (!printerName || printerType === 'none') {
      setTestPrintError('No printer selected');
      setTestPrintStatus('error');
      return;
    }

    setTestPrintStatus('printing');
    setTestPrintError(null);

    try {
      // For thermal printers, use raw mode if enabled
      const useRaw = printerType === 'thermal' && (rawMode || useRawPrinting);
      const result = await window.electronAPI.print.testPrint(printerName, printerType, showDialog, useRaw);
      if (result.success) {
        setTestPrintStatus('success');
      } else {
        setTestPrintStatus('error');
        setTestPrintError(result.error || 'Test print failed');
      }
    } catch (error) {
      setTestPrintStatus('error');
      setTestPrintError(error instanceof Error ? error.message : 'Test print failed');
    }
  };

  // Fetch sync status
  const { data: currentSyncStatus, refetch: refetchStatus } = useQuery({
    queryKey: ['sync-status'],
    queryFn: () => syncApi.getStatus(),
    refetchInterval: 30000,
  });

  // Update sync status in store when data changes
  useEffect(() => {
    if (currentSyncStatus) {
      setSyncStatus(currentSyncStatus);
    }
  }, [currentSyncStatus, setSyncStatus]);

  // Trigger sync mutation
  const syncMutation = useMutation({
    mutationFn: () => syncApi.trigger(),
    onSuccess: async () => {
      refetchStatus();
      queryClient.invalidateQueries({ queryKey: ['categories-with-items'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
      // Refresh device config to get updated BIR values
      try {
        const config = await deviceApi.getConfig();
        useDeviceStore.getState().setDeviceConfig(config);
      } catch (error) {
        console.error('Failed to refresh device config after sync:', error);
      }
    },
  });

  // Set PIN mutation
  const setPinMutation = useMutation({
    mutationFn: (pin: string) => authApi.setPin(pin),
    onSuccess: () => {
      setNewPin('');
      setShowPinInput(false);
      alert('PIN set successfully');
    },
  });

  // Remove PIN mutation
  const removePinMutation = useMutation({
    mutationFn: () => authApi.removePin(),
    onSuccess: () => {
      alert('PIN removed successfully');
    },
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleUnregister = async () => {
    if (!confirm('Are you sure you want to unregister this device? You will need to re-register to use the POS.')) {
      return;
    }

    try {
      await deviceApi.unregister();
      clearDevice();
      logout();
      navigate('/register');
    } catch (error) {
      alert('Failed to unregister device');
    }
  };

  const status = currentSyncStatus || syncStatus;

  return (
    <div className="h-full overflow-y-auto p-6 space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Settings</h1>

      {/* Device Information */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Monitor className="w-5 h-5 text-gray-400" />
          Device Information
        </h2>

        {deviceConfig ? (
          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Device Name</p>
              <p className="font-medium">{deviceConfig.deviceName}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Device ID</p>
              <p className="font-mono text-sm">{deviceConfig.deviceIdentifier}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Store</p>
              <p className="font-medium">{deviceConfig.storeName}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Branch</p>
              <p className="font-medium">{deviceConfig.branchName}</p>
            </div>
          </div>
        ) : (
          <p className="text-gray-500">Device not registered</p>
        )}

        <PermissionGate permission={POS_PERMISSIONS.MANAGE_DEVICE}>
          <div className="mt-4 pt-4 border-t">
            <button
              onClick={handleUnregister}
              className="btn-danger text-sm"
            >
              Unregister Device
            </button>
          </div>
        </PermissionGate>
      </div>

      {/* Sync Status */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <RefreshCw className="w-5 h-5 text-gray-400" />
          Sync Status
        </h2>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {status?.isOnline ? (
                <>
                  <Wifi className="w-5 h-5 text-green-500" />
                  <span className="text-green-600 font-medium">Online</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-5 h-5 text-red-500" />
                  <span className="text-red-600 font-medium">Offline</span>
                </>
              )}
            </div>
            <button
              onClick={() => syncMutation.mutate()}
              disabled={syncMutation.isPending}
              className="btn-primary flex items-center gap-2"
            >
              {syncMutation.isPending ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Syncing...
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                  Sync Now
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-sm text-gray-500">Last Sync</p>
              <p className="font-medium">
                {status?.lastSyncAt
                  ? new Date(status.lastSyncAt).toLocaleString()
                  : 'Never'
                }
              </p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Pending Orders</p>
              <p className="font-medium">
                {status?.pendingOrders || 0} orders waiting to sync
              </p>
            </div>
          </div>

          {syncMutation.isSuccess && (
            <div className="flex items-center gap-2 text-green-600 bg-green-50 p-3 rounded-lg">
              <CheckCircle className="w-5 h-5" />
              <span>Sync completed successfully</span>
            </div>
          )}

          {syncMutation.isError && (
            <div className="flex items-center gap-2 text-red-600 bg-red-50 p-3 rounded-lg">
              <AlertCircle className="w-5 h-5" />
              <span>Sync failed. Please try again.</span>
            </div>
          )}
        </div>
      </div>

      {/* Printer Settings */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Printer className="w-5 h-5 text-gray-400" />
          Printer Settings
        </h2>

        <div className="space-y-4">
          {/* Printer Type */}
          <div>
            <label className="text-sm font-medium text-gray-700 mb-2 block">
              Printer Type
            </label>
            <select
              value={printerType}
              onChange={(e) => setPrinterType(e.target.value as PrinterType)}
              className="input-pos w-full"
            >
              <option value="none">No Printer</option>
              <option value="thermal">Thermal Receipt Printer</option>
              <option value="desktop">Desktop Printer</option>
            </select>
          </div>

          {/* Thermal Printer Settings */}
          {printerType === 'thermal' && (
            <>
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Thermal Printer
                </label>
                <div className="flex gap-2">
                  <select
                    value={thermalPrinterName || ''}
                    onChange={(e) => setThermalPrinterName(e.target.value || null)}
                    className="input-pos flex-1"
                    disabled={loadingPrinters}
                  >
                    <option value="">Select Printer...</option>
                    {availablePrinters.map((printer) => {
                      const status = getPrinterStatusText(printer.status);
                      return (
                        <option key={printer.name} value={printer.name}>
                          {printer.displayName}
                          {printer.isDefault ? ' (Default)' : ''}
                          {!status.isOk ? ` - ${status.text}` : ''}
                        </option>
                      );
                    })}
                  </select>
                  <button
                    onClick={loadPrinters}
                    disabled={loadingPrinters}
                    className="btn-secondary px-3"
                    title="Refresh Printers"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingPrinters ? 'animate-spin' : ''}`} />
                  </button>
                </div>
                {thermalPrinterName && (() => {
                  const selectedPrinter = availablePrinters.find(p => p.name === thermalPrinterName);
                  if (selectedPrinter) {
                    const status = getPrinterStatusText(selectedPrinter.status);
                    return (
                      <p className={`text-sm mt-1 ${status.isOk ? 'text-green-600' : 'text-amber-600'}`}>
                        Printer status: {status.text}
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Paper Width
                </label>
                <select
                  value={thermalPaperWidth}
                  onChange={(e) => setThermalPaperWidth(e.target.value as ThermalPaperWidth)}
                  className="input-pos w-full"
                >
                  <option value="58mm">58mm (2.25")</option>
                  <option value="80mm">80mm (3.15")</option>
                </select>
              </div>
            </>
          )}

          {/* Desktop Printer Settings */}
          {printerType === 'desktop' && (
            <div>
              <label className="text-sm font-medium text-gray-700 mb-2 block">
                Desktop Printer
              </label>
              <div className="flex gap-2">
                <select
                  value={desktopPrinterName || ''}
                  onChange={(e) => setDesktopPrinterName(e.target.value || null)}
                  className="input-pos flex-1"
                  disabled={loadingPrinters}
                >
                  <option value="">Select Printer...</option>
                  {availablePrinters.map((printer) => {
                    const status = getPrinterStatusText(printer.status);
                    return (
                      <option key={printer.name} value={printer.name}>
                        {printer.displayName}
                        {printer.isDefault ? ' (Default)' : ''}
                        {!status.isOk ? ` - ${status.text}` : ''}
                      </option>
                    );
                  })}
                </select>
                <button
                  onClick={loadPrinters}
                  disabled={loadingPrinters}
                  className="btn-secondary px-3"
                  title="Refresh Printers"
                >
                  <RefreshCw className={`w-4 h-4 ${loadingPrinters ? 'animate-spin' : ''}`} />
                </button>
              </div>
              {desktopPrinterName && (() => {
                const selectedPrinter = availablePrinters.find(p => p.name === desktopPrinterName);
                if (selectedPrinter) {
                  const status = getPrinterStatusText(selectedPrinter.status);
                  return (
                    <p className={`text-sm mt-1 ${status.isOk ? 'text-green-600' : 'text-amber-600'}`}>
                      Printer status: {status.text}
                    </p>
                  );
                }
                return null;
              })()}
            </div>
          )}

          {/* Print Options */}
          {printerType !== 'none' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Auto-print receipt after payment</p>
                  <p className="text-sm text-gray-500">Automatically print receipt when payment is complete</p>
                </div>
                <button
                  onClick={() => setAutoPrintAfterPayment(!autoPrintAfterPayment)}
                  className={`relative w-12 h-6 rounded-full transition-colors ${
                    autoPrintAfterPayment ? 'bg-primary-600' : 'bg-gray-200'
                  }`}
                >
                  <span
                    className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                      autoPrintAfterPayment ? 'translate-x-6' : ''
                    }`}
                  />
                </button>
              </div>

              {/* Kitchen Order Auto-Print Options */}
              <div className="pt-3 border-t border-gray-100">
                <p className="text-sm font-medium text-gray-700 mb-3">Kitchen Order Printing</p>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">Auto-print when order created</p>
                      <p className="text-sm text-gray-500">Print kitchen ticket immediately when order is placed</p>
                    </div>
                    <button
                      onClick={() => setAutoPrintKitchenAfterOrder(!autoPrintKitchenAfterOrder)}
                      className={`relative w-12 h-6 rounded-full transition-colors ${
                        autoPrintKitchenAfterOrder ? 'bg-orange-500' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                          autoPrintKitchenAfterOrder ? 'translate-x-6' : ''
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">Auto-print after payment</p>
                      <p className="text-sm text-gray-500">Print kitchen ticket after payment is complete</p>
                    </div>
                    <button
                      onClick={() => setAutoPrintKitchenAfterPayment(!autoPrintKitchenAfterPayment)}
                      className={`relative w-12 h-6 rounded-full transition-colors ${
                        autoPrintKitchenAfterPayment ? 'bg-orange-500' : 'bg-gray-200'
                      }`}
                    >
                      <span
                        className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                          autoPrintKitchenAfterPayment ? 'translate-x-6' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              {printerType === 'thermal' && (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">Use raw ESC/POS printing</p>
                    <p className="text-sm text-gray-500">Send raw commands directly to thermal printer (recommended)</p>
                  </div>
                  <button
                    onClick={() => setUseRawPrinting(!useRawPrinting)}
                    className={`relative w-12 h-6 rounded-full transition-colors ${
                      useRawPrinting ? 'bg-primary-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                        useRawPrinting ? 'translate-x-6' : ''
                      }`}
                    />
                  </button>
                </div>
              )}

              {!useRawPrinting && (
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-gray-900">Use print dialog</p>
                    <p className="text-sm text-gray-500">Show print dialog instead of silent printing</p>
                  </div>
                  <button
                    onClick={() => setUsePrintDialog(!usePrintDialog)}
                    className={`relative w-12 h-6 rounded-full transition-colors ${
                      usePrintDialog ? 'bg-primary-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                        usePrintDialog ? 'translate-x-6' : ''
                      }`}
                    />
                  </button>
                </div>
              )}

              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Number of Copies
                </label>
                <select
                  value={printCopies}
                  onChange={(e) => setPrintCopies(Number(e.target.value))}
                  className="input-pos w-32"
                >
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} {n === 1 ? 'copy' : 'copies'}
                    </option>
                  ))}
                </select>
              </div>

              {/* Test Print */}
              <div className="pt-4 border-t">
                <div className="flex items-center gap-3 flex-wrap">
                  <button
                    onClick={() => handleTestPrint(false)}
                    disabled={testPrintStatus === 'printing' || !((printerType === 'thermal' && thermalPrinterName) || (printerType === 'desktop' && desktopPrinterName))}
                    className="btn-primary flex items-center gap-2"
                  >
                    {testPrintStatus === 'printing' ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Printing...
                      </>
                    ) : (
                      <>
                        <Printer className="w-4 h-4" />
                        Test Print
                      </>
                    )}
                  </button>
                  {testPrintStatus === 'success' && (
                    <span className="text-green-600 text-sm flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" />
                      Test print successful
                    </span>
                  )}
                  {testPrintStatus === 'error' && (
                    <span className="text-red-600 text-sm flex items-center gap-1">
                      <AlertCircle className="w-4 h-4" />
                      {testPrintError}
                    </span>
                  )}
                </div>
                {printerType === 'thermal' && useRawPrinting && (
                  <p className="text-xs text-green-600 mt-2">
                    Using raw ESC/POS printing (recommended for thermal printers)
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Customer Display Settings */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <MonitorPlay className="w-5 h-5 text-gray-400" />
          Customer Display
        </h2>

        <div className="space-y-4">
          {/* Enable/Disable Toggle */}
          <div className="flex items-center justify-between">
            <div>
              <p className="font-medium text-gray-900">Enable Customer Display</p>
              <p className="text-sm text-gray-500">Show order details on a secondary screen</p>
            </div>
            <button
              onClick={() => setDisplayEnabled(!displaySettings.enabled)}
              className={`relative w-12 h-6 rounded-full transition-colors ${
                displaySettings.enabled ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <span
                className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  displaySettings.enabled ? 'translate-x-6' : ''
                }`}
              />
            </button>
          </div>

          {displaySettings.enabled && (
            <>
              {/* Display Selection */}
              <div>
                <label className="text-sm font-medium text-gray-700 mb-2 block">
                  Select Display
                </label>
                <div className="flex gap-2">
                  <select
                    value={displaySettings.displayId || ''}
                    onChange={(e) => setSelectedDisplayId(e.target.value ? Number(e.target.value) : null)}
                    className="input-pos flex-1"
                    disabled={loadingDisplays}
                  >
                    <option value="">Select Display...</option>
                    {availableDisplays.map((display) => (
                      <option key={display.id} value={display.id}>
                        {display.label} ({display.bounds.width}x{display.bounds.height})
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={loadDisplays}
                    disabled={loadingDisplays}
                    className="btn-secondary px-3"
                    title="Refresh Displays"
                  >
                    <RefreshCw className={`w-4 h-4 ${loadingDisplays ? 'animate-spin' : ''}`} />
                  </button>
                </div>
                {availableDisplays.length <= 1 && (
                  <p className="text-sm text-amber-600 mt-1">
                    Only one display detected. Connect a secondary monitor for customer display.
                  </p>
                )}
              </div>

              {/* Open/Close Display Button */}
              <div className="flex gap-2">
                {isDisplayOpen ? (
                  <button
                    onClick={handleCloseDisplay}
                    className="btn-danger flex items-center gap-2"
                  >
                    <Monitor className="w-4 h-4" />
                    Close Customer Display
                  </button>
                ) : (
                  <button
                    onClick={handleOpenDisplay}
                    disabled={!displaySettings.displayId}
                    className="btn-primary flex items-center gap-2"
                  >
                    <Monitor className="w-4 h-4" />
                    Open Customer Display
                  </button>
                )}
                {isDisplayOpen && (
                  <span className="text-green-600 text-sm flex items-center gap-1">
                    <CheckCircle className="w-4 h-4" />
                    Display is active
                  </span>
                )}
              </div>

              {/* Appearance Settings */}
              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium text-gray-700 mb-3">Appearance</h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm text-gray-500 mb-1 block">Background Color</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={displaySettings.backgroundColor}
                        onChange={(e) => setDisplaySettings({ backgroundColor: e.target.value })}
                        className="w-10 h-10 rounded cursor-pointer"
                      />
                      <input
                        type="text"
                        value={displaySettings.backgroundColor}
                        onChange={(e) => setDisplaySettings({ backgroundColor: e.target.value })}
                        className="input-pos flex-1 font-mono text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-sm text-gray-500 mb-1 block">Accent Color</label>
                    <div className="flex gap-2">
                      <input
                        type="color"
                        value={displaySettings.accentColor}
                        onChange={(e) => setDisplaySettings({ accentColor: e.target.value })}
                        className="w-10 h-10 rounded cursor-pointer"
                      />
                      <input
                        type="text"
                        value={displaySettings.accentColor}
                        onChange={(e) => setDisplaySettings({ accentColor: e.target.value })}
                        className="input-pos flex-1 font-mono text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between mt-4">
                  <div>
                    <p className="font-medium text-gray-900">Show Store Name</p>
                    <p className="text-sm text-gray-500">Display store name in header</p>
                  </div>
                  <button
                    onClick={() => setDisplaySettings({ showStoreName: !displaySettings.showStoreName })}
                    className={`relative w-12 h-6 rounded-full transition-colors ${
                      displaySettings.showStoreName ? 'bg-primary-600' : 'bg-gray-200'
                    }`}
                  >
                    <span
                      className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                        displaySettings.showStoreName ? 'translate-x-6' : ''
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Advertisement Settings */}
              <div className="pt-4 border-t">
                <h3 className="text-sm font-medium text-gray-700 mb-3 flex items-center gap-2">
                  <Image className="w-4 h-4" />
                  Advertisement Images
                </h3>

                <div className="space-y-3">
                  {/* Add image input */}
                  <div className="flex gap-2">
                    <button
                      onClick={handleBrowseAdImages}
                      className="btn-primary flex items-center gap-2"
                    >
                      <FolderOpen className="w-4 h-4" />
                      Browse Files
                    </button>
                    <input
                      type="text"
                      value={newAdImageUrl}
                      onChange={(e) => setNewAdImageUrl(e.target.value)}
                      placeholder="Or enter image URL..."
                      className="input-pos flex-1"
                      onKeyDown={(e) => e.key === 'Enter' && handleAddAdImage()}
                    />
                    <button
                      onClick={handleAddAdImage}
                      disabled={!newAdImageUrl.trim()}
                      className="btn-secondary px-3"
                      title="Add URL"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Image list */}
                  {displaySettings.adImages.length > 0 ? (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {displaySettings.adImages.map((url, index) => (
                        <div key={index} className="flex items-center gap-2 bg-gray-50 p-2 rounded">
                          <img
                            src={url}
                            alt={`Ad ${index + 1}`}
                            className="w-12 h-12 object-cover rounded"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><rect fill="%23ddd" width="48" height="48"/><text x="50%" y="50%" text-anchor="middle" dy=".3em" fill="%23999" font-size="8">Error</text></svg>';
                            }}
                          />
                          <span className="flex-1 text-sm text-gray-600 truncate">
                            {url.startsWith('file:///') ? url.split('/').pop() : url}
                          </span>
                          <button
                            onClick={() => removeAdImage(index)}
                            className="p-1 text-red-500 hover:bg-red-50 rounded"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-gray-400 text-center py-4">
                      No advertisement images. Add URLs above to display when idle.
                    </p>
                  )}

                  {/* Slideshow interval */}
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-gray-700">Slideshow Interval</label>
                    <select
                      value={displaySettings.adIntervalSeconds}
                      onChange={(e) => setDisplaySettings({ adIntervalSeconds: Number(e.target.value) })}
                      className="input-pos w-32"
                    >
                      <option value={3}>3 seconds</option>
                      <option value={5}>5 seconds</option>
                      <option value={10}>10 seconds</option>
                      <option value={15}>15 seconds</option>
                      <option value={30}>30 seconds</option>
                    </select>
                  </div>

                  {/* Idle timeout */}
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-gray-700">Return to Idle After Payment</label>
                    <select
                      value={displaySettings.idleTimeoutSeconds}
                      onChange={(e) => setDisplaySettings({ idleTimeoutSeconds: Number(e.target.value) })}
                      className="input-pos w-32"
                    >
                      <option value={10}>10 seconds</option>
                      <option value={15}>15 seconds</option>
                      <option value={30}>30 seconds</option>
                      <option value={60}>1 minute</option>
                    </select>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* User Settings */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4 flex items-center gap-2">
          <Key className="w-5 h-5 text-gray-400" />
          Quick Login PIN
        </h2>

        <p className="text-sm text-gray-500 mb-4">
          Set a 6-digit PIN for quick login without entering email/password
        </p>

        {showPinInput ? (
          <div className="flex gap-2">
            <input
              type="password"
              value={newPin}
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="Enter 6-digit PIN"
              maxLength={6}
              className="input-pos flex-1"
            />
            <button
              onClick={() => setPinMutation.mutate(newPin)}
              disabled={newPin.length !== 6 || setPinMutation.isPending}
              className="btn-primary"
            >
              {setPinMutation.isPending ? 'Saving...' : 'Save'}
            </button>
            <button
              onClick={() => { setShowPinInput(false); setNewPin(''); }}
              className="btn-secondary"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => setShowPinInput(true)}
              className="btn-primary"
            >
              Set PIN
            </button>
            <button
              onClick={() => removePinMutation.mutate()}
              disabled={removePinMutation.isPending}
              className="btn-secondary"
            >
              Remove PIN
            </button>
          </div>
        )}
      </div>

      {/* Account */}
      <div className="card p-6">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Account</h2>

        <div className="flex items-center justify-between">
          <div>
            <p className="font-medium">{user?.firstName} {user?.lastName}</p>
            <p className="text-sm text-gray-500">{user?.email}</p>
            <p className="text-xs text-gray-400 mt-1">{user?.role}</p>
          </div>
          <button
            onClick={handleLogout}
            className="btn-danger flex items-center gap-2"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>
    </div>
  );
}
