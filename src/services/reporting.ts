import type { ImportJob } from "../types.js";

export function dailySummary(job: ImportJob): Record<string, number | string> {
  const missingImageCount = job.retryQueue.filter((item) => item.reason === "no_image_found").length;
  const failedCount = job.retryQueue.length;

  return {
    jobId: job.id,
    createdAt: job.createdAt,
    importedCount: job.stats.imported,
    publishedCount: job.products.filter((product) => product.status === "active").length,
    missingImageCount,
    failedCount,
    duplicateCount: job.stats.duplicates
  };
}

function csvEscape(value: string): string {
  if (value.includes(",") || value.includes('"') || value.includes("\n")) {
    return `"${value.replace(/"/g, '""')}"`;
  }

  return value;
}

export function buildFixListCsv(job: ImportJob): string {
  const lines = ["product_id,reason,details"];
  for (const retry of job.retryQueue) {
    lines.push([retry.productId, retry.reason, retry.details].map((value) => csvEscape(String(value))).join(","));
  }

  return lines.join("\n");
}
