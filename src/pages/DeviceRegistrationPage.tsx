import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Loader2, Monitor, CheckCircle, AlertCircle } from 'lucide-react';
import { deviceApi, syncApi } from '@/api';
import { useDeviceStore } from '@/store';

// Account for Windows title bar overlay (40px from Electron config)
const TITLE_BAR_HEIGHT = 40;

export default function DeviceRegistrationPage() {
  const navigate = useNavigate();
  const { setDeviceConfig, setSyncStatus } = useDeviceStore();

  const [registrationCode, setRegistrationCode] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const config = await deviceApi.register(registrationCode, deviceName);
      setDeviceConfig(config);
      setSuccess(true);

      // Auto-trigger initial sync
      setSyncing(true);
      try {
        await syncApi.trigger();
        const status = await syncApi.getStatus();
        setSyncStatus(status);
      } catch (syncErr) {
        console.error('Initial sync failed:', syncErr);
      } finally {
        setSyncing(false);
      }

      // Navigate to login after brief delay
      setTimeout(() => navigate('/login'), 2000);
    } catch (err: unknown) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to register device';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  if (success) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-success-500 to-success-600 flex items-center justify-center p-4" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
        <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md text-center">
          <div className="w-20 h-20 bg-success-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <CheckCircle className="w-10 h-10 text-success-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Device Registered!</h1>
          <p className="text-gray-500 mb-4">Your POS device has been successfully registered.</p>

          {syncing && (
            <div className="flex items-center justify-center gap-2 text-primary-600">
              <Loader2 className="w-5 h-5 animate-spin" />
              <span>Syncing data from Portal...</span>
            </div>
          )}

          {!syncing && (
            <p className="text-gray-400 text-sm">Redirecting to login...</p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-primary-600 to-primary-800 flex items-center justify-center p-4" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
      <div className="bg-white rounded-2xl shadow-2xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-20 h-20 bg-primary-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Monitor className="w-10 h-10 text-primary-600" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Device Registration</h1>
          <p className="text-gray-500 text-sm mt-1">
            Enter the registration code from the Portal to connect this device
          </p>
        </div>

        <form onSubmit={handleRegister} className="space-y-4">
          {error && (
            <div className="p-3 bg-danger-500/10 border border-danger-500/20 rounded-lg text-danger-500 text-sm flex items-start gap-2">
              <AlertCircle className="w-5 h-5 flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700">Registration Code</label>
            <input
              type="text"
              value={registrationCode}
              onChange={(e) => setRegistrationCode(e.target.value.toUpperCase())}
              className="input-pos font-mono text-center text-lg tracking-widest"
              placeholder="XXXX-XXXX"
              maxLength={9}
              required
            />
            <p className="text-xs text-gray-400">
              Get this code from POS Devices section in the Portal
            </p>
          </div>

          <div className="space-y-1">
            <label className="text-sm font-medium text-gray-700">Device Name</label>
            <input
              type="text"
              value={deviceName}
              onChange={(e) => setDeviceName(e.target.value)}
              className="input-pos"
              placeholder="e.g., Counter 1, Drive-thru"
              required
            />
            <p className="text-xs text-gray-400">
              A friendly name to identify this POS terminal
            </p>
          </div>

          <button
            type="submit"
            disabled={loading || !registrationCode || !deviceName}
            className="btn-primary w-full flex items-center justify-center gap-2 mt-6"
          >
            {loading ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Registering...
              </>
            ) : (
              <>
                <Monitor className="w-5 h-5" />
                Register Device
              </>
            )}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-gray-100">
          <h3 className="text-sm font-medium text-gray-700 mb-2">How to get a registration code:</h3>
          <ol className="text-xs text-gray-500 space-y-1 list-decimal list-inside">
            <li>Log in to the POS Portal</li>
            <li>Go to POS Devices section</li>
            <li>Click "Add New Device"</li>
            <li>Copy the generated registration code</li>
          </ol>
        </div>
      </div>
    </div>
  );
}
