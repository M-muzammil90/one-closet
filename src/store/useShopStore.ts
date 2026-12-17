import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import {
  INITIAL_CUSTOMERS,
  INITIAL_DEMO_USERS,
  INITIAL_ORDERS,
} from '../data/seed';
import type {
  CartItem,
  Customer,
  DemoUser,
  Order,
  OrderItem,
  OrderStatus,
  ToastMessage,
} from '../types';
import { uid } from '../utils/format';

interface PlaceOrderPayload {
  customerName: string;
  phone: string;
  email: string;
  address: string;
  city: string;
  notes?: string;
  items: OrderItem[];
  subtotal: number;
  discount: number;
  couponCode?: string;
  shippingFee: number;
  total: number;
}

interface ShopState {
  cart: CartItem[];
  wishlist: string[];
  orders: Order[];
  customers: Customer[];
  demoUser: DemoUser | null;
  registeredDemoUsers: DemoUser[];
  cartDrawerOpen: boolean;
  searchOpen: boolean;
  announcementDismissed: boolean;
  toasts: ToastMessage[];

  // Cart
  addToCart: (item: Omit<CartItem, 'key'>, openDrawer?: boolean) => void;
  updateCartQuantity: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  setCartDrawerOpen: (open: boolean) => void;

  // Wishlist
  toggleWishlist: (productId: string) => boolean;
  clearWishlist: () => void;

  // Orders & customers
  placeDemoOrder: (payload: PlaceOrderPayload) => Order;
  updateOrderStatus: (orderId: string, status: OrderStatus) => void;
  updateCustomerNotes: (customerId: string, notes: string) => void;

  // Local demo auth (NOT real authentication)
  demoLogin: (email: string, password: string) => { ok: boolean; error?: string };
  demoRegister: (payload: {
    name: string;
    email: string;
    phone: string;
    password: string;
    city?: string;
    address?: string;
  }) => { ok: boolean; error?: string };
  demoLogout: () => void;
  updateDemoProfile: (patch: Partial<Pick<DemoUser, 'name' | 'phone' | 'city' | 'address'>>) => void;

  // UI overlays
  setSearchOpen: (open: boolean) => void;
  dismissAnnouncement: () => void;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  resetShop: () => void;
}

