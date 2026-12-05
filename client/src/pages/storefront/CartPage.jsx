import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Package, Plus, ShoppingBag, Trash2 } from 'lucide-react';
import { useCart } from '../../context/CartContext';

export default function CartPage() {
  const { items, subtotal, updateQuantity, removeItem, clearCart, validateWithServer } = useCart();
  const [serverSummary, setServerSummary] = useState(null);
  const [issues, setIssues] = useState([]);

  useEffect(() => {
    if (items.length === 0) {
      setServerSummary(null);
      setIssues([]);
      return;
    }
    validateWithServer()
      .then((res) => {
        setServerSummary(res);
        setIssues(res.issues || []);
      })
      .catch(() => {});
  }, [items]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex items-center justify-between border-b border-[#E7E6DA] pb-4">
        <h1 className="font-serif-store text-3xl text-[#193A22]">Shopping Cart</h1>
        {items.length > 0 && (
          <button type="button" onClick={clearCart} className="text-xs font-medium text-red-700 hover:underline">
            Clear Cart
          </button>
        )}
      </div>

      {issues.length > 0 && (
        <div className="mb-6 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900">
          {issues.map((msg, i) => (
            <p key={i}>{msg}</p>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#E7E6DA] bg-white p-12 text-center">
          <ShoppingBag className="mx-auto h-12 w-12 text-[#6C7167]/40" />
          <h2 className="mt-3 text-lg font-semibold text-[#292D27]">Your cart is empty</h2>
          <p className="mt-1 text-sm text-[#6C7167]">Add fresh cold-pressed juices and smoothies to get started.</p>
          <Link
            to="/shop"
            className="mt-5 inline-block rounded-full bg-[#254C2B] px-6 py-2.5 text-sm font-semibold text-white"
          >
            Shop All Juices
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="divide-y divide-[#E7E6DA] rounded-2xl border border-[#E7E6DA] bg-white px-5 lg:col-span-8">
            {items.map((item) => (
              <div key={item.variant_id} className="flex flex-col gap-4 py-5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-4">
                  <div className="h-20 w-16 shrink-0 overflow-hidden rounded-xl border border-[#E7E6DA] bg-[#FAF8F1]">
                    {item.image_url ? (
                      <img src={item.image_url} alt={item.product_name} className="h-full w-full object-cover" />
                    ) : (
                      <Package className="m-5 h-6 w-6 text-[#6C7167]" />
                    )}
                  </div>
                  <div>
                    <Link to={`/product/${item.slug}`} className="text-base font-semibold text-[#292D27] hover:text-[#254C2B]">
                      {item.product_name}
                    </Link>
                    <p className="text-xs text-[#6C7167]">{item.variant_label} • SKU: {item.sku}</p>
                    <p className="mt-1 text-sm font-semibold text-[#193A22] tabular-nums">
                      ₹{Number(item.unit_price).toFixed(2)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-4 sm:justify-end">
                  <div className="inline-flex items-center rounded-full border border-[#E7E6DA]">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variant_id, item.quantity - 1)}
                      className="p-2"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-medium tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variant_id, item.quantity + 1)}
                      className="p-2"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <span className="w-24 text-right text-sm font-semibold text-[#193A22] tabular-nums">
                    ₹{(item.unit_price * item.quantity).toFixed(2)}
                  </span>

                  <button
                    type="button"
                    onClick={() => removeItem(item.variant_id)}
                    aria-label="Remove item"
                    className="text-[#6C7167] hover:text-red-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="rounded-2xl border border-[#E7E6DA] bg-white p-6">
              <h2 className="font-serif-store text-xl text-[#193A22]">Order Summary</h2>
              <div className="mt-4 space-y-2.5 text-sm tabular-nums">
                <div className="flex justify-between">
                  <span className="text-[#6C7167]">Subtotal</span>
                  <span className="font-semibold">₹{(serverSummary?.subtotal ?? subtotal).toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-xs text-[#6C7167]">
                  <span>Discounts, Taxes & Delivery</span>
                  <span>Calculated at checkout</span>
                </div>
              </div>
              <Link
                to="/checkout"
                className="mt-6 flex h-11 w-full items-center justify-center rounded-full bg-[#254C2B] text-sm font-semibold text-white hover:bg-[#193A22]"
              >
                Proceed to Checkout
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
