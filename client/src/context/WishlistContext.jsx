import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CheckCircle2, Heart } from 'lucide-react';
import { api } from '../lib/api';
import { useCustomerAuth } from './CustomerAuthContext';

const WishlistContext = createContext(null);
const GUEST_WISHLIST_KEY = 'freshora_wishlist_v1';

function readGuestIds() {
  try {
    const saved = localStorage.getItem(GUEST_WISHLIST_KEY);
    const parsed = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) ? Array.from(new Set(parsed.filter(Boolean))) : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }) {
  const { isAuthenticated, loading: authLoading } = useCustomerAuth();
  const [guestIds, setGuestIds] = useState(readGuestIds);
  const [serverItems, setServerItems] = useState([]);
  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, tone = 'success') => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ message, tone });
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(guestIds));
    } catch {
      // Ignore storage errors
    }
  }, [guestIds]);

  const loadServerWishlist = useCallback(async () => {
    try {
      const res = await api.get('/customer/wishlist');
      setServerItems(res.items || []);
    } catch {
      // Keep current items if fetch fails
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (isAuthenticated) {
      const pendingGuestIds = readGuestIds();
      if (pendingGuestIds.length > 0) {
        api
          .post('/customer/wishlist/merge', { product_ids: pendingGuestIds })
          .then(() => {
            setGuestIds([]);
            return loadServerWishlist();
          })
          .catch(() => loadServerWishlist());
      } else {
        loadServerWishlist();
      }
    } else {
      setServerItems([]);
    }
  }, [isAuthenticated, authLoading, loadServerWishlist]);

  const wishlistedIds = isAuthenticated
    ? new Set(serverItems.map((i) => i.product_id))
    : new Set(guestIds);

  function isWishlisted(productId) {
    return wishlistedIds.has(productId);
  }

  async function toggleWishlist(productId, options = {}) {
    if (!productId) return;
    const currentlyWishlisted = wishlistedIds.has(productId);

    if (isAuthenticated) {
      const previousItems = serverItems;
      if (currentlyWishlisted) {
        setServerItems((prev) => prev.filter((item) => item.product_id !== productId));
        showToast('Removed from your wishlist');
        try {
          await api.delete(`/customer/wishlist/${productId}`);
          await loadServerWishlist();
        } catch (err) {
          setServerItems(previousItems);
          showToast(err.message || 'Could not remove from wishlist', 'error');
        }
      } else {
        setServerItems((prev) =>
          prev.some((item) => item.product_id === productId)
            ? prev
            : [
                {
                  id: `optimistic-${productId}`,
                  product_id: productId,
                  variant_id: options.variantId || null,
                  products: options.product || null,
                },
                ...prev,
              ]
        );
        showToast('Added to your wishlist');
        try {
          await api.post('/customer/wishlist', {
            product_id: productId,
            variant_id: options.variantId || null,
          });
          await loadServerWishlist();
        } catch (err) {
          setServerItems(previousItems);
          showToast(err.message || 'Could not save to wishlist', 'error');
        }
      }
    } else {
      if (currentlyWishlisted) {
        setGuestIds((prev) => prev.filter((id) => id !== productId));
        showToast('Removed from your wishlist');
      } else {
        setGuestIds((prev) => (prev.includes(productId) ? prev : [...prev, productId]));
        showToast('Added to your wishlist');
      }
    }
  }

  return (
    <WishlistContext.Provider
      value={{
        wishlistCount: wishlistedIds.size,
        wishlistedIds: Array.from(wishlistedIds),
        serverItems,
        isWishlisted,
        toggleWishlist,
        refreshWishlist: loadServerWishlist,
      }}
    >
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold shadow-lg transition-all ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-[#6F963C]/40 bg-[#193A22] text-[#FAF8F1]'
          }`}
        >
          {toast.tone === 'error' ? (
            <Heart className="h-3.5 w-3.5" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 text-[#B8D66B]" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used inside WishlistProvider');
  return ctx;
}
