import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app.js";
import { catalogStore } from "../src/store.js";
describe("catalog pipeline e2e", () => {
    beforeEach(() => {
        catalogStore.reset();
        vi.restoreAllMocks();
    });
    it("imports, enriches, publishes 2000 products and reports stats", async () => {
        const app = createApp();
        const rows = ["name,price"];
        for (let i = 1; i <= 2000; i += 1) {
            rows.push(`Medicine ${i},${(i % 40) + 1}.99`);
        }
        const csv = rows.join("\n");
        const importRes = await request(app)
            .post("/catalog/import")
            .attach("file", Buffer.from(csv, "utf8"), "products.csv");
        expect(importRes.status).toBe(201);
        expect(importRes.body.validationSummary.imported).toBe(2000);
        const jobId = importRes.body.jobId;
        vi.stubGlobal("fetch", vi.fn(async (input) => {
            const url = String(input);
            if (url.includes("wikipedia")) {
                return {
                    ok: true,
                    json: async () => ({
                        query: {
                            pages: {
                                "1": {
                                    fullurl: "https://example.com/wiki/medicine",
                                    original: {
                                        source: "https://img.example.com/med.jpg",
                                        width: 1000,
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
                json: async () => ({ results: [] })
            };
        }));
        const enrichRes = await request(app).post("/catalog/enrich-images").send({ jobId });
        expect(enrichRes.status).toBe(200);
        expect(enrichRes.body.enrichedCount).toBe(2000);
        let totalPublished = 0;
        for (let i = 0; i < 20; i += 1) {
            const publishRes = await request(app).post("/catalog/publish").send({ jobId, batchSize: 200 });
            expect(publishRes.status).toBe(200);
            totalPublished += publishRes.body.publishedCount;
        }
        expect(totalPublished).toBe(2000);
        const summaryRes = await request(app).get("/catalog/reports/daily").query({ jobId });
        expect(summaryRes.status).toBe(200);
        expect(summaryRes.body.importedCount).toBe(2000);
        expect(summaryRes.body.publishedCount).toBe(2000);
        const fixCsvRes = await request(app).get("/catalog/reports/fix-list.csv").query({ jobId });
        expect(fixCsvRes.status).toBe(200);
        expect(String(fixCsvRes.text).startsWith("product_id,reason,details")).toBe(true);
    }, 30000);
});
