import express from "express";
import multer from "multer";
import { catalogStore } from "./store.js";
import { importCatalog } from "./services/importer.js";
import { enrichImages } from "./services/imageService.js";
import { publishProducts } from "./services/publisher.js";
import { buildFixListCsv, dailySummary } from "./services/reporting.js";
const upload = multer({ storage: multer.memoryStorage() });
export function createApp() {
    const app = express();
    app.use(express.json({ limit: "10mb" }));
    app.post("/catalog/import", upload.single("file"), (req, res) => {
        if (!req.file) {
            res.status(400).json({ error: "file is required" });
            return;
        }
        const mapping = typeof req.body.mapping === "string" ? JSON.parse(req.body.mapping) : req.body.mapping;
        const job = importCatalog(req.file.originalname || "catalog.csv", req.file.buffer, mapping);
        catalogStore.putJob(job);
        res.status(201).json({
            jobId: job.id,
            validationSummary: {
                totalRows: job.stats.totalRows,
                imported: job.stats.imported,
                duplicates: job.stats.duplicates,
                invalid: job.stats.invalid,
                errors: job.errors
            }
        });
    });
    app.post("/catalog/enrich-images", async (req, res) => {
        const { jobId, productIds } = req.body;
        if (!jobId) {
            res.status(400).json({ error: "jobId is required" });
            return;
        }
        const job = catalogStore.getJob(jobId);
        if (!job) {
            res.status(404).json({ error: "job not found" });
            return;
        }
        const targetProducts = Array.isArray(productIds) && productIds.length > 0
            ? job.products.filter((product) => productIds.includes(product.id))
            : job.products;
        const result = await enrichImages(targetProducts, job.retryQueue);
        res.json({
            jobId,
            enrichedCount: result.enriched,
            missingCount: result.missing,
            productResults: targetProducts.map((product) => ({
                productId: product.id,
                source_name: product.source_name,
                primary_image_url: product.primary_image_url,
                image_source_url: product.image_source_url
            }))
        });
    });
    app.post("/catalog/publish", (req, res) => {
        const { jobId, batchSize } = req.body;
        if (!jobId) {
            res.status(400).json({ error: "jobId is required" });
            return;
        }
        const job = catalogStore.getJob(jobId);
        if (!job) {
            res.status(404).json({ error: "job not found" });
            return;
        }
        const result = publishProducts(catalogStore, job.products, job.retryQueue, batchSize ?? 200);
        res.json({
            jobId,
            ...result
        });
    });
    app.get("/catalog/reports/daily", (req, res) => {
        const jobId = String(req.query.jobId ?? "");
        if (!jobId) {
            res.status(400).json({ error: "jobId is required" });
            return;
        }
        const job = catalogStore.getJob(jobId);
        if (!job) {
            res.status(404).json({ error: "job not found" });
            return;
        }
        res.json(dailySummary(job));
    });
    app.get("/catalog/reports/fix-list.csv", (req, res) => {
        const jobId = String(req.query.jobId ?? "");
        if (!jobId) {
            res.status(400).json({ error: "jobId is required" });
            return;
        }
        const job = catalogStore.getJob(jobId);
        if (!job) {
            res.status(404).json({ error: "job not found" });
            return;
        }
        const csv = buildFixListCsv(job);
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename=fix-list-${jobId}.csv`);
        res.send(csv);
    });
    return app;
}
