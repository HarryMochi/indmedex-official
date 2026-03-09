import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { createClient } from "@supabase/supabase-js";

function loadDotEnv(filePath = ".env") {
  const abs = path.resolve(filePath);
  if (!fs.existsSync(abs)) {
    return;
  }

  const content = fs.readFileSync(abs, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) {
      continue;
    }

    const separator = line.indexOf("=");
    if (separator <= 0) {
      continue;
    }

    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (!key || process.env[key] !== undefined) {
      continue;
    }

    if ((value.startsWith("\"") && value.endsWith("\"")) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }

    process.env[key] = value;
  }
}

loadDotEnv();

const root = path.resolve("ui");
const localProductsPath = path.join(root, "data", "products.json");
const port = Number(process.env.UI_PORT ?? 4173);
const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

const supabase =
  supabaseUrl && supabaseServiceRoleKey
    ? createClient(supabaseUrl, supabaseServiceRoleKey, {
        auth: {
          persistSession: false,
          autoRefreshToken: false
        }
      })
    : null;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml"
};

function safeJoin(base, target) {
  const targetPath = path.normalize(path.join(base, target));
  if (!targetPath.startsWith(base)) {
    return null;
  }

  return targetPath;
}

function sendJson(res, status, payload) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(JSON.stringify(payload));
}

function toFinitePrice(input) {
  if (typeof input === "number" && Number.isFinite(input)) {
    return Number(input.toFixed(2));
  }

  if (typeof input === "string" && input.trim()) {
    const parsed = Number(input);
    if (Number.isFinite(parsed)) {
      return Number(parsed.toFixed(2));
    }
  }

  return null;
}

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function readLocalProducts() {
  const raw = fs.readFileSync(localProductsPath, "utf8");
  const payload = JSON.parse(raw);
  const rows = Array.isArray(payload.products) ? payload.products : [];

  return rows.map((item, index) => ({
    id: index + 1,
    externalId: String(item.id ?? `local-${index + 1}`),
    name: String(item.name ?? "Unnamed product"),
    slug: String(item.slug ?? slugify(item.name ?? `product-${index + 1}`)),
    category: String(item.category ?? "General"),
    price: toFinitePrice(item.price),
    currency: String(item.currency ?? "USD"),
    inStock: item.inStock !== false,
    shortDescription: String(item.shortDescription ?? "")
  }));
}

function buildCategories(products) {
  const map = new Map();
  for (const product of products) {
    map.set(product.category, (map.get(product.category) ?? 0) + 1);
  }

  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

function parsePositiveInt(value, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }

  return Math.floor(parsed);
}

function applyPriceBand(products, priceBand) {
  if (!priceBand || priceBand === "all") {
    return products;
  }

  return products.filter((product) => {
    const price = product.price;
    if (priceBand === "under10") {
      return typeof price === "number" && price < 10;
    }
    if (priceBand === "10to30") {
      return typeof price === "number" && price >= 10 && price <= 30;
    }
    if (priceBand === "above30") {
      return typeof price === "number" && price > 30;
    }
    if (priceBand === "unknown") {
      return price === null;
    }

    return true;
  });
}

function applySort(products, sort) {
  const sorted = [...products];

  sorted.sort((a, b) => {
    if (sort === "name-desc") {
      return b.name.localeCompare(a.name);
    }

    if (sort === "price-asc") {
      return (a.price ?? Number.MAX_SAFE_INTEGER) - (b.price ?? Number.MAX_SAFE_INTEGER);
    }

    if (sort === "price-desc") {
      return (b.price ?? 0) - (a.price ?? 0);
    }

    return a.name.localeCompare(b.name);
  });

  return sorted;
}

function withPaging(products, page, perPage) {
  const start = (page - 1) * perPage;
  return products.slice(start, start + perPage);
}

async function getSupabaseProducts() {
  if (!supabase) {
    return null;
  }

  const { data: categoriesData, error: categoryError } = await supabase
    .from("categories")
    .select("id,name")
    .order("name", { ascending: true });

  if (categoryError) {
    throw categoryError;
  }

  const categoryMap = new Map((categoriesData ?? []).map((row) => [row.id, row.name]));

  const { data: productsData, error: productsError } = await supabase
    .from("products")
    .select("id,external_id,name,slug,category_id,price,currency,in_stock,short_description")
    .order("id", { ascending: true });

  if (productsError) {
    throw productsError;
  }

  return (productsData ?? []).map((row) => ({
    id: Number(row.id),
    externalId: String(row.external_id ?? `db-${row.id}`),
    name: String(row.name ?? "Unnamed product"),
    slug: String(row.slug ?? slugify(row.name ?? `product-${row.id}`)),
    category: String(categoryMap.get(row.category_id) ?? "General"),
    price: toFinitePrice(row.price),
    currency: String(row.currency ?? "USD"),
    inStock: row.in_stock !== false,
    shortDescription: String(row.short_description ?? "")
  }));
}

