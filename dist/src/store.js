export class CatalogStore {
    jobs = new Map();
    publishedProducts = new Map();
    putJob(job) {
        this.jobs.set(job.id, job);
    }
    getJob(jobId) {
        return this.jobs.get(jobId);
    }
    getPublishedProducts() {
        return [...this.publishedProducts.values()];
    }
    putPublishedProduct(product) {
        this.publishedProducts.set(product.id, product);
    }
    isSlugTaken(slug) {
        return [...this.publishedProducts.values()].some((product) => product.slug === slug);
    }
    reset() {
        this.jobs.clear();
        this.publishedProducts.clear();
    }
}
export const catalogStore = new CatalogStore();
