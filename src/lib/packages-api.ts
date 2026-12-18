/**
 * Public packages API client.
 *
 * All package data on the website comes from the Express backend
 * (http://localhost:5000/api/packages) - nothing is hardcoded here.
 * These helpers run on both the server (RSC) and the client.
 *
 * Filtering, sorting, searching and pagination are done BY THE BACKEND
 * (?search=, ?category=, ?minPrice=, ?maxPrice=, ?sort=, ?page=, ?limit=)
 * - this file only forwards query params and unpacks the response.
 */

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

/** Packages per page on /packages (backend pagination via ?page=&limit=). */
export const PAGE_SIZE = 6;

export interface PackageMenuSection {
  section: string;
  items: string[];
}

/** One dish from the management API's embedded `menuItems` list. */
export interface MenuItem {
  name: string;
  image?: string;
  description: string;
  category: string;
}

/** Pagination metadata - only present when the request asked for ?page/?limit. */
export interface PaginationMeta {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export type PackageCategory =
  | "wedding"
  | "corporate"
  | "birthday"
  | "boxed-meals"
  | "dessert"
  | "cultural";

export interface CateringPackage {
  _id: string;
  slug: string;
  name: string;
  tagline: string;
  category: PackageCategory;
  pricePerPerson: number;
  minGuests: number;
  maxGuests: number;
  servingTime: string;
  rating: number;
  reviewCount: number;
  featured: boolean;
  popular: boolean;
  image: string;
  description: string;
  highlights: string[];
  includes: string[];
  menu: PackageMenuSection[];
  // --- package management API fields ---
  /** API name for minGuests (always echoed by the backend). */
  minimumGuests?: number;
  managerId?: string | null;
  isPublished?: boolean;
  menuItems?: MenuItem[];
  additionalInformation?: string;
  /** Display info attached to detail responses (never exposes email). */
  manager?: { name: string } | null;
  /** ISO date the package was created (management API / seeds). */
  createdAt?: string;
}

/** Query params understood by GET /api/packages. */
export interface PackagesQuery {
  search?: string;
  category?: string;
  minPrice?: string;
  maxPrice?: string;
  /** "price_asc" | "price_desc" - anything else keeps the default order. */
  sort?: string;
  page?: number;
  limit?: number;
  featured?: boolean;
}

export interface PackagesResult {
  packages: CateringPackage[];
  meta?: PaginationMeta;
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: PaginationMeta;
}

/** Build the query string for the backend list endpoint. */
function buildQueryString(options: PackagesQuery): string {
  const params = new URLSearchParams();

  if (options.featured) params.set("featured", "true");
  if (options.search) params.set("search", options.search);
  if (options.category) params.set("category", options.category);
  if (options.minPrice) params.set("minPrice", options.minPrice);
  if (options.maxPrice) params.set("maxPrice", options.maxPrice);
  if (options.sort === "price_asc" || options.sort === "price_desc") {
    params.set("sort", options.sort);
  }
  if (options.page && options.page > 1) params.set("page", String(options.page));
  if (options.limit) params.set("limit", String(options.limit));

  return params.toString();
}

/**
 * Fetch packages with optional backend filters / sorting / pagination.
 * Returns `{ packages, meta }` - `meta` is set only when the backend
 * was asked to paginate (page/limit present). Throws on network failure.
 */
export async function fetchPackagesQuery(
  options: PackagesQuery = {}
): Promise<PackagesResult> {
  const query = buildQueryString(options);
  const res = await fetch(
    `${API_BASE}/api/packages${query ? `?${query}` : ""}`,
    { cache: "no-store" }
  );

  if (!res.ok) {
    throw new Error(`Could not load packages (${res.status})`);
  }

  const body: ApiResponse<CateringPackage[]> = await res.json();
  return { packages: body.data ?? [], meta: body.meta };
}

/** Convenience wrapper for callers that only need the array (e.g. Home). */
export async function fetchPackages(
  options: PackagesQuery = {}
): Promise<CateringPackage[]> {
  const { packages } = await fetchPackagesQuery(options);
  return packages;
}

/**
 * Fetch a single package by MongoDB _id OR slug. Returns null when not
 * found; throws on network/server failure (routes turn that into the
 * error boundary).
 */
export async function fetchPackage(
  idOrSlug: string
): Promise<CateringPackage | null> {
  const res = await fetch(
    `${API_BASE}/api/packages/${encodeURIComponent(idOrSlug)}`,
    { cache: "no-store" }
  );

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Could not load package (${res.status})`);
  }

  const body: ApiResponse<CateringPackage> = await res.json();
  return body.data ?? null;
}

/**
 * Guest range for detail views: "50 - 500" when a max is known, "50+"
 * when the package doesn't specify one (maxGuests = 0).
 */
export function formatGuestRange(pkg: CateringPackage): string {
  const min = pkg.minimumGuests ?? pkg.minGuests;
  if (pkg.maxGuests > 0 && pkg.maxGuests >= min) {
    return `${min} - ${pkg.maxGuests}`;
  }
  return `${min}+`;
}

/** Human-readable category labels (shared by cards, filters, details). */
export const CATEGORY_LABELS: Record<PackageCategory, string> = {
  wedding: "Wedding",
  corporate: "Corporate",
  birthday: "Birthday",
  "boxed-meals": "Boxed Meals",
  dessert: "Desserts",
  cultural: "Cultural",
};
