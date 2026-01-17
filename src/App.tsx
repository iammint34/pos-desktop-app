import { useEffect, useState, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { useAuthStore, useDeviceStore } from '@/store';
import { syncApi } from '@/api';
import Layout from '@/components/Layout';
import {
  LoginPage,
  DeviceRegistrationPage,
  POSPage,
  OrdersPage,
  SettingsPage,
} from '@/pages';
import { Loader2 } from 'lucide-react';

// Account for Windows title bar overlay (40px from Electron config)
const TITLE_BAR_HEIGHT = 40;

// App content with routing logic
function AppContent() {
  const [loading, setLoading] = useState(true);
  const location = useLocation();

  const isRegistered = useDeviceStore((s) => s.isRegistered);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, []);

  // Logout event listener
  useEffect(() => {
    const handleLogout = () => {
      useAuthStore.getState().logout();
      window.location.href = '/login';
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

  if (loading) {
    return (
      <div className="h-screen flex items-center justify-center bg-gray-100" style={{ paddingTop: TITLE_BAR_HEIGHT }}>
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-blue-600 mx-auto mb-4" />
          <p className="text-gray-500">Loading...</p>
        </div>
      </div>
    );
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

  // Authenticated routes
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<POSPage />} />
        <Route path="/orders" element={<OrdersPage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppContent />
    </BrowserRouter>
  );
}
