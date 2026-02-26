import { useEffect, useRef, useState } from 'react';
import { HashRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, useDeviceStore, useShiftStore } from '@/store';
import { syncApi, deviceApi } from '@/api';
import Layout from '@/components/Layout';
import ShiftOpenModal from '@/components/ShiftOpenModal';
import {
  LoginPage,
  DeviceRegistrationPage,
  POSPage,
  OrdersPage,
  SettingsPage,
  CustomerDisplayPage,
  ReportsPage,
} from '@/pages';
import { Loader2, Clock, PlayCircle } from 'lucide-react';
import { POS_PERMISSIONS } from '@/constants/permissions';

// Account for Windows title bar overlay (40px from Electron config)
const TITLE_BAR_HEIGHT = 40;

// Component to show when shift is not started
function ShiftRequiredMessage({ onOpenShift }: { onOpenShift: () => void }) {
  return (
    <div className="h-full flex items-center justify-center bg-gray-50">
      <div className="text-center max-w-md p-8">
        <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
          <Clock className="w-10 h-10 text-yellow-600" />
        </div>
        <h2 className="text-2xl font-bold text-gray-900 mb-2">No Active Shift</h2>
        <p className="text-gray-500 mb-6">
          You need to start a shift before you can access the POS or view orders.
          Please start your shift to continue.
        </p>
        <button
          onClick={onOpenShift}
          className="inline-flex items-center gap-2 px-6 py-3 bg-primary-600 text-white rounded-xl font-medium hover:bg-primary-700 transition-colors"
        >
          <PlayCircle className="w-5 h-5" />
          Start Shift
        </button>
      </div>
    </div>
  );
}

// Wrapper component for routes that require an active shift
function ShiftRequiredRoute({ children, onOpenShift }: { children: React.ReactNode; onOpenShift: () => void }) {
  const currentShift = useShiftStore((s) => s.currentShift);

  if (!currentShift) {
    return <ShiftRequiredMessage onOpenShift={onOpenShift} />;
  }

  return <>{children}</>;
}

