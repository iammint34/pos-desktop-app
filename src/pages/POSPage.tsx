import { useState, useEffect, useCallback } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, Plus, Minus, ShoppingBag, Loader2, X, Gift } from 'lucide-react';
import { categoriesApi, ordersApi, itemsApi, rewardsApi } from '@/api';
import { useOrderStore, useDeviceStore, useCustomerDisplayStore, useShiftStore, usePrintStore } from '@/store';
import type { Item, Order, OrderType } from '@/types';
import clsx from 'clsx';
import PaymentModal from '@/components/PaymentModal';
import RedemptionVerifyModal from '@/components/RedemptionVerifyModal';
import { usePrintReceipt } from '@/hooks/usePrintReceipt';

const ORDER_TYPES: { value: OrderType; label: string }[] = [
  { value: 'DINE_IN', label: 'Dine In' },
  { value: 'TAKEOUT', label: 'Takeout' },
  { value: 'DELIVERY', label: 'Delivery' },
  { value: 'DRIVE_THRU', label: 'Drive Thru' },
];

export default function POSPage() {
  const queryClient = useQueryClient();
  const { currentOrder, setCurrentOrder, openOrders } = useOrderStore();
  const { deviceConfig } = useDeviceStore();
  const { settings: displaySettings, isWindowOpen: isDisplayOpen } = useCustomerDisplayStore();
  const { refreshSummary } = useShiftStore();
  const { autoPrintKitchenAfterOrder } = usePrintStore();
  const { printKitchenOrder, isConfigured: isPrinterConfigured } = usePrintReceipt();

  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showPayment, setShowPayment] = useState(false);
  const [showRedemption, setShowRedemption] = useState(false);
  const [orderType, setOrderType] = useState<OrderType>('DINE_IN');

  // Query rewards status (cached for 5 minutes)
  const { data: rewardsStatus } = useQuery({
    queryKey: ['rewards-status'],
    queryFn: () => rewardsApi.getStatus(),
    staleTime: 5 * 60 * 1000,
    retry: false,
  });

  // Handle payment initiation - prints kitchen order if enabled
  const handleInitiatePayment = async () => {
    if (!currentOrder) return;

    // Print kitchen order before opening payment modal if enabled
    if (autoPrintKitchenAfterOrder && isPrinterConfigured) {
      await printKitchenOrder(currentOrder);
    }

    setShowPayment(true);
  };

  // Send order updates to customer display
  const sendToCustomerDisplay = useCallback(async (order: Order | null, mode?: 'idle' | 'order') => {
    if (!displaySettings.enabled || !isDisplayOpen) return;
    if (!window.electronAPI?.display) return;

    try {
      // Send order update
      await window.electronAPI.display.sendToCustomerDisplay('customer-display:order-update', {
        order,
        storeName: deviceConfig?.storeName || '',
        branchName: deviceConfig?.branchName || '',
      });

      // Send mode change if specified
      if (mode) {
        await window.electronAPI.display.sendToCustomerDisplay('customer-display:mode-change', mode);
      }
    } catch (error) {
      console.error('Failed to send to customer display:', error);
    }
  }, [displaySettings.enabled, isDisplayOpen, deviceConfig]);

  // Update customer display when current order changes
  useEffect(() => {
    if (currentOrder) {
      sendToCustomerDisplay(currentOrder, 'order');
    } else {
      sendToCustomerDisplay(null, 'idle');
    }
  }, [currentOrder, sendToCustomerDisplay]);

  // Fetch categories with items
  const { data: categories = [], isLoading: categoriesLoading, error: categoriesError } = useQuery({
    queryKey: ['categories-with-items'],
    queryFn: () => categoriesApi.getWithItems(),
  });

  // Fetch open orders
  const { data: fetchedOpenOrders, isLoading: ordersLoading, error: ordersError } = useQuery({
    queryKey: ['open-orders'],
    queryFn: () => ordersApi.getOpen(),
    refetchInterval: 30000, // Refresh every 30 seconds
  });

  // Log errors for debugging
  useEffect(() => {
    if (categoriesError) console.error('Categories error:', categoriesError);
    if (ordersError) console.error('Orders error:', ordersError);
  }, [categoriesError, ordersError]);

  // Sync fetched orders to store - only when we have actual data
  useEffect(() => {
    if (fetchedOpenOrders && fetchedOpenOrders.length >= 0) {
      useOrderStore.getState().setOpenOrders(fetchedOpenOrders);
    }
  }, [fetchedOpenOrders]);

  // Search items
  const { data: searchResults = [] } = useQuery({
    queryKey: ['items-search', searchQuery],
    queryFn: () => itemsApi.search(searchQuery),
    enabled: searchQuery.length > 0,
  });

  // Create order mutation - pass orderType as parameter to get current value
  const createOrderMutation = useMutation({
    mutationFn: (type: OrderType) => ordersApi.create({ orderType: type }),
    onSuccess: (order) => {
      setCurrentOrder(order);
      queryClient.invalidateQueries({ queryKey: ['open-orders'] });
    },
  });

  // Add item mutation
  const addItemMutation = useMutation({
    mutationFn: ({ orderId, itemId }: { orderId: string; itemId: string }) =>
      ordersApi.addItem(orderId, { itemId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['open-orders'] });
      refreshCurrentOrder();
    },
  });

  // Update item mutation
  const updateItemMutation = useMutation({
    mutationFn: ({ orderId, itemId, quantity }: { orderId: string; itemId: string; quantity: number }) =>
      ordersApi.updateItem(orderId, itemId, { quantity }),
    onSuccess: () => {
      refreshCurrentOrder();
    },
  });

  // Remove item mutation
  const removeItemMutation = useMutation({
    mutationFn: ({ orderId, itemId }: { orderId: string; itemId: string }) =>
      ordersApi.removeItem(orderId, itemId),
    onSuccess: () => {
      refreshCurrentOrder();
    },
  });

  const refreshCurrentOrder = async () => {
    if (currentOrder) {
      const updated = await ordersApi.getById(currentOrder.id);
      setCurrentOrder(updated);
      // Order will be sent to customer display via the useEffect
    }
  };

  const handleItemClick = async (item: Item) => {
    if (!currentOrder) {
      // Create new order first with current orderType
      const newOrder = await createOrderMutation.mutateAsync(orderType);
      await addItemMutation.mutateAsync({ orderId: newOrder.id, itemId: item.id });
    } else {
      await addItemMutation.mutateAsync({ orderId: currentOrder.id, itemId: item.id });
    }
  };

  const handleQuantityChange = (orderItemId: string, delta: number) => {
    if (!currentOrder) return;
    const orderItem = currentOrder.orderItems.find((oi) => oi.id === orderItemId);
    if (!orderItem) return;

    const newQuantity = orderItem.quantity + delta;
    if (newQuantity <= 0) {
      removeItemMutation.mutate({ orderId: currentOrder.id, itemId: orderItemId });
    } else {
      updateItemMutation.mutate({ orderId: currentOrder.id, itemId: orderItemId, quantity: newQuantity });
    }
  };

  const handleSelectOrder = (order: Order) => {
    setCurrentOrder(order);
    setOrderType(order.orderType);
  };

  const handleNewOrder = () => {
    setCurrentOrder(null);
    setOrderType('DINE_IN');
  };

  const displayItems = searchQuery ? searchResults :
    selectedCategory ? categories.find(c => c.id === selectedCategory)?.items || [] :
    categories.flatMap(c => c.items || []);

  const activeOrderItems = currentOrder?.orderItems.filter(oi => !oi.isVoided) || [];
  const orderTotal = currentOrder?.grandTotal || 0;

  // Show loading state
  if (categoriesLoading && ordersLoading) {
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <Loader2 className="w-12 h-12 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-gray-500">Loading POS...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (categoriesError || ordersError) {
    const errorMessage = (categoriesError as Error)?.message || (ordersError as Error)?.message || 'An error occurred while loading the POS.';
    return (
      <div className="h-full flex items-center justify-center bg-gray-50">
        <div className="text-center max-w-md">
          <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
            <X className="w-8 h-8 text-red-600" />
          </div>
          <h2 className="text-xl font-semibold text-gray-900 mb-2">Failed to load data</h2>
          <p className="text-gray-500 mb-4">{errorMessage}</p>
          <button
            onClick={() => window.location.reload()}
            className="btn-primary"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex">
      {/* Left Panel - Items */}
      <div className="flex-1 flex flex-col bg-gray-50">
        {/* Search Bar */}
        <div className="p-4 bg-white border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search items by name or SKU..."
              className="input-pos pl-10"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Categories */}
        {!searchQuery && (
          <div className="flex gap-2 p-4 overflow-x-auto bg-white border-b">
            <button
              onClick={() => setSelectedCategory(null)}
              className={clsx(
                'px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all',
                !selectedCategory ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              )}
            >
              All Items
            </button>
            {categories.map((category) => (
              <button
                key={category.id}
                onClick={() => setSelectedCategory(category.id)}
                className={clsx(
                  'px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all',
                  selectedCategory === category.id
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                )}
              >
                {category.name}
              </button>
            ))}
          </div>
        )}

        {/* Items Grid */}
        <div className="flex-1 p-4 overflow-y-auto">
          <div className="grid grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {displayItems.map((item) => (
              <button
                key={item.id}
                onClick={() => handleItemClick(item)}
                disabled={addItemMutation.isPending}
                className="card overflow-hidden text-left hover:shadow-md hover:border-primary-300 transition-all active:scale-95"
              >
                {item.imageUrl ? (
                  <div className="w-full h-24 bg-gray-100">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <div className="w-full h-24 bg-gradient-to-br from-primary-50 to-primary-100 flex items-center justify-center">
                    <ShoppingBag className="w-8 h-8 text-primary-300" />
                  </div>
                )}
                <div className="p-3">
                  <p className="font-medium text-gray-900 line-clamp-2 text-sm">{item.name}</p>
                  <p className="text-primary-600 font-semibold mt-1">
                    ₱{Number(item.price).toFixed(2)}
                  </p>
                </div>
              </button>
            ))}
          </div>

          {displayItems.length === 0 && (
            <div className="text-center py-12 text-gray-400">
              <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No items found</p>
            </div>
          )}
        </div>
      </div>

      {/* Right Panel - Cart */}
      <div className="w-96 bg-white border-l flex flex-col">
        {/* Order Type & Open Orders */}
        <div className="p-4 border-b space-y-3">
          <div className="flex gap-2">
            {ORDER_TYPES.map((type) => (
              <button
                key={type.value}
                onClick={() => setOrderType(type.value)}
                className={clsx(
                  'flex-1 py-2 text-xs font-medium rounded-lg transition-all',
                  orderType === type.value
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                )}
              >
                {type.label}
              </button>
            ))}
          </div>

          {/* Open Orders */}
          {openOrders.length > 0 && (
            <div className="flex gap-2 overflow-x-auto py-1">
              <button
                onClick={handleNewOrder}
                className={clsx(
                  'px-3 py-1.5 text-xs rounded-lg flex items-center gap-1 whitespace-nowrap',
                  !currentOrder ? 'bg-primary-100 text-primary-700' : 'bg-gray-100 text-gray-600'
                )}
              >
                <Plus className="w-3 h-3" />
                New
              </button>
              {openOrders.map((order) => (
                <button
                  key={order.id}
                  onClick={() => handleSelectOrder(order)}
                  className={clsx(
                    'px-3 py-1.5 text-xs rounded-lg whitespace-nowrap',
                    currentOrder?.id === order.id
                      ? 'bg-primary-100 text-primary-700'
                      : 'bg-gray-100 text-gray-600'
                  )}
                >
                  #{order.orderNumber}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {!currentOrder && (
            <div className="text-center py-12 text-gray-400">
              <ShoppingBag className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>Select items to start an order</p>
            </div>
          )}

          {activeOrderItems.map((item) => (
            <div key={item.id} className="flex items-center gap-3 bg-gray-50 rounded-lg p-3">
              <div className="flex-1">
                <p className="font-medium text-gray-900 text-sm">{item.itemName}</p>
                <p className="text-primary-600 text-sm">₱{Number(item.unitPrice).toFixed(2)}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleQuantityChange(item.id, -1)}
                  className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center hover:bg-gray-300 transition-colors"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-8 text-center font-medium">{item.quantity}</span>
                <button
                  onClick={() => handleQuantityChange(item.id, 1)}
                  className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center hover:bg-gray-300 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <p className="w-20 text-right font-semibold">
                ₱{Number(item.totalPrice).toFixed(2)}
              </p>
            </div>
          ))}
        </div>

        {/* Cart Footer */}
        {currentOrder && (
          <div className="border-t p-4 space-y-3">
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-gray-500">
                <span>Subtotal</span>
                <span>₱{Number(currentOrder.subtotal).toFixed(2)}</span>
              </div>
              {Number(currentOrder.discountTotal) > 0 && (
                <div className="flex justify-between text-green-600">
                  <span>Discount</span>
                  <span>-₱{Number(currentOrder.discountTotal).toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between font-semibold text-lg pt-2 border-t">
                <span>Total</span>
                <span className="text-primary-600">₱{Number(orderTotal).toFixed(2)}</span>
              </div>
            </div>

            {rewardsStatus?.enabled && (
              <button
                onClick={() => setShowRedemption(true)}
                className="btn-secondary w-full flex items-center justify-center gap-2"
              >
                <Gift className="w-4 h-4" />
                Redeem Reward
              </button>
            )}

            <button
              onClick={handleInitiatePayment}
              disabled={activeOrderItems.length === 0}
              className="btn-success w-full text-lg py-4"
            >
              Pay ₱{Number(orderTotal).toFixed(2)}
            </button>
          </div>
        )}
      </div>

      {/* Payment Modal */}
      {showPayment && currentOrder && (
        <PaymentModal
          order={currentOrder}
          onClose={() => setShowPayment(false)}
          onComplete={() => {
            setShowPayment(false);
            setCurrentOrder(null);
            // Invalidate all relevant queries after sale
            queryClient.invalidateQueries({ queryKey: ['open-orders'] });
            queryClient.invalidateQueries({ queryKey: ['orders'] });
            queryClient.invalidateQueries({ queryKey: ['today-summary'] });
            queryClient.invalidateQueries({ queryKey: ['x-reading'] });
            queryClient.invalidateQueries({ queryKey: ['daily-sales'] });
            queryClient.invalidateQueries({ queryKey: ['transactions'] });
            queryClient.invalidateQueries({ queryKey: ['sales-by-category'] });
            queryClient.invalidateQueries({ queryKey: ['sales-by-item'] });
            queryClient.invalidateQueries({ queryKey: ['sales-by-payment'] });
            queryClient.invalidateQueries({ queryKey: ['sales-by-hour'] });
            refreshSummary(); // Update shift summary after sale
          }}
        />
      )}

      {/* Redemption Verification Modal */}
      {showRedemption && (
        <RedemptionVerifyModal onClose={() => setShowRedemption(false)} />
      )}
    </div>
  );
}
