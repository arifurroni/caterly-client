"use client";

/**
 * Customer dashboard shell: session guard + responsive sidebar layout.
 *
 * - proxy.ts already redirects cookie-less requests to /login; this
 *   shell additionally handles an expired/invalid session client-side.
 * - Desktop: sticky sidebar under the site navbar (navbar is h-16).
 * - Mobile: sticky top bar + Sheet drawer with the same nav.
 */
import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  CalendarCheck2,
  ChefHat,
  LayoutDashboard,
  LogOut,
  Menu,
  User,
} from "lucide-react";
import { authClient, signOut } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

const NAV_ITEMS = [
  { href: "/dashboard/customer", label: "Overview", icon: LayoutDashboard },
  { href: "/dashboard/customer/bookings", label: "My bookings", icon: CalendarCheck2 },
  { href: "/dashboard/customer/profile", label: "Profile", icon: User },
] as const;

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard/customer") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function SidebarNav({
  pathname,
  onNavigate,
}: {
  pathname: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();

  const handleSignOut = async () => {
    await signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-2 px-3 py-4">
        <span className="flex size-8 items-center justify-center rounded-lg bg-brand text-white">
          <ChefHat className="size-4" aria-hidden />
        </span>
        <div className="leading-tight">
          <p className="font-display text-lg font-semibold text-heading">Caterly</p>
          <p className="text-xs text-muted-foreground">Customer dashboard</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3" aria-label="Dashboard">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              onClick={onNavigate}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors ${
                active
                  ? "bg-brand/10 font-medium text-brand"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <Button
          variant="ghost"
          className="w-full justify-start gap-3 text-muted-foreground hover:text-foreground"
          onClick={handleSignOut}
        >
          <LogOut className="size-4" aria-hidden />
          Sign out
        </Button>
      </div>
    </div>
  );
}

/** Skeleton shown while the session is being resolved.
 *  Also used as the <Suspense> fallback in the dashboard layout
 *  (the shell reads usePathname, which is request-time data). */
export function DashboardShellSkeleton() {
  return (
    <div className="flex w-full" role="status" aria-label="Loading dashboard">
      <aside className="hidden w-60 shrink-0 space-y-3 border-r border-border p-4 md:block">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
        <Skeleton className="h-9 w-full" />
      </aside>
      <div className="flex-1 space-y-4 p-4 sm:p-6">
        <Skeleton className="h-8 w-56" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          {Array.from({ length: 5 }).map((_, i) => (
            <Skeleton key={i} className="h-28 w-full rounded-xl" />
          ))}
        </div>
        <Skeleton className="h-64 w-full rounded-xl" />
      </div>
      <span className="sr-only">Loading dashboard</span>
    </div>
  );
}

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session, isPending } = authClient.useSession();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!isPending && !session) {
      router.replace(`/login?from=${encodeURIComponent(pathname)}`);
    }
  }, [isPending, session, pathname, router]);

  // Always render {children}: the session resolves after the first paint,
  // and omitting children here would drop the page from the prerender
  // tree (instant-navigation validation). Each page shows its own
  // loading skeleton until data arrives; the redirect effect above
  // handles an expired/invalid session.
  return (
    <div className="flex w-full">
      {/* Desktop sidebar - sticky below the h-16 site navbar */}
      <aside className="sticky top-16 hidden h-[calc(100vh-4rem)] w-60 shrink-0 flex-col border-r border-border bg-sidebar md:flex">
        <SidebarNav pathname={pathname} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile top bar */}
        <div className="sticky top-16 z-30 flex items-center gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur-md md:hidden">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Open dashboard menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="size-5" aria-hidden />
          </Button>
          <span className="font-medium text-heading">Customer dashboard</span>
        </div>

        <div className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</div>
      </div>

      {/* Mobile drawer */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-72 p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Dashboard menu</SheetTitle>
            <SheetDescription>Navigate your customer dashboard</SheetDescription>
          </SheetHeader>
          <SidebarNav
            pathname={pathname}
            onNavigate={() => setMobileOpen(false)}
          />
        </SheetContent>
      </Sheet>
    </div>
  );
}
