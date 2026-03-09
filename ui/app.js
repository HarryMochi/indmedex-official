import { getStoredSession } from "./auth-client.js";

const CART_STORAGE_KEY = "indmedex_cart_v1";

const state = {
  products: [],
  filtered: [],
  categories: [],
  selectedCategory: "All",
  query: "",
  sort: "name-asc",
  priceBand: "all",
  page: 1,
  perPage: 12,
  cart: new Map()
};

const refs = {
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  priceBandSelect: document.getElementById("priceBandSelect"),
  categoryFilters: document.getElementById("categoryFilters"),
  resultsTitle: document.getElementById("resultsTitle"),
  resultMeta: document.getElementById("resultMeta"),
  productGrid: document.getElementById("productGrid"),
  prevPageBtn: document.getElementById("prevPageBtn"),
  nextPageBtn: document.getElementById("nextPageBtn"),
  pageStatus: document.getElementById("pageStatus"),
  clearFiltersBtn: document.getElementById("clearFiltersBtn"),
  categoriesTabLink: document.getElementById("categoriesTabLink"),
  openCategoriesBtn: document.getElementById("openCategoriesBtn"),
  categoriesTabLinkMirror: document.getElementById("categoriesTabLinkMirror"),
  categoriesDropdown: document.getElementById("categoriesDropdown"),
  navCategoriesList: document.getElementById("navCategoriesList"),
  cartCount: document.getElementById("cartCount"),
  cartTotal: document.getElementById("cartTotal"),
  cartItems: document.getElementById("cartItems"),
  cartToggleBtn: document.getElementById("cartToggleBtn"),
  closeCartBtn: document.getElementById("closeCartBtn"),
  cartBackdrop: document.getElementById("cartBackdrop"),
  cartDrawer: document.getElementById("cartDrawer"),
  cartCheckoutBtn: document.getElementById("cartCheckoutBtn"),
  productDialog: document.getElementById("productDialog"),
  dialogContent: document.getElementById("dialogContent"),
  productCardTemplate: document.getElementById("productCardTemplate")
};

function formatPrice(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return "Price on request";
  }

  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2
  }).format(value);
}

function extractPack(name) {
  const packMatch = name.match(/(\d+(?:\.\d+)?\s?(?:mg|mcg|g|ml)(?:\s*\/\s*\d+\s?(?:tab|tabs|tablet|tablets|cap|caps|capsule|capsules|ml))?)/i);
  if (packMatch?.[1]) {
    return packMatch[1].replace(/\s+/g, "");
  }

  const slashMatch = name.match(/(\d+\s?(?:tab|tabs|tablet|tablets|cap|caps|capsule|capsules))/i);
  if (slashMatch?.[1]) {
    return slashMatch[1].replace(/\s+/g, "");
  }

  return "Standard pack";
}

function serializeCart() {
  return [...state.cart.values()].map((line) => ({
    id: line.id,
    productId: line.productId ?? null,
    externalId: line.externalId ?? null,
    name: line.name,
    category: line.category,
    price: line.price,
    currency: line.currency ?? "USD",
    quantity: line.quantity
  }));
}

function persistCart() {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(serializeCart()));
  } catch (error) {
    console.warn("Failed to persist cart", error);
  }
}

function hydrateCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return;
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return;
    }

    parsed.forEach((line) => {
      if (!line || typeof line !== "object") {
        return;
      }

      const productId = Number(line.productId ?? line.id);
      const normalizedProductId = Number.isFinite(productId) ? Math.floor(productId) : null;
      const id = String(line.id ?? normalizedProductId ?? "").trim();
      if (!id && normalizedProductId === null) {
        return;
      }

      state.cart.set(id, {
        id,
        productId: normalizedProductId,
        externalId: String(line.externalId ?? "").trim() || null,
        name: String(line.name ?? "Unnamed"),
        category: String(line.category ?? "General"),
        price: typeof line.price === "number" ? line.price : null,
        currency: String(line.currency ?? "USD"),
        quantity: Math.max(1, Number(line.quantity ?? 1))
      });
    });
  } catch {
    // Ignore invalid storage payloads.
  }
}

function matchesPriceBand(product) {
  const price = product.price;

  switch (state.priceBand) {
    case "under10":
      return typeof price === "number" && price < 10;
    case "10to30":
      return typeof price === "number" && price >= 10 && price <= 30;
    case "above30":
      return typeof price === "number" && price > 30;
    case "unknown":
      return price === null;
    default:
      return true;
  }
}

