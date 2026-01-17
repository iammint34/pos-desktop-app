import { create } from 'zustand';
import type { Order, OrderItem, Item } from '@/types';

interface OrderState {
  // Current active order being edited
  currentOrder: Order | null;

  // List of all open orders
  openOrders: Order[];

  // Selected items in cart (before saving to server)
  cartItems: Array<{
    item: Item;
    quantity: number;
    notes?: string;
  }>;

  // Actions
  setCurrentOrder: (order: Order | null) => void;
  setOpenOrders: (orders: Order[]) => void;

  // Cart actions (local state before API call)
  addToCart: (item: Item, quantity?: number) => void;
  updateCartItem: (itemId: string, quantity: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;

  // Update order after API response
  updateOrderItem: (orderItem: OrderItem) => void;
  removeOrderItem: (orderItemId: string) => void;
}

export const useOrderStore = create<OrderState>((set, get) => ({
  currentOrder: null,
  openOrders: [],
  cartItems: [],

  setCurrentOrder: (order) => set({ currentOrder: order }),

  setOpenOrders: (orders) => set({ openOrders: orders }),

  addToCart: (item, quantity = 1) => {
    const { cartItems } = get();
    const existingIndex = cartItems.findIndex((ci) => ci.item.id === item.id);

    if (existingIndex >= 0) {
      const updated = [...cartItems];
      updated[existingIndex].quantity += quantity;
      set({ cartItems: updated });
    } else {
      set({ cartItems: [...cartItems, { item, quantity }] });
    }
  },

  updateCartItem: (itemId, quantity) => {
    const { cartItems } = get();
    if (quantity <= 0) {
      set({ cartItems: cartItems.filter((ci) => ci.item.id !== itemId) });
    } else {
      set({
        cartItems: cartItems.map((ci) =>
          ci.item.id === itemId ? { ...ci, quantity } : ci
        ),
      });
    }
  },

  removeFromCart: (itemId) => {
    set({ cartItems: get().cartItems.filter((ci) => ci.item.id !== itemId) });
  },

  clearCart: () => set({ cartItems: [] }),

  updateOrderItem: (orderItem) => {
    const { currentOrder } = get();
    if (!currentOrder) return;

    const updatedItems = currentOrder.orderItems.map((oi) =>
      oi.id === orderItem.id ? orderItem : oi
    );

    set({
      currentOrder: { ...currentOrder, orderItems: updatedItems },
    });
  },

  removeOrderItem: (orderItemId) => {
    const { currentOrder } = get();
    if (!currentOrder) return;

    set({
      currentOrder: {
        ...currentOrder,
        orderItems: currentOrder.orderItems.filter((oi) => oi.id !== orderItemId),
      },
    });
  },
}));
