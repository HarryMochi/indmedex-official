import type { ProductDraft, PublishResult, RetryItem } from "../types.js";
import { slugify } from "../utils/normalize.js";
import { CatalogStore } from "../store.js";

function resolveUniqueSlug(baseSlug: string, isTaken: (slug: string) => boolean): string {
  if (!isTaken(baseSlug)) {
    return baseSlug;
  }

  for (let suffix = 2; suffix <= 10000; suffix += 1) {
    const candidate = `${baseSlug}-${suffix}`;
    if (!isTaken(candidate)) {
      return candidate;
    }
  }

  return "";
}

export function publishProducts(
  store: CatalogStore,
  products: ProductDraft[],
  retryQueue: RetryItem[],
  batchSize = 200
): PublishResult {
  const toPublish = products.filter((product) => product.status !== "active").slice(0, batchSize);
  const failures: RetryItem[] = [];
  let publishedCount = 0;
  let skippedCount = 0;

  const pendingSlugs = new Set(store.getPublishedProducts().map((p) => p.slug));
  const isTaken = (slug: string) => pendingSlugs.has(slug);

  for (const product of toPublish) {
    if (!product.primary_image_url) {
      const failure = {
        productId: product.id,
        reason: "no_image_found" as const,
        details: "Product cannot be published without primary image."
      };
      failures.push(failure);
      retryQueue.push(failure);
      skippedCount += 1;
      continue;
    }

    if (!Number.isFinite(product.price) || product.price <= 0) {
      const failure = {
        productId: product.id,
        reason: "price_parse_error" as const,
        details: "Invalid price on publish."
      };
      failures.push(failure);
      retryQueue.push(failure);
      skippedCount += 1;
      continue;
    }

    const baseSlug = slugify(product.slug || product.source_name);
    const uniqueSlug = resolveUniqueSlug(baseSlug, isTaken);

    if (!uniqueSlug) {
      const failure = {
        productId: product.id,
        reason: "duplicate_slug" as const,
        details: `Could not resolve slug for base '${baseSlug}'.`
      };
      failures.push(failure);
      retryQueue.push(failure);
      skippedCount += 1;
      continue;
    }

    product.slug = uniqueSlug;
    pendingSlugs.add(uniqueSlug);
    product.status = "active";
    store.putPublishedProduct(product);
    publishedCount += 1;
  }

  return {
    publishedCount,
    skippedCount,
    failureCount: failures.length,
    failures
  };
}