function sortProducts(products) {
  products.sort((a, b) => {
    if (state.sort === "name-asc") {
      return a.name.localeCompare(b.name);
    }

    if (state.sort === "name-desc") {
      return b.name.localeCompare(a.name);
    }

    if (state.sort === "price-asc") {
      return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
    }

    return (b.price ?? 0) - (a.price ?? 0);
  });
}

function filterProducts() {
  const query = state.query.trim().toLowerCase();

  state.filtered = state.products.filter((product) => {
    const matchesQuery =
      !query ||
      product.name.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query);

    const matchesCategory = state.selectedCategory === "All" || product.category === state.selectedCategory;

    return matchesQuery && matchesCategory && matchesPriceBand(product);
  });

  sortProducts(state.filtered);

  const maxPage = Math.max(1, Math.ceil(state.filtered.length / state.perPage));
  if (state.page > maxPage) {
    state.page = maxPage;
  }
}

function applyCategoryFilter(categoryName) {
  state.selectedCategory = categoryName;
  state.page = 1;
  runRender();
}

function openCategoriesDropdown() {
  refs.categoriesDropdown.hidden = false;
  refs.categoriesTabLink.setAttribute("aria-expanded", "true");
}

function closeCategoriesDropdown() {
  refs.categoriesDropdown.hidden = true;
  refs.categoriesTabLink.setAttribute("aria-expanded", "false");
}

function renderNavCategories() {
  refs.navCategoriesList.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = "nav-category-btn";
  allBtn.textContent = "All";
  allBtn.addEventListener("click", () => {
    applyCategoryFilter("All");
    closeCategoriesDropdown();
  });
  refs.navCategoriesList.append(allBtn);

  state.categories.forEach((entry) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "nav-category-btn";
    btn.textContent = entry.name;
    btn.addEventListener("click", () => {
      applyCategoryFilter(entry.name);
      closeCategoriesDropdown();
    });
    refs.navCategoriesList.append(btn);
  });
}

function renderCategories() {
  refs.categoryFilters.innerHTML = "";

  const allBtn = document.createElement("button");
  allBtn.type = "button";
  allBtn.className = `category-item ${state.selectedCategory === "All" ? "active" : ""}`;
  allBtn.textContent = "All";
  allBtn.addEventListener("click", () => applyCategoryFilter("All"));
  refs.categoryFilters.append(allBtn);

  state.categories.forEach((entry) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `category-item ${state.selectedCategory === entry.name ? "active" : ""}`;
    btn.textContent = entry.name;
    btn.title = `${entry.name} (${entry.count})`;
    btn.addEventListener("click", () => applyCategoryFilter(entry.name));
    refs.categoryFilters.append(btn);
  });
}

function renderProducts() {
  const start = (state.page - 1) * state.perPage;
  const pageItems = state.filtered.slice(start, start + state.perPage);

  refs.productGrid.innerHTML = "";

  if (pageItems.length === 0) {
    refs.productGrid.innerHTML = "<p class='empty-note'>No products matched your filters.</p>";
    refs.resultsTitle.textContent = "Products";
    refs.resultMeta.textContent = "0 products";
    refs.pageStatus.textContent = "Page 1 of 1";
    refs.prevPageBtn.disabled = true;
    refs.nextPageBtn.disabled = true;
    return;
  }

  pageItems.forEach((product) => {
    const fragment = refs.productCardTemplate.content.cloneNode(true);

    fragment.querySelector(".product-name").textContent = product.name;
    fragment.querySelector(".product-category").textContent = product.category;
    fragment.querySelector(".product-price").textContent = formatPrice(product.price);
    fragment.querySelector(".product-pack").textContent = extractPack(product.name);

    fragment.querySelector(".details-btn").addEventListener("click", () => openDetails(product));
    fragment.querySelector(".add-btn").addEventListener("click", () => addToCart(product));

    refs.productGrid.append(fragment);
  });

  const maxPage = Math.max(1, Math.ceil(state.filtered.length / state.perPage));
  refs.resultsTitle.textContent = "Products";
  refs.resultMeta.textContent = `${state.filtered.length} results from ${state.products.length} products`;
  refs.pageStatus.textContent = `Page ${state.page} of ${maxPage}`;
  refs.prevPageBtn.disabled = state.page === 1;
  refs.nextPageBtn.disabled = state.page === maxPage;
}

