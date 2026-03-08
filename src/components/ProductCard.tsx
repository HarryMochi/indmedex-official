import { Product } from "@/data/products";
import { Plus, Minus, ShoppingCart } from "lucide-react";
import { useState } from "react";

interface ProductCardProps {
  product: Product;
  onAddToCart: (product: Product, qty: number) => void;
}

const categoryColors: Record<string, string> = {
  "Cancer Treatment": "bg-red-50 text-red-700 border-red-200",
  "Fat Loss": "bg-orange-50 text-orange-700 border-orange-200",
  "General": "bg-muted text-muted-foreground border-border",
  "Antibiotics": "bg-yellow-50 text-yellow-700 border-yellow-200",
  "Injectables": "bg-blue-50 text-blue-700 border-blue-200",
  "Orals": "bg-violet-50 text-violet-700 border-violet-200",
  "SARMs": "bg-indigo-50 text-indigo-700 border-indigo-200",
  "Female Hormones": "bg-pink-50 text-pink-700 border-pink-200",
  "Male Hormones": "bg-sky-50 text-sky-700 border-sky-200",
  "HCG/HMG": "bg-teal-50 text-teal-700 border-teal-200",
  "Pain Relief": "bg-amber-50 text-amber-700 border-amber-200",
  "Skin Care": "bg-rose-50 text-rose-700 border-rose-200",
  "Hair Loss": "bg-emerald-50 text-emerald-700 border-emerald-200",
  "Anxiety/Sedatives": "bg-purple-50 text-purple-700 border-purple-200",
  "Heart Health": "bg-red-50 text-red-600 border-red-200",
  "Insulin": "bg-cyan-50 text-cyan-700 border-cyan-200",
  "Sexual Health": "bg-fuchsia-50 text-fuchsia-700 border-fuchsia-200",
  "Afinil": "bg-lime-50 text-lime-700 border-lime-200",
  "AI/SERMS": "bg-stone-100 text-stone-700 border-stone-200",
  "HGH": "bg-blue-50 text-blue-600 border-blue-200",
  "Thyroid": "bg-emerald-50 text-emerald-600 border-emerald-200",
};

export default function ProductCard({ product, onAddToCart }: ProductCardProps) {
  const [qty, setQty] = useState(1);

  const badgeClass = categoryColors[product.subcategory] || categoryColors["General"];

  return (
    <div className="group relative flex flex-col rounded-xl border border-border bg-card p-5 transition-all duration-200 hover:shadow-lg hover:shadow-accent/10 hover:border-accent/40">
      {/* Category badge */}
      <span className={`self-start rounded-md border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${badgeClass}`}>
        {product.subcategory}
      </span>

      {/* Product name */}
      <h3 className="mt-3 font-display text-base font-bold leading-tight text-foreground">
        {product.name}
      </h3>

      {/* Generic name */}
      {product.genericName && (
        <p className="mt-1 text-xs text-muted-foreground">
          {product.genericName}
        </p>
      )}

      {/* Dosage & Quantity */}
      <div className="mt-2 flex flex-wrap gap-2">
        {product.dosage && (
          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
            {product.dosage}
          </span>
        )}
        {product.quantity && (
          <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-secondary-foreground">
            {product.quantity}
          </span>
        )}
      </div>

      {/* Price */}
      <div className="mt-auto pt-4">
        <span className="font-display text-2xl font-extrabold text-accent">
          ${product.price.toFixed(2)}
        </span>
      </div>

      {/* Add to cart controls */}
      <div className="mt-3 flex items-center gap-2">
        <div className="flex items-center rounded-lg border border-border">
          <button
            onClick={() => setQty(Math.max(1, qty - 1))}
            className="flex h-8 w-8 items-center justify-center rounded-l-lg text-muted-foreground transition-colors hover:bg-muted"
          >
            <Minus size={14} />
          </button>
          <span className="flex h-8 w-8 items-center justify-center text-sm font-semibold text-foreground">
            {qty}
          </span>
          <button
            onClick={() => setQty(qty + 1)}
            className="flex h-8 w-8 items-center justify-center rounded-r-lg text-muted-foreground transition-colors hover:bg-muted"
          >
            <Plus size={14} />
          </button>
        </div>
        <button
          onClick={() => {
            onAddToCart(product, qty);
            setQty(1);
          }}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground transition-all hover:opacity-90 active:scale-[0.98]"
        >
          <ShoppingCart size={15} />
          Add
        </button>
      </div>
    </div>
  );
}
