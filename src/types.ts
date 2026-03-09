export type ProductStatus = "draft" | "active" | "failed";

export interface ProductDraft {
  id: string;
  source_name: string;
  price: number;
  currency: string;
  slug: string;
  sku: string;
  status: ProductStatus;
  primary_image_url: string | null;
  image_source_url: string | null;
  category: string;
  brand: string;
  created_at: string;
  short_description?: string;
  pack_size?: string;
  strength?: string;
  warnings?: string;
  normalized_name: string;
}

export interface ProductImageCandidate {
  imageUrl: string;
  sourceUrl: string;
  width: number;
  height: number;
  format: string;
  source: "wikipedia" | "openverse" | "other";
}

export interface ImportError {
  row: number;
  code: "missing_name" | "price_parse_error" | "duplicate_name";
  message: string;
}

export type RetryReason = "no_image_found" | "duplicate_slug" | "price_parse_error";

export interface RetryItem {
  productId: string;
  reason: RetryReason;
  details: string;
}

export interface ImportStats {
  totalRows: number;
  imported: number;
  duplicates: number;
  invalid: number;
}

export interface ImportJob {
  id: string;
  createdAt: string;
  products: ProductDraft[];
  errors: ImportError[];
  retryQueue: RetryItem[];
  stats: ImportStats;
}

export interface PublishResult {
  publishedCount: number;
  skippedCount: number;
  failureCount: number;
  failures: RetryItem[];
}
