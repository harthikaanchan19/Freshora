import { createContext, useContext, useEffect, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { api } from '../lib/api';

const CartContext = createContext(null);
const CART_STORAGE_KEY = 'freshora_cart_v1';

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [cartNotice, setCartNotice] = useState('');

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items]);

  function notifyCartError(msg) {
    setCartNotice(msg);
    setTimeout(() => setCartNotice(''), 3200);
  }

  function addItem(productOrPayload, variantArg, quantityArg = 1) {
    // Support both (product, variant, qty) and single-object payload
    const isLegacySingle =
      productOrPayload && !variantArg && productOrPayload.variant_id;

    const product = isLegacySingle
      ? {
          id: productOrPayload.product_id,
          slug: productOrPayload.slug,
          name: productOrPayload.product_name,
          status: productOrPayload.status || 'active',
          product_media: productOrPayload.image_url
            ? [{ public_url: productOrPayload.image_url, is_primary: true }]
            : [],
        }
      : productOrPayload;

    const variant = isLegacySingle
      ? {
          id: productOrPayload.variant_id,
          variant_label: productOrPayload.variant_label,
          sku: productOrPayload.sku,
          selling_price: productOrPayload.unit_price,
          mrp: productOrPayload.unit_mrp ?? null,
          stock_quantity: productOrPayload.stock_quantity,
          is_active: true,
        }
      : variantArg;

    const rawQty = isLegacySingle
      ? productOrPayload.quantity || 1
      : quantityArg;

    if (!product || !variant) return { ok: false, message: 'This product is currently unavailable.' };
    if (product.status && product.status !== 'active') {
      notifyCartError('This product is currently unavailable.');
      return { ok: false, message: 'This product is currently unavailable.' };
    }
    if (variant.is_active === false) {
      notifyCartError('This product is currently unavailable.');
      return { ok: false, message: 'This product is currently unavailable.' };
    }

    const maxStock = Math.max(0, Math.floor(Number(variant.stock_quantity) || 0));
    if (maxStock <= 0) {
      notifyCartError('This product is currently unavailable.');
      return { ok: false, message: 'This product is currently unavailable.' };
    }

    const qtyToAdd = Math.max(1, Math.floor(Number(rawQty) || 1));
    const thumb = product.product_media?.find((m) => m.is_primary) || product.product_media?.[0];

    setItems((prev) => {
      const existing = prev.find((i) => i.variant_id === variant.id);
      if (existing) {
        const desired = existing.quantity + qtyToAdd;
        if (desired > maxStock) {
          notifyCartError(`Only ${maxStock} units are available.`);
        }
        const nextQty = Math.min(maxStock, desired);
        return prev.map((i) =>
          i.variant_id === variant.id
            ? {
                ...i,
                quantity: nextQty,
                unit_price: Number(variant.selling_price),
                stock_quantity: maxStock,
              }
            : i
        );
      }

      if (qtyToAdd > maxStock) {
        notifyCartError(`Only ${maxStock} units are available.`);
      }
      return [
        ...prev,
        {
          product_id: product.id,
          slug: product.slug,
          product_name: product.name,
          variant_id: variant.id,
          variant_label: variant.variant_label,
          sku: variant.sku,
          unit_price: Number(variant.selling_price),
          unit_mrp: variant.mrp !== null && variant.mrp !== undefined ? Number(variant.mrp) : null,
          stock_quantity: maxStock,
          image_url: thumb?.public_url || product.image_url || null,
          quantity: Math.min(maxStock, qtyToAdd),
        },
      ];
    });
    setDrawerOpen(true);
    return { ok: true };
  }

  function updateQuantity(variantId, nextQuantity) {
    const qty = Math.floor(Number(nextQuantity) || 0);
    if (qty <= 0) {
      removeItem(variantId);
      return;
    }
    setItems((prev) =>
      prev.map((i) => {
        if (i.variant_id !== variantId) return i;
        const maxStock = Math.max(0, Math.floor(Number(i.stock_quantity) || 0));
        if (maxStock <= 0) return i;
        if (qty > maxStock) {
          notifyCartError(`Only ${maxStock} units are available.`);
        }
        return { ...i, quantity: Math.min(maxStock, qty) };
      })
    );
  }

  function removeItem(variantId) {
    setItems((prev) => prev.filter((i) => i.variant_id !== variantId));
  }

  function clearCart() {
    setItems([]);
  }

  async function validateWithServer() {
    if (items.length === 0) {
      return { items: [], subtotal: 0, issues: ['Your cart is empty. Add products before checkout.'] };
    }
    return api.post('/checkout/validate-cart', {
      items: items.map((i) => ({
        variant_id: i.variant_id,
        quantity: i.quantity,
        unit_price: i.unit_price,
      })),
    });
  }

  const itemCount = items.reduce((s, i) => s + i.quantity, 0);
  const subtotal = Number(items.reduce((s, i) => s + i.unit_price * i.quantity, 0).toFixed(2));

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount,
        subtotal,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        validateWithServer,
      }}
    >
      {children}
      {cartNotice && (
        <div
          role="alert"
          className="fixed bottom-5 left-5 z-50 flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-semibold text-red-800 shadow-lg"
        >
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{cartNotice}</span>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
