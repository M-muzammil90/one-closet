import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { CartItem, ToastMessage } from '../types';
import { uid } from '../utils/format';
import { api, setAccessToken, registerSessionExpiredHandler, getErrorMessage, refreshAccessToken } from '../services/api';
import * as authApi from '../services/auth.service';
import {
  ADMIN_IDLE_EXPIRED_MESSAGE,
  broadcastAuthEvent,
  subscribeAuthEvents,
} from '../utils/authSync';
import { addCartItem, clearCart as clearCartApi, getCart, removeCartItem, updateCartItem, getWishlist, addWishlist, removeWishlist, clearWishlist as clearWishlistApi } from '../services/cart.service';
import { getMyOrders } from '../services/order.service';

export type AuthUser = {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: 'admin' | 'customer';
  emailVerified: boolean;
  accountStatus?: string;
  addresses?: any[];
};

interface ShopState {
  cart: CartItem[];
  wishlist: string[];
  user: AuthUser | null;
  demoUser: AuthUser | null; // legacy alias used by some pages
  sessionExpiredMessage: string | null;
  orders: any[];
  customers: any[];
  authReady: boolean;
  cartReady: boolean;
  cartDrawerOpen: boolean;
  searchOpen: boolean;
  announcementDismissed: boolean;
  toasts: ToastMessage[];

  bootstrap: () => Promise<void>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string; user?: AuthUser }>;
  register: (payload: { name: string; email: string; phone: string; password: string }) => Promise<{ ok: boolean; error?: string; email?: string }>;
  verifyEmail: (email: string, otp: string) => Promise<{ ok: boolean; error?: string }>;
  resendEmailOtp: (email: string) => Promise<{ ok: boolean; error?: string }>;
  forgotPassword: (email: string) => Promise<{ ok: boolean; error?: string; message?: string }>;
  resetPassword: (payload: { email: string; token: string; password: string }) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  expireAdminSession: (message?: string, options?: { skipRemote?: boolean; skipBroadcast?: boolean }) => Promise<void>;
  clearSessionExpiredMessage: () => void;
  demoLogout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  updateDemoProfile: (patch: Partial<AuthUser>) => Promise<boolean>;
  loadMyOrders: () => Promise<void>;

  loadCart: () => Promise<void>;
  addToCart: (item: Omit<CartItem, 'key'> & { variantId?: string }, openDrawer?: boolean) => Promise<boolean>;
  updateCartQuantity: (key: string, quantity: number) => Promise<void>;
  removeFromCart: (key: string) => Promise<void>;
  clearCart: () => Promise<void>;
  setCartDrawerOpen: (open: boolean) => void;

  loadWishlist: () => Promise<void>;
  toggleWishlist: (productId: string) => Promise<boolean>;
  clearWishlist: () => Promise<void>;

  setSearchOpen: (open: boolean) => void;
  dismissAnnouncement: () => void;
  pushToast: (message: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: string) => void;

  // legacy no-op compatibility (demo data removed)
  placeOrder: (..._args: any[]) => any;
  updateOrderStatus: (..._args: any[]) => any;
  updateCustomerNotes: (..._args: any[]) => any;
  resetShop: () => void;
}

const CART_TOKEN_KEY = 'zevrano_cart_token';
const LEGACY_CART_TOKEN_KEY = 'muzave_cart_token';
const SHOP_PERSIST_KEY = 'zevrano-shop-v2';
const LEGACY_SHOP_PERSIST_KEY = 'muzave-shop-v2';

if (typeof localStorage !== 'undefined' && !localStorage.getItem(SHOP_PERSIST_KEY)) {
  const legacyShop = localStorage.getItem(LEGACY_SHOP_PERSIST_KEY);
  if (legacyShop) localStorage.setItem(SHOP_PERSIST_KEY, legacyShop);
}

function ensureCartToken() {
  let t = localStorage.getItem(CART_TOKEN_KEY) || localStorage.getItem(LEGACY_CART_TOKEN_KEY);
  if (!t) t = uid('cart');
  localStorage.setItem(CART_TOKEN_KEY, t);
  return t;
}

let shopBootstrapPromise: Promise<void> | null = null;

function mapServerCart(cart: any): CartItem[] {
  const items = Array.isArray(cart?.items) ? cart.items : [];
  return items.map((it: any) => {
    const p = it.product || {};
    const variantId = String(it.variantId || '');
    const variant = (p.variants || []).find((v: any) => String(v._id || v.id) === variantId) || null;
    const img = (p.images || [])[0] || {};
    return {
      key: String(it._id || `${p._id}-${variantId}-${it.color}-${it.size}`),
      variantId,
      productId: String(p._id || it.product),
      title: p.title || it.title || 'Product',
      slug: p.slug || '',
      image: img.url || '',
      imagePreset: img.preset || 'center',
      color: it.color || variant?.color || '',
      colorHex: (p.colors || []).find((c: any) => c.name === (it.color || variant?.color))?.hex || '#999',
      size: it.size || variant?.size || '',
      sku: variant?.sku || p.sku || '',
      price: Number(it.unitPriceSnapshot ?? p.salePrice ?? p.price ?? 0),
      quantity: Number(it.quantity || 1),
      maxStock: Number(variant?.stock ?? p.inventoryStock ?? 99),
    } as CartItem;
  }).filter((it: CartItem) => it.productId);
}