async function resolveProducts() {
  if (!supabase) {
    return {
      source: "local",
      products: readLocalProducts(),
      warning: "SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set. Using local JSON fallback."
    };
  }

  try {
    const dbProducts = await getSupabaseProducts();
    return {
      source: "supabase",
      products: dbProducts ?? []
    };
  } catch (error) {
    return {
      source: "local-fallback",
      products: readLocalProducts(),
      warning: `Supabase query failed, using local JSON fallback: ${String(error?.message ?? error)}`
    };
  }
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";

    req.on("data", (chunk) => {
      body += chunk;
      if (body.length > 1_000_000) {
        reject(new Error("Request body too large"));
        req.destroy();
      }
    });

    req.on("end", () => {
      if (!body) {
        resolve({});
        return;
      }

      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });

    req.on("error", reject);
  });
}

async function handleProducts(req, res, requestUrl) {
  const q = requestUrl.searchParams.get("q")?.trim().toLowerCase() ?? "";
  const category = requestUrl.searchParams.get("category")?.trim();
  const sort = requestUrl.searchParams.get("sort") ?? "name-asc";
  const priceBand = requestUrl.searchParams.get("priceBand") ?? "all";
  const page = parsePositiveInt(requestUrl.searchParams.get("page"), 1);
  const perPage = Math.min(parsePositiveInt(requestUrl.searchParams.get("perPage"), 24), 5000);

  const catalog = await resolveProducts();
  let products = catalog.products;

  if (q) {
    products = products.filter((product) =>
      product.name.toLowerCase().includes(q) || product.category.toLowerCase().includes(q)
    );
  }

  if (category && category !== "All") {
    products = products.filter((product) => product.category === category);
  }

  products = applyPriceBand(products, priceBand);
  products = applySort(products, sort);

  const total = products.length;
  const pagedProducts = withPaging(products, page, perPage);

  sendJson(res, 200, {
    source: catalog.source,
    warning: catalog.warning,
    total,
    page,
    perPage,
    products: pagedProducts
  });
}

async function handleCategories(_req, res) {
  const catalog = await resolveProducts();
  sendJson(res, 200, {
    source: catalog.source,
    warning: catalog.warning,
    categories: buildCategories(catalog.products)
  });
}

