import { describe, expect, it, vi } from "vitest";
import { enrichImages, imageScoring } from "../src/services/imageService.js";
function buildDraft(name) {
    return {
        id: crypto.randomUUID(),
        source_name: name,
        normalized_name: name.toLowerCase(),
        price: 10,
        currency: "USD",
        slug: name.toLowerCase().replace(/\s+/g, "-"),
        sku: "MED-TEST-00001",
        status: "draft",
        primary_image_url: null,
        image_source_url: null,
        category: "General Medicine",
        brand: "Test",
        created_at: new Date().toISOString()
    };
}
describe("imageService", () => {
    it("filters invalid candidates and keeps the best valid match", async () => {
        const product = buildDraft("Paracetamol");
        const queue = [];
        const fetchMock = vi.fn(async (input) => {
            const url = String(input);
            if (url.includes("wikipedia")) {
                return {
                    ok: true,
                    json: async () => ({
                        query: {
                            pages: {
                                "1": {
                                    fullurl: "https://example.com/wiki/page1",
                                    original: {
                                        source: "https://img.example.com/a-small.jpg",
                                        width: 120,
                                        height: 120
                                    }
                                },
                                "2": {
                                    fullurl: "https://example.com/wiki/page2",
                                    original: {
                                        source: "https://img.example.com/a-large.jpg",
                                        width: 1200,
                                        height: 1000
                                    }
                                }
                            }
                        }
                    })
                };
            }
            return {
                ok: true,
                json: async () => ({
                    results: [
                        {
                            url: "https://img.example.com/ov.webp",
                            foreign_landing_url: "https://openverse.org/image/123",
                            width: 800,
                            height: 800
                        }
                    ]
                })
            };
        });
        const result = await enrichImages([product], queue, fetchMock);
        expect(result.enriched).toBe(1);
        expect(result.missing).toBe(0);
        expect(product.primary_image_url).toBeTruthy();
        expect(queue).toHaveLength(0);
        expect(fetchMock).toHaveBeenCalled();
    });
    it("scores larger valid images higher", () => {
        const small = imageScoring.scoreCandidate({
            imageUrl: "https://x/a.jpg",
            sourceUrl: "https://x/source1",
            width: 500,
            height: 500,
            format: "jpg",
            source: "wikipedia"
        });
        const large = imageScoring.scoreCandidate({
            imageUrl: "https://x/b.jpg",
            sourceUrl: "https://x/source2",
            width: 1200,
            height: 1200,
            format: "jpg",
            source: "wikipedia"
        });
        expect(large).toBeGreaterThan(small);
    });
});
