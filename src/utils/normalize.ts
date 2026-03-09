export function normalizeName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ")
    .replace(/[^a-z0-9\s-]/g, "")
    .trim();
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function generateSku(normalizedName: string, index: number): string {
  const base = normalizedName.replace(/\s+/g, "").slice(0, 8).toUpperCase() || "MED";
  const seq = (index + 1).toString().padStart(5, "0");
  return `MED-${base}-${seq}`;
}

export function parsePrice(input: unknown): number | null {
  if (typeof input === "number") {
    return Number.isFinite(input) && input > 0 ? Number(input.toFixed(2)) : null;
  }

  if (typeof input !== "string") {
    return null;
  }

  const clean = input.replace(/[^0-9.,-]/g, "").replace(/,/g, "");
  const parsed = Number(clean);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return null;
  }

  return Number(parsed.toFixed(2));
}