async function handleOrders(req, res) {
  if (!supabase) {
    sendJson(res, 503, {
      error: "Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    });
    return;
  }

  const body = await readJsonBody(req);
  const fullName = String(body.fullName ?? "").trim();
  const email = String(body.email ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const address = String(body.address ?? "").trim();
  const items = Array.isArray(body.items) ? body.items : [];

  let userId = null;
  const authHeader = req.headers.authorization;
  if (authHeader?.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (token) {
      const { data, error } = await supabase.auth.getUser(token);
      if (!error && data?.user?.id) {
        userId = data.user.id;
      }
    }
  }

  if (!fullName || !email || !address || items.length === 0) {
    sendJson(res, 400, {
      error: "fullName, email, address, and at least one cart item are required."
    });
    return;
  }

  const normalizedItems = items
    .map((item) => {
      const productId = Number(item.productId);
      const externalId = String(item.externalId ?? "").trim();
      const quantity = Number(item.quantity);

      if ((!Number.isFinite(productId) || productId <= 0) && !externalId) {
        return null;
      }

      if (!Number.isFinite(quantity) || quantity <= 0) {
        return null;
      }

      return {
        productId: Number.isFinite(productId) && productId > 0 ? Math.floor(productId) : null,
        externalId: externalId || null,
        quantity: Math.floor(quantity)
      };
    })
    .filter((item) => item !== null);

  if (normalizedItems.length === 0) {
    sendJson(res, 400, { error: "Cart items are invalid." });
    return;
  }

  const idList = [...new Set(normalizedItems.map((item) => item.productId).filter((id) => id !== null))];
  const externalIdList = [...new Set(normalizedItems.map((item) => item.externalId).filter((value) => value !== null))];

  let dbProducts = [];

  if (idList.length > 0) {
    const { data, error } = await supabase
      .from("products")
      .select("id,external_id,price")
      .in("id", idList);

    if (error) {
      sendJson(res, 500, { error: `Failed loading products by ID: ${error.message}` });
      return;
    }

    dbProducts = dbProducts.concat(data ?? []);
  }

  if (externalIdList.length > 0) {
    const { data, error } = await supabase
      .from("products")
      .select("id,external_id,price")
      .in("external_id", externalIdList);

    if (error) {
      sendJson(res, 500, { error: `Failed loading products by external_id: ${error.message}` });
      return;
    }

    dbProducts = dbProducts.concat(data ?? []);
  }

  const byId = new Map(dbProducts.map((row) => [Number(row.id), row]));
  const byExternalId = new Map(dbProducts.map((row) => [String(row.external_id ?? ""), row]));

  const orderItems = [];
  for (const item of normalizedItems) {
    const row = item.productId !== null ? byId.get(item.productId) : byExternalId.get(item.externalId);

    if (!row) {
      sendJson(res, 400, {
        error: `Product not found for cart item (${item.productId ?? item.externalId}).`
      });
      return;
    }

    const unitPrice = toFinitePrice(row.price);
    if (unitPrice === null) {
      sendJson(res, 400, {
        error: `Product ${row.id} has no valid price.`
      });
      return;
    }

    orderItems.push({
      product_id: Number(row.id),
      quantity: item.quantity,
      unit_price: unitPrice
    });
  }

  const subtotal = Number(
    orderItems.reduce((sum, item) => sum + item.unit_price * item.quantity, 0).toFixed(2)
  );

  const { data: insertedOrder, error: orderError } = await supabase
    .from("orders")
    .insert({
      full_name: fullName,
      email,
      phone: phone || null,
      address,
      status: "pending",
      subtotal,
      total: subtotal,
      user_id: userId
    })
    .select("id,status,total")
    .single();

  if (orderError || !insertedOrder) {
    sendJson(res, 500, { error: `Failed creating order: ${orderError?.message ?? "Unknown error"}` });
    return;
  }

  const itemsPayload = orderItems.map((item) => ({
    order_id: insertedOrder.id,
    product_id: item.product_id,
    quantity: item.quantity,
    unit_price: item.unit_price
  }));

  const { error: itemsError } = await supabase.from("order_items").insert(itemsPayload);

  if (itemsError) {
    sendJson(res, 500, { error: `Failed creating order items: ${itemsError.message}` });
    return;
  }

  sendJson(res, 201, {
    orderId: insertedOrder.id,
    status: insertedOrder.status,
    total: insertedOrder.total
  });
}

async function handleApiRequest(req, res, requestUrl) {
  if (req.method === "GET" && requestUrl.pathname === "/api/health") {
    sendJson(res, 200, {
      ok: true,
      supabaseConfigured: Boolean(supabase),
      publicAuthConfigured: Boolean(supabaseUrl && supabaseAnonKey)
    });
    return;
  }

  if (req.method === "GET" && requestUrl.pathname === "/api/public-config") {
    sendJson(res, 200, {
      supabaseUrl: supabaseUrl ?? null,
      supabaseAnonKey: supabaseAnonKey ?? null
    });
    return;
  }

  if (req.method === "GET" && requestUrl.pathname === "/api/products") {
    await handleProducts(req, res, requestUrl);
    return;
  }

  if (req.method === "GET" && requestUrl.pathname === "/api/categories") {
    await handleCategories(req, res);
    return;
  }

  if (req.method === "POST" && requestUrl.pathname === "/api/orders") {
    await handleOrders(req, res);
    return;
  }

  sendJson(res, 404, { error: "API route not found" });
}

async function handleRequest(req, res) {
  const host = req.headers.host ?? `localhost:${port}`;
  const requestUrl = new URL(req.url ?? "/", `http://${host}`);

  if (requestUrl.pathname.startsWith("/api/")) {
    await handleApiRequest(req, res, requestUrl);
    return;
  }

  const routePath = requestUrl.pathname === "/" ? "index.html" : requestUrl.pathname.replace(/^\/+/, "");
  const fullPath = safeJoin(root, routePath);

  if (!fullPath) {
    res.statusCode = 403;
    res.end("Forbidden");
    return;
  }

  try {
    const content = await fs.promises.readFile(fullPath);
    const ext = path.extname(fullPath).toLowerCase();
    res.setHeader("Content-Type", mimeTypes[ext] ?? "application/octet-stream");
    res.end(content);
  } catch {
    res.statusCode = 404;
    res.end("Not found");
  }
}

export async function handler(req, res) {
  res.setHeader("x-indmedex-handler", "ui-server");
  try {
    await handleRequest(req, res);
  } catch (error) {
    sendJson(res, 500, {
      error: `Server error: ${String(error?.message ?? error)}`
    });
  }
}

export function createUiServer() {
  return http.createServer((req, res) => {
    handler(req, res);
  });
}

function isDirectExecution() {
  if (!process.argv[1]) {
    return false;
  }

  return import.meta.url === pathToFileURL(process.argv[1]).href;
}

if (isDirectExecution()) {
  const server = createUiServer();
  server.listen(port, () => {
    if (supabase) {
      console.log(`UI server running at http://localhost:${port} (Supabase connected)`);
    } else {
      console.log(`UI server running at http://localhost:${port} (local JSON fallback)`);
    }
  });
}
