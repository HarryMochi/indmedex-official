import { slugify } from "../utils/normalize.js";
function resolveUniqueSlug(baseSlug, isTaken) {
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
export function publishProducts(store, products, retryQueue, batchSize = 200) {
    const toPublish = products.filter((product) => product.status !== "active").slice(0, batchSize);
    const failures = [];
    let publishedCount = 0;
    let skippedCount = 0;
    const pendingSlugs = new Set(store.getPublishedProducts().map((p) => p.slug));
    const isTaken = (slug) => pendingSlugs.has(slug);
    for (const product of toPublish) {
        if (!product.primary_image_url) {
            const failure = {
                productId: product.id,
                reason: "no_image_found",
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
                reason: "price_parse_error",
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
                reason: "duplicate_slug",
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
