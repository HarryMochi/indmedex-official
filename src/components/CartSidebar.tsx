import { Product } from "@/data/products";
import { X, Trash2, ShoppingBag, Plus, Minus } from "lucide-react";

export interface CartItem {
  product: Product;
  qty: number;
}

interface CartSidebarProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: number, qty: number) => void;
  onRemove: (productId: number) => void;
  onClear: () => void;
}

export default function CartSidebar({ open, onClose, items, onUpdateQty, onRemove, onClear }: CartSidebarProps) {
  const total = items.reduce((sum, i) => sum + i.product.price * i.qty, 0);
  const count = items.reduce((sum, i) => sum + i.qty, 0);

  return (
    <>
      {/* Overlay */}
      {open && (
        <div className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm" onClick={onClose} />
      )}

      {/* Sidebar */}
      <div
        className={`fixed right-0 top-0 z-50 flex h-full w-full max-w-md flex-col bg-card shadow-2xl transition-transform duration-300 ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div className="flex items-center gap-3">
            <ShoppingBag size={22} className="text-accent" />
            <h2 className="font-display text-lg font-bold text-foreground">
              Cart ({count})
            </h2>
          </div>
          <button onClick={onClose} className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-muted">
            <X size={20} />
          </button>
        </div>

        {/* Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
              <ShoppingBag size={48} strokeWidth={1} />
              <p className="mt-4 text-sm">Your cart is empty</p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => (
                <div key={item.product.id} className="flex gap-4 rounded-xl border border-border bg-background p-4">
                  <div className="flex-1 min-w-0">
                    <h4 className="truncate font-semibold text-sm text-foreground">{item.product.name}</h4>
                    {item.product.genericName && (
                      <p className="truncate text-xs text-muted-foreground">{item.product.genericName}</p>
                    )}
                    <p className="mt-1 text-xs text-muted-foreground">
                      {item.product.dosage} {item.product.quantity && `· ${item.product.quantity}`}
                    </p>
                    <p className="mt-2 font-display text-base font-bold text-accent">
                      ${(item.product.price * item.qty).toFixed(2)}
                    </p>
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <button
                      onClick={() => onRemove(item.product.id)}
                      className="rounded-md p-1 text-muted-foreground transition-colors hover:text-destructive hover:bg-destructive/10"
                    >
                      <Trash2 size={14} />
                    </button>
                    <div className="flex items-center rounded-lg border border-border">
                      <button
                        onClick={() => onUpdateQty(item.product.id, Math.max(1, item.qty - 1))}
                        className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:bg-muted"
                      >
                        <Minus size={12} />
                      </button>
                      <span className="flex h-7 w-6 items-center justify-center text-xs font-semibold text-foreground">
                        {item.qty}
                      </span>
                      <button
                        onClick={() => onUpdateQty(item.product.id, item.qty + 1)}
                        className="flex h-7 w-7 items-center justify-center text-muted-foreground hover:bg-muted"
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        {items.length > 0 && (
          <div className="border-t border-border px-6 py-5">
            <div className="flex items-center justify-between mb-4">
              <span className="text-sm text-muted-foreground">Subtotal</span>
              <span className="font-display text-xl font-extrabold text-foreground">${total.toFixed(2)}</span>
            </div>
            <button className="w-full rounded-xl bg-accent py-3.5 text-sm font-bold text-accent-foreground transition-all hover:opacity-90 active:scale-[0.99]">
              Proceed to Checkout
            </button>
            <button
              onClick={onClear}
              className="mt-2 w-full rounded-xl border border-border py-2.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted"
            >
              Clear Cart
            </button>
          </div>
        )}
      </div>
    </>
  );
}
