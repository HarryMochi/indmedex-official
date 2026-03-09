import fs from "node:fs";
import path from "node:path";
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

const sourcePath = process.argv[2] ?? "ui/data/products.json";
const supabaseUrl = process.env.SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false
  }
});

function slugify(text) {
  return String(text)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

function uniqueSlug(baseSlug, counts) {
  const base = baseSlug || "product";
  const current = counts.get(base) ?? 0;
  counts.set(base, current + 1);
  if (current === 0) {
    return base;
  }

  return `${base}-${current + 1}`;
}

function chunk(items, size) {
  const output = [];
  for (let i = 0; i < items.length; i += size) {
    output.push(items.slice(i, i + size));
  }

  return output;
}

function parseSourceProducts(filePath) {
  const abs = path.resolve(filePath);
  const raw = fs.readFileSync(abs, "utf8");
  const payload = JSON.parse(raw);
  const rows = Array.isArray(payload.products) ? payload.products : [];

  return rows.map((row, index) => ({
    externalId: String(row.id ?? `local-${index + 1}`),
    name: String(row.name ?? "Unnamed product").trim(),
    category: String(row.category ?? "General").trim() || "General",
    price: typeof row.price === "number" && Number.isFinite(row.price) ? Number(row.price.toFixed(2)) : null,
    currency: String(row.currency ?? "USD").trim() || "USD",
    inStock: row.inStock !== false,
    shortDescription: String(row.shortDescription ?? "").trim()
  }));
}

async function upsertCategories(sourceProducts) {
  const categoryNames = [...new Set(sourceProducts.map((product) => product.category))];
  const slugCounts = new Map();

  const categoryRows = categoryNames.map((name) => ({
    name,
    slug: uniqueSlug(slugify(name), slugCounts)
  }));

  if (categoryRows.length > 0) {
    const { error } = await supabase
      .from("categories")
      .upsert(categoryRows, { onConflict: "name" });

    if (error) {
      throw new Error(`Failed upserting categories: ${error.message}`);
    }
  }

  const { data, error } = await supabase.from("categories").select("id,name");
  if (error) {
    throw new Error(`Failed loading categories: ${error.message}`);
  }

  return new Map((data ?? []).map((row) => [row.name, row.id]));
}

async function upsertProducts(sourceProducts, categoryIdByName) {
  const slugCounts = new Map();

  const productRows = sourceProducts.map((product) => ({
    external_id: product.externalId,
    name: product.name,
    slug: uniqueSlug(slugify(product.name), slugCounts),
    category_id: categoryIdByName.get(product.category) ?? null,
    price: product.price,
    currency: product.currency,
    in_stock: product.inStock,
    short_description: product.shortDescription || null
  }));

  for (const batch of chunk(productRows, 400)) {
    const { error } = await supabase
      .from("products")
      .upsert(batch, { onConflict: "external_id" });

    if (error) {
      throw new Error(`Failed upserting products: ${error.message}`);
    }
  }

  return productRows.length;
}

async function main() {
  const products = parseSourceProducts(sourcePath);
  if (products.length === 0) {
    console.log("No products found in source JSON.");
    return;
  }

  console.log(`Loaded ${products.length} products from ${sourcePath}`);

  const categoryIdByName = await upsertCategories(products);
  console.log(`Upserted ${categoryIdByName.size} categories`);

  const productCount = await upsertProducts(products, categoryIdByName);
  console.log(`Upserted ${productCount} products`);
}

main().catch((error) => {
  console.error(error.message ?? error);
  process.exit(1);
});
