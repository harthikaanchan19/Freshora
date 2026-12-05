import { createContext, useContext, useEffect, useState } from 'react';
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

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage errors
    }
  }, [items]);

  function addItem(product, variant, quantity = 1) {
    if (!product || !variant) return;
    const qtyToAdd = Math.max(1, Number(quantity) || 1);
    const thumb = product.product_media?.find((m) => m.is_primary) || product.product_media?.[0];

    setItems((prev) => {
      const existing = prev.find((i) => i.variant_id === variant.id);
      const maxStock = Number(variant.stock_quantity || 0);
      if (existing) {
        const nextQty = Math.min(maxStock || existing.quantity + qtyToAdd, existing.quantity + qtyToAdd);
        return prev.map((i) => (i.variant_id === variant.id ? { ...i, quantity: nextQty } : i));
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
          unit_mrp: variant.mrp !== null ? Number(variant.mrp) : null,
          stock_quantity: maxStock,
          image_url: thumb?.public_url || null,
          quantity: Math.min(maxStock || qtyToAdd, qtyToAdd),
        },
      ];
    });
    setDrawerOpen(true);
  }

  function updateQuantity(variantId, nextQuantity) {
    const qty = Math.floor(Number(nextQuantity) || 0);
    if (qty <= 0) {
      removeItem(variantId);
      return;
    }
    setItems((prev) =>
      prev.map((i) =>
        i.variant_id === variantId
          ? { ...i, quantity: i.stock_quantity ? Math.min(i.stock_quantity, qty) : qty }
          : i
      )
    );
  }

  function removeItem(variantId) {
    setItems((prev) => prev.filter((i) => i.variant_id !== variantId));
  }

  function clearCart() {
    setItems([]);
  }

  async function validateWithServer() {
    if (items.length === 0) return { items: [], subtotal: 0, issues: [] };
    return api.post('/checkout/validate-cart', {
      items: items.map((i) => ({ variant_id: i.variant_id, quantity: i.quantity })),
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
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used inside CartProvider');
  return ctx;
}