// Wrapper component for routes that require a specific permission
function PermissionRequiredRoute({ children, permission }: { children: React.ReactNode; permission: string }) {
  const hasPermission = useAuthStore((s) => s.hasPermission);

  if (!hasPermission(permission)) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

// App content with routing logic
function AppContent() {
  const location = useLocation();
  const [verifyingDevice, setVerifyingDevice] = useState(true);

  const isRegistered = useDeviceStore((s) => s.isRegistered);
  const hasHydrated = useDeviceStore((s) => s._hasHydrated);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const clearDevice = useDeviceStore((s) => s.clear);

  // Verify device registration with backend and Portal on startup
  useEffect(() => {
    if (!hasHydrated) return;

    const verifyDevice = async () => {
      console.log('[Device Verify] Starting verification, local isRegistered:', isRegistered);

      try {
        // First check local backend for registration status
        console.log('[Device Verify] Checking with local backend...');
        const status = await deviceApi.getStatus();
        console.log('[Device Verify] Local backend response:', status);

        if (status.isRegistered) {
          if (!isRegistered) {
            // Local state is out of sync, restore from backend
            console.log('[Device Verify] Restoring device config from backend...');
            try {
              const config = await deviceApi.getConfig();
              useDeviceStore.getState().setDeviceConfig(config);
            } catch (configError) {
              console.error('[Device Verify] Failed to get config:', configError);
            }
          }

          // Now verify with Portal via heartbeat
          console.log('[Device Verify] Verifying with Portal...');
          try {
            const portalResult = await deviceApi.verifyPortal();
            console.log('[Device Verify] Portal result:', portalResult);

            if (!portalResult.registered) {
              console.log('[Device Verify] Portal says not registered, reason:', portalResult.reason);
              clearDevice();
              useAuthStore.getState().logout();
            } else if (portalResult.offline) {
              console.log('[Device Verify] Portal unreachable, keeping local state');
            } else {
              console.log('[Device Verify] Portal verified, device is registered');
            }
          } catch (portalError) {
            console.warn('[Device Verify] Portal verify failed, keeping local state:', portalError);
          }
        } else {
          // Local backend says not registered
          if (isRegistered) {
            console.log('[Device Verify] Backend says not registered, clearing local state');
            clearDevice();
            useAuthStore.getState().logout();
          } else {
            console.log('[Device Verify] Not registered, showing registration page');
          }
        }
      } catch (error: unknown) {
        const axiosError = error as { response?: { status?: number } };
        console.error('[Device Verify] Error:', error);

        if (axiosError?.response?.status === 404) {
          console.log('[Device Verify] Device not found on backend (404)');
          if (isRegistered) {
            clearDevice();
            useAuthStore.getState().logout();
          }
        } else {
          // Network error - keep current state (local backend may be starting)
          console.warn('[Device Verify] Could not verify, keeping local state');
        }
      } finally {
        setVerifyingDevice(false);
      }
    };

    verifyDevice();
  }, [hasHydrated, isRegistered, clearDevice]);

  // Logout event listener
  useEffect(() => {
    const handleLogout = () => {
      useAuthStore.getState().logout();
      window.location.hash = '/login';
    };

    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, []);

  // Auto-sync when authenticated
  const syncIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (!isAuthenticated || !isRegistered) {
      // Clear interval if not authenticated
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
      return;
    }

    // Trigger initial sync on login
    const doSync = async () => {
      try {
        console.log('Auto-sync: Triggering sync...');
        const result = await syncApi.trigger();
        console.log('Auto-sync: Completed', result);

        // Update sync status in store
        const status = await syncApi.getStatus();
        useDeviceStore.getState().setSyncStatus(status);

        // Refresh device config to get updated BIR values
        try {
          const config = await deviceApi.getConfig();
          console.log('Auto-sync: Device config refreshed');
          useDeviceStore.getState().setDeviceConfig(config);
        } catch (configError) {
          console.error('Auto-sync: Failed to refresh device config', configError);
        }
      } catch (error) {
        console.error('Auto-sync: Failed', error);
      }
    };

    // Initial sync after short delay
    const initialSyncTimeout = setTimeout(doSync, 2000);

    // Periodic sync every 5 minutes
    syncIntervalRef.current = setInterval(doSync, 5 * 60 * 1000);

    return () => {
      clearTimeout(initialSyncTimeout);
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
        syncIntervalRef.current = null;
      }
    };
  }, [isAuthenticated, isRegistered]);

  // Show loading while store is hydrating or verifying device
  if (!hasHydrated || verifyingDevice) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-gray-500">Loading...</p>
        </div>
      </div>
    );
  }

  // Customer display page is standalone (for secondary monitor)
  if (location.pathname === '/customer-display') {
    return <CustomerDisplayPage />;
  }

  // Registration page is always accessible
  if (location.pathname === '/register') {
    return <DeviceRegistrationPage />;
  }

  // If not registered, redirect to register
  if (!isRegistered) {
    return <Navigate to="/register" replace />;
  }

  // Login page for guests only
  if (location.pathname === '/login') {
    if (isAuthenticated) {
      return <Navigate to="/" replace />;
    }
    return <LoginPage />;
  }

  // All other routes require authentication
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Authenticated routes with shift requirement for POS and Orders
  return <AuthenticatedRoutes />;
}

// Separate component for authenticated routes to manage shift modal state
function AuthenticatedRoutes() {
  const [showShiftOpen, setShowShiftOpen] = useState(false);

  const handleOpenShift = () => setShowShiftOpen(true);
  const handleShiftOpened = () => setShowShiftOpen(false);

  return (
    <>
      <Routes>
        <Route element={<Layout />}>
          <Route
            path="/"
            element={
              <ShiftRequiredRoute onOpenShift={handleOpenShift}>
                <POSPage />
              </ShiftRequiredRoute>
            }
          />
          <Route
            path="/orders"
            element={
              <PermissionRequiredRoute permission={POS_PERMISSIONS.VIEW_ORDERS_HISTORY}>
                <ShiftRequiredRoute onOpenShift={handleOpenShift}>
                  <OrdersPage />
                </ShiftRequiredRoute>
              </PermissionRequiredRoute>
            }
          />
          <Route path="/settings" element={<SettingsPage />} />
          <Route
            path="/reports"
            element={
              <PermissionRequiredRoute permission={POS_PERMISSIONS.VIEW_REPORTS}>
                <ReportsPage />
              </PermissionRequiredRoute>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {showShiftOpen && (
        <ShiftOpenModal
          onClose={() => setShowShiftOpen(false)}
          onComplete={handleShiftOpened}
        />
      )}
    </>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppContent />
    </HashRouter>
  );
}
