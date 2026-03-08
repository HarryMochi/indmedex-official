import { useState, useMemo, useCallback } from "react";
import { products, subcategories, Product } from "@/data/products";
import ProductCard from "@/components/ProductCard";
import CartSidebar, { CartItem } from "@/components/CartSidebar";
import StoreHeader from "@/components/StoreHeader";
import CategoryFilter from "@/components/CategoryFilter";
import { ArrowUpDown } from "lucide-react";

type SortOption = "name" | "price-asc" | "price-desc";

const Index = () => {
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [sort, setSort] = useState<SortOption>("name");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    const lowerSearch = search.toLowerCase();
    products.forEach((p) => {
      if (
        lowerSearch &&
        !p.name.toLowerCase().includes(lowerSearch) &&
        !p.genericName.toLowerCase().includes(lowerSearch) &&
        !p.subcategory.toLowerCase().includes(lowerSearch) &&
        !p.dosage.toLowerCase().includes(lowerSearch)
      )
        return;
      counts[p.subcategory] = (counts[p.subcategory] || 0) + 1;
    });
    return counts;
  }, [search]);

  const filtered = useMemo(() => {
    const lowerSearch = search.toLowerCase();
    let result = products.filter((p) => {
      if (selectedCategory && p.subcategory !== selectedCategory) return false;
      if (
        lowerSearch &&
        !p.name.toLowerCase().includes(lowerSearch) &&
        !p.genericName.toLowerCase().includes(lowerSearch) &&
        !p.subcategory.toLowerCase().includes(lowerSearch) &&
        !p.dosage.toLowerCase().includes(lowerSearch)
      )
        return false;
      return true;
    });
    if (sort === "name") result.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "price-asc") result.sort((a, b) => a.price - b.price);
    else result.sort((a, b) => b.price - a.price);
    return result;
  }, [search, selectedCategory, sort]);

  const addToCart = useCallback((product: Product, qty: number) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, qty: i.qty + qty } : i
        );
      }
      return [...prev, { product, qty }];
    });
  }, []);

  const updateQty = useCallback((productId: number, qty: number) => {
    setCart((prev) => prev.map((i) => (i.product.id === productId ? { ...i, qty } : i)));
  }, []);

  const removeItem = useCallback((productId: number) => {
    setCart((prev) => prev.filter((i) => i.product.id !== productId));
  }, []);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  return (
    <div className="min-h-screen bg-background">
      <StoreHeader
        search={search}
        onSearchChange={setSearch}
        cartCount={cartCount}
        onCartOpen={() => setCartOpen(true)}
      />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        {/* Filters bar */}
        <div className="mb-6 space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="font-display text-2xl font-extrabold text-foreground">
              Products
              <span className="ml-2 text-base font-medium text-muted-foreground">
                ({filtered.length})
              </span>
            </h1>
            <div className="flex items-center gap-2">
              <ArrowUpDown size={14} className="text-muted-foreground" />
              <select
                value={sort}
                onChange={(e) => setSort(e.target.value as SortOption)}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-medium text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20"
              >
                <option value="name">Name A–Z</option>
                <option value="price-asc">Price: Low → High</option>
                <option value="price-desc">Price: High → Low</option>
              </select>
            </div>
          </div>
          <CategoryFilter
            categories={subcategories}
            selected={selectedCategory}
            onSelect={setSelectedCategory}
            counts={categoryCounts}
          />
        </div>

        {/* Products grid */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
            <p className="text-lg font-medium">No products found</p>
            <p className="mt-1 text-sm">Try adjusting your search or filters</p>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} onAddToCart={addToCart} />
            ))}
          </div>
        )}
      </main>

      <CartSidebar
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={updateQty}
        onRemove={removeItem}
        onClear={() => setCart([])}
      />
    </div>
  );
};

export default Index;
