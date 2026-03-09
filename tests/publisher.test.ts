import { describe, expect, it } from "vitest";
import { CatalogStore } from "../src/store.js";
import { publishProducts } from "../src/services/publisher.js";
import type { ProductDraft, RetryItem } from "../src/types.js";

function buildProduct(id: string, name: string, slug: string): ProductDraft {
  return {
    id,
    source_name: name,
    normalized_name: name.toLowerCase(),
    price: 12.5,
    currency: "USD",
    slug,
    sku: `MED-${id}`,
    status: "draft",
    primary_image_url: "https://img.example.com/ok.jpg",
    image_source_url: "https://source.example.com/page",
    category: "General Medicine",
    brand: "Test",
    created_at: new Date().toISOString()
  };
}

describe("publishProducts", () => {
  it("is idempotent and resolves slug collisions deterministically", () => {
    const store = new CatalogStore();
    const retryQueue: RetryItem[] = [];

    const products = [
      buildProduct("1", "Aspirin", "aspirin"),
      buildProduct("2", "Aspirin 2", "aspirin")
    ];

    const first = publishProducts(store, products, retryQueue, 200);
    expect(first.publishedCount).toBe(2);
    expect(products[0].slug).toBe("aspirin");
    expect(products[1].slug).toBe("aspirin-2");

    const second = publishProducts(store, products, retryQueue, 200);
    expect(second.publishedCount).toBe(0);
    expect(store.getPublishedProducts()).toHaveLength(2);
  });
});
