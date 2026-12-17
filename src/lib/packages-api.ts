/**
 * Public packages API client.
 *
 * All package data on the website comes from the Express backend
 * (http://localhost:5000/api/packages) - nothing is hardcoded here.
 * These helpers run on both the server (RSC) and the client.
 */

export const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export interface PackageMenuSection {
  section: string;
  items: string[];
}

export interface CateringPackage {
  _id: string;
  slug: string;
  name: string;
  tagline: string;
  category:
    | "wedding"
    | "corporate"
    | "birthday"
    | "boxed-meals"
    | "dessert"
    | "cultural";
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
}

interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
}

/** Fetch packages with optional filters. Throws on network failure. */
export async function fetchPackages(
  options: { featured?: boolean; category?: string; search?: string } = {}
): Promise<CateringPackage[]> {
  const params = new URLSearchParams();
  if (options.featured) params.set("featured", "true");
  if (options.category) params.set("category", options.category);
  if (options.search) params.set("search", options.search);

  const query = params.toString();
  const res = await fetch(
    `${API_BASE}/api/packages${query ? `?${query}` : ""}`,
    { cache: "no-store" }
  );

  if (!res.ok) {
    throw new Error(`Could not load packages (${res.status})`);
  }

  const body: ApiResponse<CateringPackage[]> = await res.json();
  return body.data ?? [];
}

/** Fetch a single package by slug. Returns null when not found. */
export async function fetchPackageBySlug(
  slug: string
): Promise<CateringPackage | null> {
  const res = await fetch(
    `${API_BASE}/api/packages/${encodeURIComponent(slug)}`,
    { cache: "no-store" }
  );

  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Could not load package (${res.status})`);
  }

  const body: ApiResponse<CateringPackage> = await res.json();
  return body.data ?? null;
}

/** Human-readable category labels (shared by cards, filters, details). */
export const CATEGORY_LABELS: Record<CateringPackage["category"], string> = {
  wedding: "Wedding",
  corporate: "Corporate",
  birthday: "Birthday",
  "boxed-meals": "Boxed Meals",
  dessert: "Desserts",
  cultural: "Cultural",
};