export const useShopStore = create<ShopState>()(
  persist(
    (set, get) => ({
      cart: [],
      wishlist: [],
      orders: INITIAL_ORDERS,
      customers: INITIAL_CUSTOMERS,
      demoUser: null,
      registeredDemoUsers: INITIAL_DEMO_USERS,
      cartDrawerOpen: false,
      searchOpen: false,
      announcementDismissed: false,
      toasts: [],

      addToCart: (item, openDrawer = true) => {
        const key = `${item.productId}::${item.color}::${item.size}`;
        set((state) => {
          const existing = state.cart.find((c) => c.key === key);
          if (existing) {
            const nextQty = Math.min(existing.maxStock || 99, existing.quantity + item.quantity);
            return {
              cart: state.cart.map((c) => (c.key === key ? { ...c, quantity: nextQty } : c)),
              cartDrawerOpen: openDrawer ? true : state.cartDrawerOpen,
            };
          }
          return {
            cart: [...state.cart, { ...item, key }],
            cartDrawerOpen: openDrawer ? true : state.cartDrawerOpen,
          };
        });
      },

      updateCartQuantity: (key, quantity) => {
        if (quantity <= 0) {
          get().removeFromCart(key);
          return;
        }
        set((state) => ({
          cart: state.cart.map((c) =>
            c.key === key ? { ...c, quantity: Math.min(c.maxStock || 99, quantity) } : c
          ),
        }));
      },

      removeFromCart: (key) => {
        set((state) => ({ cart: state.cart.filter((c) => c.key !== key) }));
      },

      clearCart: () => set({ cart: [] }),

      setCartDrawerOpen: (open) => set({ cartDrawerOpen: open }),

      toggleWishlist: (productId) => {
        const exists = get().wishlist.includes(productId);
        set((state) => ({
          wishlist: exists
            ? state.wishlist.filter((id) => id !== productId)
            : [productId, ...state.wishlist],
        }));
        return !exists;
      },

      clearWishlist: () => set({ wishlist: [] }),

      placeDemoOrder: (payload) => {
        const now = new Date().toISOString();
        const sequence = 1045 + get().orders.length;
        const orderNumber = `MZV-2026-${sequence}`;
        const activeUser = get().demoUser;

        // Upsert customer record in local demo state
        const normalizedEmail = payload.email.trim().toLowerCase();
        const existingCustomer = get().customers.find(
          (c) => c.email.toLowerCase() === normalizedEmail
        );
        let customerId = activeUser?.id ?? existingCustomer?.id;
        let nextCustomers = get().customers;

        if (!existingCustomer) {
          const newCust: Customer = {
            id: customerId ?? uid('cust'),
            name: payload.customerName.trim(),
            email: normalizedEmail,
            phone: payload.phone.trim(),
            city: payload.city.trim(),
            address: payload.address.trim(),
            notes: 'Created from local demo checkout.',
            joinedAt: now.slice(0, 10),
            isDemo: true,
          };
          customerId = newCust.id;
          nextCustomers = [newCust, ...nextCustomers];
        } else {
          nextCustomers = nextCustomers.map((c) =>
            c.id === existingCustomer.id
              ? {
                  ...c,
                  phone: payload.phone.trim() || c.phone,
                  city: payload.city.trim() || c.city,
                  address: payload.address.trim() || c.address,
                }
              : c
          );
        }

        const created: Order = {
          ...payload,
          id: uid('ord'),
          orderNumber,
          customerId,
          paymentMethod: 'cod',
          status: 'order_placed',
          statusUpdatedAt: now,
          createdAt: now,
          isDemo: true,
        };

        set((state) => ({
          orders: [created, ...state.orders],
          customers: nextCustomers,
          cart: [],
        }));
        return created;
      },

      updateOrderStatus: (orderId, status) => {
        const now = new Date().toISOString();
        set((state) => ({
          orders: state.orders.map((o) =>
            o.id === orderId ? { ...o, status, statusUpdatedAt: now } : o
          ),
        }));
      },

      updateCustomerNotes: (customerId, notes) => {
        set((state) => ({
          customers: state.customers.map((c) => (c.id === customerId ? { ...c, notes } : c)),
        }));
      },

      demoLogin: (email, password) => {
        const normalized = email.trim().toLowerCase();
        const found = get().registeredDemoUsers.find(
          (u) => u.email.toLowerCase() === normalized
        );
        if (!found) {
          return {
            ok: false,
            error: 'No local demo profile matches that email. Register a new one or use the demo account below.',
          };
        }
        if (found.passwordDemo !== password) {
          return { ok: false, error: 'Incorrect local demo password.' };
        }
        set({ demoUser: found });
        return { ok: true };
      },

      demoRegister: ({ name, email, phone, password, city = '', address = '' }) => {
        const normalized = email.trim().toLowerCase();
        const exists = get().registeredDemoUsers.some(
          (u) => u.email.toLowerCase() === normalized
        );
        if (exists) {
          return { ok: false, error: 'A local demo profile with this email already exists.' };
        }
        const now = new Date().toISOString().slice(0, 10);
        const created: DemoUser = {
          id: uid('user'),
          name: name.trim(),
          email: normalized,
          phone: phone.trim(),
          city: city.trim(),
          address: address.trim(),
          passwordDemo: password,
          createdAt: now,
        };
        const customerEntry: Customer = {
          id: created.id,
          name: created.name,
          email: created.email,
          phone: created.phone,
          city: created.city || '—',
          address: created.address || '—',
          notes: 'Registered via local demo UI.',
          joinedAt: now,
          isDemo: true,
        };
        set((state) => ({
          registeredDemoUsers: [created, ...state.registeredDemoUsers],
          customers: state.customers.some((c) => c.email.toLowerCase() === normalized)
            ? state.customers
            : [customerEntry, ...state.customers],
          demoUser: created,
        }));
        return { ok: true };
      },

      demoLogout: () => set({ demoUser: null }),

      updateDemoProfile: (patch) => {
        const current = get().demoUser;
        if (!current) return;
        const updated = { ...current, ...patch };
        set((state) => ({
          demoUser: updated,
          registeredDemoUsers: state.registeredDemoUsers.map((u) =>
            u.id === current.id ? updated : u
          ),
          customers: state.customers.map((c) =>
            c.id === current.id
              ? {
                  ...c,
                  name: updated.name,
                  phone: updated.phone,
                  city: updated.city || c.city,
                  address: updated.address || c.address,
                }
              : c
          ),
        }));
      },

      setSearchOpen: (open) => set({ searchOpen: open }),

      dismissAnnouncement: () => set({ announcementDismissed: true }),

      pushToast: (message, tone = 'default') => {
        const id = uid('toast');
        set((state) => ({ toasts: [...state.toasts.slice(-2), { id, message, tone }] }));
        window.setTimeout(() => {
          get().dismissToast(id);
        }, 3200);
      },

      dismissToast: (id) => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) }));
      },

      resetShop: () =>
        set({
          cart: [],
          wishlist: [],
          orders: INITIAL_ORDERS,
          customers: INITIAL_CUSTOMERS,
          demoUser: null,
          registeredDemoUsers: INITIAL_DEMO_USERS,
          announcementDismissed: false,
        }),
    }),
    {
      name: 'muzave-shop-v1',
      partialize: (state) => ({
        cart: state.cart,
        wishlist: state.wishlist,
        orders: state.orders,
        customers: state.customers,
        demoUser: state.demoUser,
        registeredDemoUsers: state.registeredDemoUsers,
        announcementDismissed: state.announcementDismissed,
      }),
    }
  )
);