export const useShopStore = create<ShopState>()(
  persist(
    (set, get) => ({
      cart: [],
      wishlist: [],
      user: null,
      demoUser: null,
      sessionExpiredMessage: null,
      orders: [],
      customers: [],
      authReady: false,
      cartReady: false,
      cartDrawerOpen: false,
      searchOpen: false,
      announcementDismissed: false,
      toasts: [],

      bootstrap: async () => {
        if (shopBootstrapPromise) return shopBootstrapPromise;
        shopBootstrapPromise = (async () => {
          ensureCartToken();
          try {
            const token = await refreshAccessToken();
            if (token) {
              const user = await authApi.me().catch(() => null);
              if (user) set({ user: user as any, demoUser: user as any });
            }
          } catch {
            // not logged in
          } finally {
            set({ authReady: true });
          }
          await get().loadCart().catch(() => {});
          if (get().user) {
            await get().loadWishlist().catch(() => {});
            await get().loadMyOrders().catch(() => {});
          }
        })().finally(() => {
          shopBootstrapPromise = null;
        });
        return shopBootstrapPromise;
      },

      login: async (email, password) => {
        try {
          const data = await authApi.login({ email, password });
          setAccessToken(data.accessToken);
          set({ user: data.user as any, demoUser: data.user as any, sessionExpiredMessage: null });
          await get().loadCart().catch(() => {});
          await get().loadWishlist().catch(() => {});
          await get().loadMyOrders().catch(() => {});
          return { ok: true, user: data.user as AuthUser };
        } catch (e) {
          return { ok: false, error: getErrorMessage(e, 'Login failed.') };
        }
      },

      register: async (payload) => {
        try {
          const data = await authApi.register(payload);
          return { ok: true, email: (data as any).email };
        } catch (e) {
          return { ok: false, error: getErrorMessage(e, 'Registration failed.') };
        }
      },

      verifyEmail: async (email, otp) => {
        try { await authApi.verifyEmail({ email, otp }); return { ok: true }; }
        catch (e) { return { ok: false, error: getErrorMessage(e, 'Verification failed.') }; }
      },
      resendEmailOtp: async (email) => {
        try { await authApi.resendEmailOtp(email); return { ok: true }; }
        catch (e) { return { ok: false, error: getErrorMessage(e, 'Could not resend code.') }; }
      },
      forgotPassword: async (email) => {
        try { const r = await authApi.forgotPassword(email); return { ok: true, message: (r as any).message }; }
        catch (e) { return { ok: false, error: getErrorMessage(e, 'Request failed.') }; }
      },
      resetPassword: async (payload) => {
        try { await authApi.resetPassword(payload); return { ok: true }; }
        catch (e) { return { ok: false, error: getErrorMessage(e, 'Reset failed.') }; }
      },

      logout: async () => {
        const currentRole = get().user?.role;
        try { await authApi.logout(); } catch {}
        setAccessToken(null);
        set({ user: null, demoUser: null, sessionExpiredMessage: null, wishlist: [], cart: [], orders: [] });
        broadcastAuthEvent('LOGOUT', currentRole);
        await get().loadCart().catch(() => {});
      },
      expireAdminSession: async (message = ADMIN_IDLE_EXPIRED_MESSAGE, options = {}) => {
        const currentUser = get().user;
        if (!currentUser || currentUser.role !== 'admin') return;
        if (!options.skipRemote) {
          try { await authApi.logout(); } catch {}
        }
        setAccessToken(null);
        set({
          user: null,
          demoUser: null,
          sessionExpiredMessage: message,
          wishlist: [],
          cart: [],
          orders: [],
        });
        if (!options.skipBroadcast) {
          broadcastAuthEvent('ADMIN_IDLE_EXPIRED', 'admin');
        }
      },
      clearSessionExpiredMessage: () => set({ sessionExpiredMessage: null }),
      demoLogout: async () => { await get().logout(); },

      refreshMe: async () => {
        try { const user = await authApi.me(); set({ user: user as any, demoUser: user as any }); } catch {}
      },
      updateDemoProfile: async (patch) => {
        try {
          const res = await api.patch('/auth/me', patch);
          const user = res.data?.data?.user;
          if (user) set({ user, demoUser: user });
          return true;
        } catch (e) {
          get().pushToast(getErrorMessage(e, 'Could not update profile.'), 'error');
          return false;
        }
      },
      loadMyOrders: async () => {
        try { const data = await getMyOrders(); set({ orders: (data as any).items || [] }); } catch { /* ignore */ }
      },

      loadCart: async () => {
        ensureCartToken();
        try {
          const cart = await getCart();
          set({ cart: mapServerCart(cart), cartReady: true });
        } catch (err) {
          set({ cartReady: true });
          throw err;
        }
      },
      addToCart: async (item, openDrawer = true) => {
        ensureCartToken();
        try {
          const cart = await addCartItem({ productId: item.productId, variantId: (item as any).variantId, color: item.color, size: item.size, quantity: item.quantity });
          set({ cart: mapServerCart(cart), cartDrawerOpen: openDrawer ? true : get().cartDrawerOpen });
          return true;
        } catch (e) {
          get().pushToast(getErrorMessage(e, 'Could not add to cart.'), 'error');
          return false;
        }
      },
      updateCartQuantity: async (key, quantity) => {
        try {
          if (quantity <= 0) { await get().removeFromCart(key); return; }
          const cart = await updateCartItem(key, quantity);
          set({ cart: mapServerCart(cart) });
        } catch (e) { get().pushToast(getErrorMessage(e, 'Could not update cart.'), 'error'); }
      },
      removeFromCart: async (key) => {
        try { const cart = await removeCartItem(key); set({ cart: mapServerCart(cart) }); }
        catch (e) { get().pushToast(getErrorMessage(e, 'Could not remove item.'), 'error'); }
      },
      clearCart: async () => { try { await clearCartApi(); set({ cart: [] }); } catch { set({ cart: [] }); } },
      setCartDrawerOpen: (open) => set({ cartDrawerOpen: open }),

      loadWishlist: async () => {
        try {
          const wl = await getWishlist();
          const ids = (wl?.products || []).map((p: any) => String(p._id || p));
          set({ wishlist: ids });
        } catch { /* not logged in */ }
      },
      toggleWishlist: async (productId) => {
        if (!get().user) { get().pushToast('Please sign in to use wishlist.', 'error'); return false; }
        const exists = get().wishlist.includes(productId);
        try {
          if (exists) await removeWishlist(productId); else await addWishlist(productId);
          set({ wishlist: exists ? get().wishlist.filter(id => id !== productId) : [productId, ...get().wishlist] });
          return !exists;
        } catch (e) { get().pushToast(getErrorMessage(e, 'Wishlist update failed.'), 'error'); return exists; }
      },
      clearWishlist: async () => {
        try {
          await clearWishlistApi();
          set({ wishlist: [] });
        } catch (e) {
          get().pushToast(getErrorMessage(e, 'Could not clear wishlist.'), 'error');
        }
      },

      setSearchOpen: (open) => set({ searchOpen: open }),
      dismissAnnouncement: () => set({ announcementDismissed: true }),
      pushToast: (message, tone = 'default') => {
        const id = uid('toast');
        set((state) => ({ toasts: [...state.toasts.slice(-2), { id, message, tone }] }));
        window.setTimeout(() => { get().dismissToast(id); }, 3200);
      },
      dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

      placeOrder: () => { throw new Error('Orders are placed through verified checkout.'); },
      updateOrderStatus: async () => {},
      updateCustomerNotes: async () => {},
      resetShop: () => { set({ cart: [], wishlist: [], orders: [] }); },
    }),
    { name: SHOP_PERSIST_KEY, partialize: (state) => ({ announcementDismissed: state.announcementDismissed, cartDrawerOpen: false, searchOpen: false }) }
  )
);

if (typeof window !== 'undefined') {
  registerSessionExpiredHandler(({ code, message }) => {
    if (code === 'ADMIN_SESSION_IDLE_EXPIRED') {
      const state = useShopStore.getState();
      if (state.user?.role === 'admin') {
        void state.expireAdminSession(message || ADMIN_IDLE_EXPIRED_MESSAGE, { skipRemote: true });
      }
    }
  });

  subscribeAuthEvents((msg) => {
    const state = useShopStore.getState();
    if (msg.type === 'LOGOUT') {
      if (msg.role && state.user?.role && msg.role !== state.user.role) return;
      if (state.user) {
        setAccessToken(null);
        useShopStore.setState({
          user: null,
          demoUser: null,
          sessionExpiredMessage: null,
          wishlist: [],
          cart: [],
          orders: [],
        });
      }
    } else if (msg.type === 'ADMIN_IDLE_EXPIRED') {
      if (state.user?.role === 'admin') {
        void state.expireAdminSession(ADMIN_IDLE_EXPIRED_MESSAGE, {
          skipRemote: true,
          skipBroadcast: true,
        });
      }
    }
  });
}
