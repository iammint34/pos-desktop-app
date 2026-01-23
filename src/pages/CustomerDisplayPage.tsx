import { useEffect, useState } from 'react';
import type { Order, CustomerDisplaySettings, CustomerDisplayMode } from '@/types';
import AdvertisementCarousel from '@/components/customer-display/AdvertisementCarousel';
import OrderDisplayView from '@/components/customer-display/OrderDisplayView';

// Default settings if none received
const defaultSettings: CustomerDisplaySettings = {
  enabled: true,
  displayId: null,
  idleTimeoutSeconds: 30,
  adImages: [],
  adIntervalSeconds: 5,
  showStoreName: true,
  backgroundColor: '#1e3a5f',
  accentColor: '#3b82f6',
};

export default function CustomerDisplayPage() {
  const [mode, setMode] = useState<CustomerDisplayMode>('idle');
  const [currentOrder, setCurrentOrder] = useState<Order | null>(null);
  const [settings, setSettings] = useState<CustomerDisplaySettings>(defaultSettings);
  const [storeName, setStoreName] = useState('');
  const [branchName, setBranchName] = useState('');

  // Listen for IPC messages from main window
  useEffect(() => {
    if (!window.electronAPI?.display) return;

    const unsubOrder = window.electronAPI.display.onOrderUpdate((order) => {
      const orderData = order as { order: Order | null; storeName?: string; branchName?: string };
      setCurrentOrder(orderData.order);
      if (orderData.storeName) setStoreName(orderData.storeName);
      if (orderData.branchName) setBranchName(orderData.branchName);

      if (orderData.order && orderData.order.orderItems?.length > 0) {
        setMode('order');
      }
    });

    const unsubMode = window.electronAPI.display.onModeChange((newMode) => {
      setMode(newMode);
      if (newMode === 'idle') {
        setCurrentOrder(null);
      }
    });

    const unsubSettings = window.electronAPI.display.onSettingsUpdate((newSettings) => {
      setSettings(newSettings as CustomerDisplaySettings);
    });

    return () => {
      unsubOrder();
      unsubMode();
      unsubSettings();
    };
  }, []);

  // Auto-switch to idle after timeout when order is complete
  useEffect(() => {
    if (mode === 'order' && currentOrder?.status === 'COMPLETED') {
      const timer = setTimeout(() => {
        setMode('idle');
        setCurrentOrder(null);
      }, settings.idleTimeoutSeconds * 1000);
      return () => clearTimeout(timer);
    }
  }, [mode, currentOrder?.status, settings.idleTimeoutSeconds]);

  const containerStyle = {
    backgroundColor: settings.backgroundColor,
    '--accent-color': settings.accentColor,
  } as React.CSSProperties;

  return (
    <div
      className="h-screen w-screen overflow-hidden flex flex-col"
      style={containerStyle}
    >
      {/* Header with store name */}
      {settings.showStoreName && storeName && (
        <div className="bg-black/20 py-4 px-8">
          <h1 className="text-white text-3xl font-bold text-center">
            {storeName}
          </h1>
          {branchName && (
            <p className="text-white/70 text-lg text-center mt-1">
              {branchName}
            </p>
          )}
        </div>
      )}

      {/* Main content area */}
      <div className="flex-1 flex items-center justify-center p-8">
        {mode === 'idle' ? (
          <AdvertisementCarousel
            images={settings.adImages}
            intervalSeconds={settings.adIntervalSeconds}
            accentColor={settings.accentColor}
          />
        ) : (
          <OrderDisplayView
            order={currentOrder}
            accentColor={settings.accentColor}
          />
        )}
      </div>

      {/* Footer */}
      <div className="bg-black/20 py-3 px-8">
        <p className="text-white/50 text-sm text-center">
          {mode === 'order' && currentOrder
            ? `Order #${currentOrder.orderNumber}`
            : 'Welcome! Please wait for assistance.'}
        </p>
      </div>
    </div>
  );
}
