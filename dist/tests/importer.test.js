import { describe, expect, it } from "vitest";
import { importCatalog } from "../src/services/importer.js";
describe("importCatalog", () => {
    it("normalizes names, deduplicates, and rejects invalid prices", () => {
        const csv = [
            "name,price",
            "  Aspirin 500mg  ,10.50",
            "aspirin 500mg,12.00",
            "Vitamin C,not-a-price",
            "Ibuprofen,8.00"
        ].join("\n");
        const job = importCatalog("products.csv", Buffer.from(csv, "utf8"));
        expect(job.stats.totalRows).toBe(4);
        expect(job.stats.imported).toBe(2);
        expect(job.stats.duplicates).toBe(1);
        expect(job.errors.some((error) => error.code === "price_parse_error")).toBe(true);
        const importedNames = job.products.map((product) => product.normalized_name);
        expect(importedNames).toContain("aspirin 500mg");
        expect(importedNames).toContain("ibuprofen");
    });
});
