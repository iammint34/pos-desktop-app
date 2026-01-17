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
  Printer
} from 'lucide-react';
import { deviceApi, syncApi, authApi } from '@/api';
import { useDeviceStore, useAuthStore, usePrintStore } from '@/store';
import { useNavigate } from 'react-router-dom';
import type { PrinterInfo, PrinterType, ThermalPaperWidth } from '@/types';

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
    printCopies,
    setPrinterType,
    setThermalPrinterName,
    setThermalPaperWidth,
    setDesktopPrinterName,
    setAutoPrintAfterPayment,
    setPrintCopies,
  } = usePrintStore();

  const [availablePrinters, setAvailablePrinters] = useState<PrinterInfo[]>([]);
  const [loadingPrinters, setLoadingPrinters] = useState(false);
  const [testPrintStatus, setTestPrintStatus] = useState<'idle' | 'printing' | 'success' | 'error'>('idle');
  const [testPrintError, setTestPrintError] = useState<string | null>(null);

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

  useEffect(() => {
    loadPrinters();
  }, []);

  const handleTestPrint = async () => {
    const printerName = printerType === 'thermal' ? thermalPrinterName : desktopPrinterName;
    if (!printerName || printerType === 'none') {
      setTestPrintError('No printer selected');
      setTestPrintStatus('error');
      return;
    }

    setTestPrintStatus('printing');
    setTestPrintError(null);

    try {
      const result = await window.electronAPI.print.testPrint(printerName, printerType);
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
    onSuccess: () => {
      refetchStatus();
      queryClient.invalidateQueries({ queryKey: ['categories-with-items'] });
      queryClient.invalidateQueries({ queryKey: ['items'] });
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

        <div className="mt-4 pt-4 border-t">
          <button
            onClick={handleUnregister}
            className="btn-danger text-sm"
          >
            Unregister Device
          </button>
        </div>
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
                    {availablePrinters.map((printer) => (
                      <option key={printer.name} value={printer.name}>
                        {printer.displayName}
                        {printer.isDefault ? ' (Default)' : ''}
                      </option>
                    ))}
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
                  {availablePrinters.map((printer) => (
                    <option key={printer.name} value={printer.name}>
                      {printer.displayName}
                      {printer.isDefault ? ' (Default)' : ''}
                    </option>
                  ))}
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
            </div>
          )}

          {/* Print Options */}
          {printerType !== 'none' && (
            <>
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-medium text-gray-900">Auto-print after payment</p>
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
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleTestPrint}
                    disabled={testPrintStatus === 'printing' || !((printerType === 'thermal' && thermalPrinterName) || (printerType === 'desktop' && desktopPrinterName))}
                    className="btn-secondary flex items-center gap-2"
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
