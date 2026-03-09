import fs from "node:fs";
import path from "node:path";
import XLSX from "xlsx";

const sourcePath = process.argv[2] ?? "C:/Users/minhd/Downloads/1772991430534.xls";
const outputPath = process.argv[3] ?? "ui/data/products.json";

function parsePrice(raw) {
  if (raw === null || raw === undefined) return null;
  const str = String(raw).trim();
  if (!str) return null;

  const num = Number(str.replace(/[^0-9.]/g, ""));
  if (!Number.isFinite(num) || num <= 0) return null;
  return Number(num.toFixed(2));
}

function normalizeCategory(value) {
  const text = String(value ?? "General").trim();
  if (!text) return "General";
  return text.split("->").at(-1)?.trim() || text;
}

function makeSlug(value) {
  return String(value)
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

const workbook = XLSX.readFile(sourcePath);
const firstSheet = workbook.SheetNames[0];
if (!firstSheet) {
  throw new Error("No worksheet found in source file.");
}

const sheet = workbook.Sheets[firstSheet];
const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });

const products = rows
  .map((row, index) => {
    const name = String(row.Item ?? "").trim();
    if (!name) return null;

    const price =
      parsePrice(row.Price_1) ??
      parsePrice(row.Price_2) ??
      parsePrice(row.Price_3) ??
      null;

    return {
      id: `med-${String(index + 1).padStart(4, "0")}`,
      name,
      category: normalizeCategory(row.Category),
      price,
      currency: "USD",
      inStock: true,
      shortDescription: "Pharmacy product. Check dosage and doctor guidance before use.",
      slug: makeSlug(name)
    };
  })
  .filter(Boolean);

const payload = {
  generatedAt: new Date().toISOString(),
  sourcePath,
  total: products.length,
  products
};

const outputDir = path.dirname(outputPath);
fs.mkdirSync(outputDir, { recursive: true });
fs.writeFileSync(outputPath, JSON.stringify(payload, null, 2), "utf8");

console.log(`Generated ${products.length} products to ${outputPath}`);