function calculateCartTotal() {
  return [...state.cart.values()].reduce((total, line) => {
    if (typeof line.price !== "number") {
      return total;
    }

    return total + line.price * line.quantity;
  }, 0);
}

function renderCart() {
  const lines = [...state.cart.values()];
  const itemCount = lines.reduce((acc, line) => acc + line.quantity, 0);

  refs.cartCount.textContent = String(itemCount);
  refs.cartTotal.textContent = formatPrice(calculateCartTotal());

  refs.cartItems.innerHTML = "";
  if (lines.length === 0) {
    refs.cartItems.innerHTML = "<p class='empty-note'>Your cart is empty.</p>";
    persistCart();
    return;
  }

  lines.forEach((line) => {
    const card = document.createElement("article");
    card.className = "cart-item";
    card.innerHTML = `
      <h3 class="cart-item-name">${line.name}</h3>
      <p class="cart-item-meta">${line.category}</p>
      <p class="cart-item-price">${formatPrice(line.price)} x ${line.quantity}</p>
      <div class="cart-item-controls">
        <button class="secondary-btn" type="button" data-action="decrease">-1</button>
        <button class="secondary-btn" type="button" data-action="remove">Remove</button>
        <button class="secondary-btn" type="button" data-action="increase">+1</button>
      </div>
    `;

    card.querySelector('[data-action="decrease"]').addEventListener("click", () => updateCart(line.id, -1));
    card.querySelector('[data-action="increase"]').addEventListener("click", () => updateCart(line.id, 1));
    card.querySelector('[data-action="remove"]').addEventListener("click", () => {
      state.cart.delete(line.id);
      runRender();
    });

    refs.cartItems.append(card);
  });

  persistCart();
}

function openDetails(product) {
  refs.dialogContent.innerHTML = `
    <h3 class="dialog-title">${product.name}</h3>
    <p class="dialog-meta">Category: ${product.category}</p>
    <p class="dialog-meta">Product ID: ${product.id}</p>
    <p class="dialog-price"><strong>${formatPrice(product.price)}</strong></p>
    <p class="dialog-description">${product.shortDescription ?? "No description available."}</p>
    <ul class="dialog-notes">
      <li>Image intentionally omitted for this UI build</li>
      <li>Inventory and order processing backend pending</li>
      <li>Payment gateway integration pending</li>
    </ul>
  `;

  refs.productDialog.showModal();
}

function openCart() {
  refs.cartDrawer.classList.add("open");
  refs.cartBackdrop.classList.add("open");
  refs.cartDrawer.setAttribute("aria-hidden", "false");
  refs.cartBackdrop.setAttribute("aria-hidden", "false");
  document.body.classList.add("cart-open");
}

function closeCart() {
  refs.cartDrawer.classList.remove("open");
  refs.cartBackdrop.classList.remove("open");
  refs.cartDrawer.setAttribute("aria-hidden", "true");
  refs.cartBackdrop.setAttribute("aria-hidden", "true");
  document.body.classList.remove("cart-open");
}

function goToCheckoutPage() {
  persistCart();
  closeCart();

  const session = getStoredSession();
  if (!session?.accessToken) {
    window.location.href = "./signup.html?redirect=checkout";
    return;
  }

  window.location.href = "./checkout.html";
}

function addToCart(product) {
  const cartKey = String(product.id);
  const existing = state.cart.get(cartKey);
  if (existing) {
    existing.quantity += 1;
  } else {
    state.cart.set(cartKey, {
      ...product,
      id: cartKey,
      productId: Number.isFinite(Number(product.id)) ? Number(product.id) : null,
      externalId: product.externalId ?? null,
      quantity: 1
    });
  }

  renderCart();
  openCart();
}

function updateCart(productId, delta) {
  const line = state.cart.get(productId);
  if (!line) {
    return;
  }

  line.quantity += delta;
  if (line.quantity <= 0) {
    state.cart.delete(productId);
  }

  runRender();
}

