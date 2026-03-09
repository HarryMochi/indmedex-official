import { getStoredSession } from "./auth-client.js";

const CART_STORAGE_KEY = "indmedex_cart_v1";
const CHECKOUT_SIGNUP_PATH = "./signup.html?redirect=checkout";

const refs = {
  checkoutItems: document.getElementById("checkoutItems"),
  checkoutItemCount: document.getElementById("checkoutItemCount"),
  checkoutSubtotal: document.getElementById("checkoutSubtotal"),
  checkoutGrandTotal: document.getElementById("checkoutGrandTotal"),
  fullNameInput: document.getElementById("fullNameInput"),
  emailInput: document.getElementById("emailInput"),
  phoneInput: document.getElementById("phoneInput"),
  addressInput: document.getElementById("addressInput"),
  checkoutStatus: document.getElementById("checkoutStatus"),
  placeOrderBtn: document.getElementById("placeOrderBtn"),
  clearCartBtn: document.getElementById("clearCartBtn")
};

const state = {
  cart: []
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

function setStatus(message, isError = false) {
  refs.checkoutStatus.textContent = message;
  refs.checkoutStatus.style.color = isError ? "#a33140" : "#5f6674";
}

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .map((line) => {
        const productId = Number(line.productId ?? line.id);

        return {
          id: String(line.id ?? ""),
          productId: Number.isFinite(productId) ? Math.floor(productId) : null,
          externalId: String(line.externalId ?? "").trim() || null,
          name: String(line.name ?? "Unnamed"),
          category: String(line.category ?? "General"),
          price: typeof line.price === "number" ? line.price : null,
          quantity: Math.max(1, Number(line.quantity ?? 1))
        };
      })
      .filter((line) => line.id);
  } catch {
    return [];
  }
}

function calculateTotal(items) {
  return items.reduce((sum, item) => {
    if (typeof item.price !== "number") {
      return sum;
    }

    return sum + item.price * item.quantity;
  }, 0);
}

function isFormValid() {
  const fullName = refs.fullNameInput.value.trim();
  const email = refs.emailInput.value.trim();
  const address = refs.addressInput.value.trim();
  return Boolean(fullName && email && address && state.cart.length > 0);
}

function syncActionState() {
  refs.placeOrderBtn.disabled = !isFormValid();
  refs.clearCartBtn.disabled = state.cart.length === 0;
}

function render() {
  state.cart = loadCart();

  const quantity = state.cart.reduce((sum, item) => sum + item.quantity, 0);
  const total = calculateTotal(state.cart);

  refs.checkoutItemCount.textContent = `${quantity} item${quantity === 1 ? "" : "s"}`;
  refs.checkoutSubtotal.textContent = formatPrice(total);
  refs.checkoutGrandTotal.textContent = formatPrice(total);

  refs.checkoutItems.innerHTML = "";

  if (state.cart.length === 0) {
    refs.checkoutItems.innerHTML = "<p style='margin:0; color:#6e7482;'>Your cart is empty. Add products from the store first.</p>";
    syncActionState();
    return;
  }

  state.cart.forEach((item) => {
    const el = document.createElement("article");
    el.className = "checkout-item";
    el.innerHTML = `
      <strong>${item.name}</strong>
      <p style="margin:4px 0 0; color:#6e7482;">${item.category}</p>
      <div class="checkout-line" style="margin-top:8px;">
        <span>${item.quantity} x ${formatPrice(item.price)}</span>
        <strong>${formatPrice(typeof item.price === "number" ? item.price * item.quantity : null)}</strong>
      </div>
    `;

    refs.checkoutItems.append(el);
  });

  syncActionState();
}

async function placeOrder() {
  const session = getStoredSession();
  if (!session?.accessToken) {
    window.location.href = CHECKOUT_SIGNUP_PATH;
    return;
  }

  if (!isFormValid()) {
    setStatus("Please provide full name, email, and address.", true);
    return;
  }

  const payload = {
    fullName: refs.fullNameInput.value.trim(),
    email: refs.emailInput.value.trim(),
    phone: refs.phoneInput.value.trim(),
    address: refs.addressInput.value.trim(),
    items: state.cart.map((item) => ({
      productId: item.productId,
      externalId: item.externalId,
      quantity: item.quantity
    }))
  };

  refs.placeOrderBtn.disabled = true;
  setStatus("Submitting order...");

  try {
    const headers = {
      "Content-Type": "application/json"
    };
    headers.Authorization = `Bearer ${session.accessToken}`;

    const response = await fetch("./api/orders", {
      method: "POST",
      headers,
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error ?? `Request failed with status ${response.status}`);
    }

    localStorage.removeItem(CART_STORAGE_KEY);
    render();
    setStatus(`Order #${data.orderId} created successfully. Status: ${data.status}.`);
  } catch (error) {
    setStatus(String(error.message ?? error), true);
  } finally {
    syncActionState();
  }
}

function bindEvents() {
  refs.clearCartBtn.addEventListener("click", () => {
    localStorage.removeItem(CART_STORAGE_KEY);
    render();
    setStatus("Cart cleared.");
  });

  refs.placeOrderBtn.addEventListener("click", placeOrder);

  [refs.fullNameInput, refs.emailInput, refs.phoneInput, refs.addressInput].forEach((field) => {
    field.addEventListener("input", () => {
      syncActionState();
    });
  });
}

if (!getStoredSession()?.accessToken) {
  window.location.replace(CHECKOUT_SIGNUP_PATH);
} else {
  bindEvents();
  render();
  setStatus("Ready to place order.");
}
