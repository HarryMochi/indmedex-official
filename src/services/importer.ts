import { randomUUID } from "node:crypto";
import { parse } from "csv-parse/sync";
import XLSX from "xlsx";
import { assignCategory, deriveBrand } from "./category.js";
import { generateSku, normalizeName, parsePrice, slugify } from "../utils/normalize.js";
import type { ImportError, ImportJob, ProductDraft } from "../types.js";

export interface ImportMapping {
  nameField?: string;
  priceField?: string;
  currency?: string;
}

interface RawRow {
  [key: string]: unknown;
}

function parseBuffer(fileName: string, buffer: Buffer): RawRow[] {
  const extension = fileName.split(".").pop()?.toLowerCase();

  if (extension === "xlsx" || extension === "xls") {
    const workbook = XLSX.read(buffer, { type: "buffer" });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      return [];
    }

    const sheet = workbook.Sheets[firstSheetName];
    return XLSX.utils.sheet_to_json<RawRow>(sheet, { raw: false, defval: "" });
  }

  const text = buffer.toString("utf8");
  return parse(text, {
    columns: true,
    skip_empty_lines: true,
    trim: true
  }) as RawRow[];
}

export function importCatalog(fileName: string, buffer: Buffer, mapping?: ImportMapping): ImportJob {
  const rows = parseBuffer(fileName, buffer);

  const nameField = mapping?.nameField ?? "name";
  const priceField = mapping?.priceField ?? "price";
  const currency = mapping?.currency ?? "USD";

  const errors: ImportError[] = [];
  const products: ProductDraft[] = [];
  const seenNormalizedNames = new Set<string>();

  rows.forEach((row, index) => {
    const rowNumber = index + 2;
    const sourceName = String(row[nameField] ?? "").trim();

    if (!sourceName) {
      errors.push({ row: rowNumber, code: "missing_name", message: "Missing product name." });
      return;
    }

    const normalizedName = normalizeName(sourceName);
    if (!normalizedName) {
      errors.push({ row: rowNumber, code: "missing_name", message: "Invalid product name." });
      return;
    }

    if (seenNormalizedNames.has(normalizedName)) {
      errors.push({ row: rowNumber, code: "duplicate_name", message: `Duplicate by normalized name: ${normalizedName}` });
      return;
    }

    const parsedPrice = parsePrice(row[priceField]);
    if (parsedPrice === null) {
      errors.push({ row: rowNumber, code: "price_parse_error", message: `Could not parse price: ${row[priceField]}` });
      return;
    }

    seenNormalizedNames.add(normalizedName);
    products.push({
      id: randomUUID(),
      source_name: sourceName,
      price: parsedPrice,
      currency,
      slug: slugify(sourceName),
      sku: generateSku(normalizedName, products.length),
      status: "draft",
      primary_image_url: null,
      image_source_url: null,
      category: assignCategory(sourceName),
      brand: deriveBrand(sourceName),
      created_at: new Date().toISOString(),
      normalized_name: normalizedName
    });
  });

  const duplicateCount = errors.filter((error) => error.code === "duplicate_name").length;

  return {
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    products,
    errors,
    retryQueue: [],
    stats: {
      totalRows: rows.length,
      imported: products.length,
      duplicates: duplicateCount,
      invalid: errors.length - duplicateCount
    }
  };
}
