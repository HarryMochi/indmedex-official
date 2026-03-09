import type { ImportJob, ProductDraft } from "./types.js";

export class CatalogStore {
  private jobs = new Map<string, ImportJob>();
  private publishedProducts = new Map<string, ProductDraft>();

  putJob(job: ImportJob): void {
    this.jobs.set(job.id, job);
  }

  getJob(jobId: string): ImportJob | undefined {
    return this.jobs.get(jobId);
  }

  getPublishedProducts(): ProductDraft[] {
    return [...this.publishedProducts.values()];
  }

  putPublishedProduct(product: ProductDraft): void {
    this.publishedProducts.set(product.id, product);
  }

  isSlugTaken(slug: string): boolean {
    return [...this.publishedProducts.values()].some((product) => product.slug === slug);
  }

  reset(): void {
    this.jobs.clear();
    this.publishedProducts.clear();
  }
}

export const catalogStore = new CatalogStore();