function buildCategoryList(products) {
  const map = new Map();
  products.forEach((product) => {
    map.set(product.category, (map.get(product.category) ?? 0) + 1);
  });

  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function bindEvents() {
  refs.searchInput.addEventListener("input", (event) => {
    state.query = event.target.value;
    state.page = 1;
    runRender();
  });

  refs.sortSelect.addEventListener("change", (event) => {
    state.sort = event.target.value;
    state.page = 1;
    runRender();
  });

  refs.priceBandSelect.addEventListener("change", (event) => {
    state.priceBand = event.target.value;
    state.page = 1;
    runRender();
  });

  refs.clearFiltersBtn.addEventListener("click", () => {
    state.query = "";
    state.selectedCategory = "All";
    state.sort = "name-asc";
    state.priceBand = "all";
    state.page = 1;

    refs.searchInput.value = "";
    refs.sortSelect.value = "name-asc";
    refs.priceBandSelect.value = "all";

    runRender();
  });

  refs.categoriesTabLink.addEventListener("click", (event) => {
    event.preventDefault();

    if (refs.categoriesDropdown.hidden) {
      openCategoriesDropdown();
    } else {
      closeCategoriesDropdown();
    }
  });

  refs.openCategoriesBtn?.addEventListener("click", () => {
    refs.categoriesTabLink.click();
  });

  refs.categoriesTabLinkMirror?.addEventListener("click", () => {
    refs.categoriesTabLink.click();
  });

  document.addEventListener("click", (event) => {
    if (refs.categoriesDropdown.hidden) {
      return;
    }

    const target = event.target;
    if (!(target instanceof Node)) {
      return;
    }

    const clickedInsideDropdown = refs.categoriesDropdown.contains(target);
    const clickedTabLink = refs.categoriesTabLink.contains(target);
    if (!clickedInsideDropdown && !clickedTabLink) {
      closeCategoriesDropdown();
    }
  });

  refs.prevPageBtn.addEventListener("click", () => {
    state.page = Math.max(1, state.page - 1);
    renderProducts();
  });

  refs.nextPageBtn.addEventListener("click", () => {
    const maxPage = Math.max(1, Math.ceil(state.filtered.length / state.perPage));
    state.page = Math.min(maxPage, state.page + 1);
    renderProducts();
  });

  refs.cartToggleBtn.addEventListener("click", openCart);
  refs.closeCartBtn.addEventListener("click", closeCart);
  refs.cartBackdrop.addEventListener("click", closeCart);

  refs.cartCheckoutBtn.addEventListener("click", goToCheckoutPage);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (refs.cartDrawer.classList.contains("open")) {
        closeCart();
      }
      if (!refs.categoriesDropdown.hidden) {
        closeCategoriesDropdown();
      }
    }
  });
}

function runRender() {
  filterProducts();
  renderCategories();
  renderProducts();
  renderCart();
}

function parsePrice(value) {
  if (typeof value === "number" && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

function normalizeProduct(raw, index) {
  const numericId = Number(raw.id);
  const resolvedId = Number.isFinite(numericId) && numericId > 0 ? Math.floor(numericId) : index + 1;

  return {
    id: resolvedId,
    externalId: String(raw.externalId ?? raw.external_id ?? raw.id ?? `local-${index + 1}`),
    name: String(raw.name ?? "Unnamed product"),
    category: String(raw.category ?? "General"),
    price: parsePrice(raw.price),
    currency: String(raw.currency ?? "USD"),
    shortDescription: String(raw.shortDescription ?? raw.short_description ?? "")
  };
}

async function loadProducts() {
  try {
    const response = await fetch("./api/products?page=1&perPage=5000");
    if (response.ok) {
      const payload = await response.json();
      if (Array.isArray(payload.products)) {
        return payload.products.map(normalizeProduct);
      }
    }
  } catch {
    // Fallback below.
  }

  const fallback = await fetch("./data/products.json");
  if (!fallback.ok) {
    throw new Error(`Failed to load products: ${fallback.status}`);
  }

  const payload = await fallback.json();
  const rows = Array.isArray(payload.products) ? payload.products : [];
  return rows.map(normalizeProduct);
}

async function bootstrap() {
  try {
    hydrateCart();
    bindEvents();
    state.products = await loadProducts();
    state.categories = buildCategoryList(state.products);
    renderNavCategories();
    runRender();
  } catch (error) {
    console.error(error);
    refs.productGrid.innerHTML = `<p>Failed to load products: ${String(error)}</p>`;
  }
}

bootstrap();
