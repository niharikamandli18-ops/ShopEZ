import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { toast } from 'react-toastify';
import api from '../services/api';
import { useAuth } from './AuthContext';

const CartContext = createContext(null);

const emptyCart = {
  items: [],
  couponCode: '',
  subtotal: 0,
  discountAmount: 0,
  deliveryCharge: 0,
  totalAmount: 0,
  hasStockIssues: false
};

export const CartProvider = ({ children }) => {
  const { isAuthenticated, user } = useAuth();
  const [cart, setCart] = useState(emptyCart);
  const [wishlist, setWishlist] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const fetchCart = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'customer') {
      setCart(emptyCart);
      return;
    }
    try {
      const { data } = await api.get('/cart');
      setCart(data.cart || emptyCart);
    } catch (err) {
      setCart(emptyCart);
    }
  }, [isAuthenticated, user?.role]);

  const fetchWishlist = useCallback(async () => {
    if (!isAuthenticated || user?.role !== 'customer') {
      setWishlist([]);
      return;
    }
    try {
      const { data } = await api.get('/wishlist');
      setWishlist(data.products || []);
    } catch (err) {
      setWishlist([]);
    }
  }, [isAuthenticated, user?.role]);

  const fetchNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const { data } = await api.get('/notifications');
      setNotifications(data.notifications || []);
      setUnreadCount(data.unreadCount || 0);
    } catch (err) {
      // Ignore transient error
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchCart();
    fetchWishlist();
    fetchNotifications();
  }, [fetchCart, fetchWishlist, fetchNotifications]);

  // Poll notifications gently every 30s when signed in
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    const timer = setInterval(fetchNotifications, 30000);
    return () => clearInterval(timer);
  }, [isAuthenticated, fetchNotifications]);

  const addToCart = async ({ productId, variantId = null, size = '', color = '', quantity = 1 }) => {
    const { data } = await api.post('/cart', { productId, variantId, size, color, quantity });
    setCart(data.cart);
    toast.success('Added to cart');
    return data.cart;
  };

  const updateCartQuantity = async (itemId, quantity) => {
    const { data } = await api.put(`/cart/${itemId}`, { quantity });
    setCart(data.cart);
    return data.cart;
  };

  const removeFromCart = async (itemId) => {
    const { data } = await api.delete(`/cart/${itemId}`);
    setCart(data.cart);
    toast.info('Removed from cart');
    return data.cart;
  };

  const applyCoupon = async (code) => {
    const { data } = await api.post('/cart/coupon', { code });
    setCart(data.cart);
    toast.success(data.message);
    return data.cart;
  };

  const removeCoupon = async () => {
    const { data } = await api.delete('/cart/coupon');
    setCart(data.cart);
    toast.info('Coupon removed');
    return data.cart;
  };

  const toggleWishlist = async (productId) => {
    const { data } = await api.post('/wishlist', { productId });
    setWishlist(data.products || []);
    toast.success(data.message);
    return data;
  };

  const moveWishlistToCart = async (productId) => {
    const { data } = await api.post(`/wishlist/${productId}/move-to-cart`);
    setCart(data.cart);
    await fetchWishlist();
    toast.success('Moved to cart');
  };

  const markNotificationRead = async (id) => {
    await api.put(`/notifications/${id}/read`);
    await fetchNotifications();
  };

  const markAllNotificationsRead = async () => {
    await api.put('/notifications/read-all');
    await fetchNotifications();
  };

  const cartCount = (cart.items || []).reduce((sum, item) => sum + item.quantity, 0);
  const isInWishlist = (productId) => wishlist.some((p) => String(p._id) === String(productId));

  return (
    <CartContext.Provider
      value={{
        cart,
        cartCount,
        wishlist,
        notifications,
        unreadCount,
        fetchCart,
        fetchWishlist,
        fetchNotifications,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        applyCoupon,
        removeCoupon,
        toggleWishlist,
        moveWishlistToCart,
        isInWishlist,
        markNotificationRead,
        markAllNotificationsRead
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
};
