import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  ClipboardList,
  Settings,
  LogOut,
  Wifi,
  WifiOff,
  User,
  Wallet,
  BarChart3
} from 'lucide-react';
import { useState, useEffect } from 'react';
import { useAuthStore, useDeviceStore, useShiftStore } from '@/store';
import clsx from 'clsx';
import ShiftStatusBar from './ShiftStatusBar';
import ShiftOpenModal from './ShiftOpenModal';
import ShiftCloseModal from './ShiftCloseModal';
import CashDrawerPanel from './CashDrawerPanel';
import { POS_PERMISSIONS } from '@/constants/permissions';

const navItems = [
  { path: '/', icon: ShoppingCart, label: 'New Order' },
  { path: '/orders', icon: ClipboardList, label: 'Orders', permission: POS_PERMISSIONS.VIEW_ORDERS_HISTORY },
  { path: '/reports', icon: BarChart3, label: 'Reports', permission: POS_PERMISSIONS.VIEW_REPORTS },
  { path: '/settings', icon: Settings, label: 'Settings' },
];

export default function Layout() {
  const navigate = useNavigate();
  const { user, logout, hasPermission } = useAuthStore();
  const { deviceConfig, isOnline, syncStatus } = useDeviceStore();
  const { currentShift, fetchCurrentShift } = useShiftStore();
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showShiftOpen, setShowShiftOpen] = useState(false);
  const [showShiftClose, setShowShiftClose] = useState(false);
  const [showCashDrawer, setShowCashDrawer] = useState(false);

  // Fetch current shift on mount
  useEffect(() => {
    fetchCurrentShift();
  }, [fetchCurrentShift]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Title bar overlay height from Electron config (40px)
  const TITLE_BAR_HEIGHT = 40;

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Spacer for Windows title bar overlay */}
      <div
        className="bg-primary-800 flex-shrink-0"
        style={{ height: TITLE_BAR_HEIGHT }}
      />

      {/* Header / Navigation Bar */}
      <header className="bg-primary-800 text-white h-12 flex items-center px-4 flex-shrink-0">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <ShoppingCart className="w-5 h-5" />
            <span className="font-semibold">POS</span>
          </div>
          {deviceConfig && (
            <div className="text-sm text-primary-200">
              {deviceConfig.storeName} - {deviceConfig.branchName}
            </div>
          )}
        </div>

        {/* Sync Status */}
        <div className="flex items-center gap-2 text-sm ml-auto">
          {isOnline ? (
            <Wifi className="w-4 h-4 text-green-400" />
          ) : (
            <WifiOff className="w-4 h-4 text-red-400" />
          )}
          {syncStatus?.pendingOrders && syncStatus.pendingOrders > 0 && (
            <span className="text-yellow-300">
              {syncStatus.pendingOrders} pending
            </span>
          )}
        </div>

        {/* User Menu */}
        <div className="relative ml-4 mr-0">
            <button
              onClick={() => setShowUserMenu(!showUserMenu)}
              className="flex items-center gap-2 hover:bg-primary-700 rounded-lg px-3 py-2 transition-colors"
            >
              <div className="w-8 h-8 bg-primary-600 rounded-full flex items-center justify-center">
                <User className="w-4 h-4" />
              </div>
              <span className="text-sm font-medium">
                {user?.firstName} {user?.lastName}
              </span>
            </button>

            {showUserMenu && (
              <div className="absolute right-0 top-full mt-1 bg-white rounded-lg shadow-lg py-1 w-48 z-50">
                <div className="px-4 py-2 border-b border-gray-100">
                  <p className="text-sm font-medium text-gray-900">
                    {user?.firstName} {user?.lastName}
                  </p>
                  <p className="text-xs text-gray-500">{user?.role}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  Sign Out
                </button>
              </div>
            )}
          </div>
      </header>

      {/* Shift Status Bar */}
      <ShiftStatusBar
        onOpenShift={() => setShowShiftOpen(true)}
        onCloseShift={() => setShowShiftClose(true)}
      />

      <div className="flex flex-1 overflow-hidden">
        {/* Sidebar Navigation */}
        <nav className="w-20 bg-white border-r border-gray-200 flex flex-col items-center py-4 gap-2 flex-shrink-0">
          {navItems
            .filter((item) => !item.permission || hasPermission(item.permission))
            .map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                clsx(
                  'w-16 h-16 flex flex-col items-center justify-center rounded-xl transition-all',
                  isActive
                    ? 'bg-primary-100 text-primary-700'
                    : 'text-gray-500 hover:bg-gray-100'
                )
              }
            >
              <item.icon className="w-6 h-6" />
              <span className="text-xs mt-1">{item.label}</span>
            </NavLink>
          ))}

          {/* Cash Drawer Button */}
          {currentShift && hasPermission(POS_PERMISSIONS.OPEN_CASH_DRAWER) && (
            <button
              onClick={() => setShowCashDrawer(true)}
              className="w-16 h-16 flex flex-col items-center justify-center rounded-xl transition-all text-gray-500 hover:bg-gray-100"
            >
              <Wallet className="w-6 h-6" />
              <span className="text-xs mt-1">Cash</span>
            </button>
          )}
        </nav>

        {/* Main Content */}
        <main className="flex-1 overflow-hidden">
          <Outlet />
        </main>
      </div>

      {/* Click outside to close user menu */}
      {showUserMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setShowUserMenu(false)}
        />
      )}

      {/* Shift Modals */}
      {showShiftOpen && (
        <ShiftOpenModal
          onClose={() => setShowShiftOpen(false)}
          onComplete={() => setShowShiftOpen(false)}
        />
      )}

      {showShiftClose && (
        <ShiftCloseModal
          onClose={() => setShowShiftClose(false)}
          onComplete={() => setShowShiftClose(false)}
        />
      )}

      {showCashDrawer && (
        <CashDrawerPanel onClose={() => setShowCashDrawer(false)} />
      )}
    </div>
  );
}
