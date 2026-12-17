"use client";

/**
 * Packages listing page - fetches LIVE from the Express backend with
 * category filters, search, and loading / error / empty states.
 */
import { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import {
  CATEGORY_LABELS,
  fetchPackages,
  type CateringPackage,
} from "@/lib/packages-api";
import PackageCard from "@/components/packages/package-card";
import { CardGridSkeleton, EmptyState, ErrorState } from "@/components/shared/states";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Status = "loading" | "error" | "ready";

const ALL = "all";

function PackagesContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") || ALL;

  const [packages, setPackages] = useState<CateringPackage[]>([]);
  const [status, setStatus] = useState<Status>("loading");
  const [category, setCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  const [reloadKey, setReloadKey] = useState(0);

  // Load all packages once; filtering happens client-side (fast, no extra requests).
  // "loading" is the initial state; retry sets it again from the click handler,
  // so the effect body itself never calls setState synchronously.
  useEffect(() => {
    let cancelled = false;

    fetchPackages()
      .then((data) => {
        if (cancelled) return;
        setPackages(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("error");
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const categories = useMemo(() => {
    const present = new Set(packages.map((p) => p.category));
    return (Object.keys(CATEGORY_LABELS) as Array<CateringPackage["category"]>).filter(
      (c) => present.has(c)
    );
  }, [packages]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return packages.filter((pkg) => {
      const matchesCategory = category === ALL || pkg.category === category;
      const matchesSearch =
        !term ||
        pkg.name.toLowerCase().includes(term) ||
        pkg.tagline.toLowerCase().includes(term) ||
        pkg.description.toLowerCase().includes(term);
      return matchesCategory && matchesSearch;
    });
  }, [packages, category, search]);

  return (
    <div className="bg-background">
      {/* Page header */}
      <div className="bg-surface">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <p className="text-sm font-semibold tracking-widest text-brand uppercase">
            Our menus
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold tracking-tight text-heading sm:text-5xl">
            Catering packages
          </h1>
          <p className="mt-3 max-w-2xl text-body/80">
            Transparent per-person pricing, live availability and menus you can
            customise. Filter by event type or search for a dish.
          </p>

          {/* Search */}
          <div className="relative mt-6 max-w-md">
            <Search
              className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search packages or dishes…"
              aria-label="Search packages"
              className="h-11 rounded-full border-border bg-white pl-9"
            />
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        {/* Category filters */}
        <div
          className="mb-8 flex flex-wrap gap-2"
          role="group"
          aria-label="Filter by category"
        >
          <Button
            variant={category === ALL ? "default" : "outline"}
            onClick={() => setCategory(ALL)}
            className={`rounded-full ${
              category === ALL
                ? "bg-brand text-white hover:bg-brand-light"
                : "border-border text-body hover:bg-muted hover:text-brand"
            }`}
          >
            All
          </Button>
          {categories.map((c) => (
            <Button
              key={c}
              variant={category === c ? "default" : "outline"}
              onClick={() => setCategory(c)}
              className={`rounded-full ${
                category === c
                  ? "bg-brand text-white hover:bg-brand-light"
                  : "border-border text-body hover:bg-muted hover:text-brand"
              }`}
            >
              {CATEGORY_LABELS[c]}
            </Button>
          ))}
        </div>

        {/* States */}
        {status === "loading" && <CardGridSkeleton />}

        {status === "error" && (
          <ErrorState
            title="Couldn't load packages"
            onRetry={() => {
              setStatus("loading");
              setReloadKey((k) => k + 1);
            }}
          />
        )}

        {status === "ready" && filtered.length === 0 && (
          <EmptyState
            title="No packages match your filters"
            message="Try a different category or clear your search to see everything we offer."
          />
        )}

        {status === "ready" && filtered.length > 0 && (
          <>
            <p className="mb-4 text-sm text-muted-foreground" role="status">
              {filtered.length} package{filtered.length === 1 ? "" : "s"}
            </p>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((pkg) => (
                <PackageCard key={pkg.slug} pkg={pkg} />
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/**
 * The page reads ?category= from the URL, so it must be wrapped in
 * Suspense (Next.js requirement for useSearchParams).
 */
export default function PackagesPage() {
  return (
    <Suspense fallback={<div className="section-pad bg-background" />}>
      <PackagesContent />
    </Suspense>
  );
}
