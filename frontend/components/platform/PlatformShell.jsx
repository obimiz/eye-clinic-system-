"use client";

import { createContext, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  Bell,
  Building2,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import platformApi from "@/lib/platformApi";

const PlatformOperatorContext = createContext({ operator: null, loading: true });

export const usePlatformOperator = () => useContext(PlatformOperatorContext);

const NAV_ITEMS = [
  { href: "/platform", label: "Overview", icon: LayoutDashboard, exact: true },
  { href: "/platform/organizations", label: "Clinics", icon: Building2 },
  { href: "/platform/plans", label: "Subscription Plans", icon: Layers },
  { href: "/platform/subscriptions", label: "Subscriptions", icon: CalendarClock },
  { href: "/platform/payments", label: "Payments & Revenue", icon: CreditCard },
  { href: "/platform/users", label: "Platform Users", icon: Users, roles: ["PLATFORM_OWNER", "PLATFORM_ADMIN"] },
  { href: "/platform/notifications", label: "Notifications", icon: Bell },
  { href: "/platform/audit", label: "Audit & Security", icon: ShieldCheck },
  { href: "/platform/settings", label: "Settings", icon: Settings },
];

export default function PlatformShell({ title, subtitle, actions, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [operator, setOperator] = useState(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    let active = true;
    platformApi
      .get("/platform/auth/me")
      .then((res) => {
        if (active) setOperator(res.data.user);
      })
      .catch(() => {
        if (active) setOperator(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const logout = async () => {
    try {
      await platformApi.post("/platform/auth/logout");
    } catch {
      /* session clears on redirect */
    }
    router.push("/platform/login");
  };

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.roles || !operator || item.roles.includes(operator.role)
  );

  const isActive = (item) =>
    item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);

  const breadcrumbs = (() => {
    const crumbs = [{ label: "Platform", href: "/platform" }];
    const matched = NAV_ITEMS.find((item) => !item.exact && (pathname === item.href || pathname.startsWith(`${item.href}/`)));
    if (matched) {
      crumbs.push({ label: matched.label, href: matched.href });
      if (pathname !== matched.href && title && title !== matched.label) {
        crumbs.push({ label: title, href: null });
      }
    } else if (title && title !== "Platform Overview") {
      crumbs.push({ label: title, href: null });
    }
    return crumbs;
  })();

  return (
    <PlatformOperatorContext.Provider value={{ operator, loading }}>
      <div className="min-h-screen bg-zinc-50 text-zinc-950 lg:flex">
        {/* Mobile backdrop */}
        {mobileOpen && (
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-[1px] lg:hidden"
          />
        )}

        {/* Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-40 flex flex-col bg-slate-950 text-slate-200 transition-all duration-200 lg:sticky lg:top-0 lg:h-screen ${
            mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
          } ${collapsed ? "lg:w-[72px]" : "w-64"}`}
        >
          <div className="flex h-16 items-center justify-between border-b border-slate-800 px-4">
            <Link href="/platform" className="flex items-center gap-2.5 overflow-hidden">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-500 text-slate-950">
                <Activity className="size-4" />
              </span>
              {!collapsed && (
                <div className="min-w-0">
                  <div className="truncate text-sm font-semibold text-white">EyeClinic Cloud</div>
                  <div className="truncate text-[10px] font-medium uppercase tracking-wider text-teal-400">
                    Platform Console
                  </div>
                </div>
              )}
            </Link>
            <button
              type="button"
              aria-label="Close sidebar"
              onClick={() => setMobileOpen(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            >
              <X className="size-5" />
            </button>
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={() => setCollapsed((prev) => !prev)}
              className="hidden rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:inline-flex"
            >
              {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
            </button>
          </div>

          <nav className="flex-1 space-y-1 overflow-y-auto px-2.5 py-4">
            {visibleNav.map((item) => {
              const Icon = item.icon;
              const active = isActive(item);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  title={collapsed ? item.label : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-teal-500/15 text-teal-300 ring-1 ring-teal-500/30"
                      : "text-slate-400 hover:bg-slate-900 hover:text-slate-100"
                  } ${collapsed ? "justify-center px-2" : ""}`}
                >
                  <Icon className="size-4 shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-slate-800 p-3">
            {!collapsed && operator && (
              <div className="mb-2.5 rounded-lg bg-slate-900/90 px-3 py-2">
                <p className="truncate text-xs font-semibold text-white">{operator.name}</p>
                <p className="truncate text-[11px] text-slate-400">{operator.email}</p>
                <span className="mt-1 inline-block rounded bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-medium text-teal-300">
                  {operator.role?.replaceAll("_", " ")}
                </span>
              </div>
            )}
            <button
              type="button"
              onClick={logout}
              title="Sign out"
              className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition-colors hover:bg-rose-500/15 hover:text-rose-300 ${
                collapsed ? "justify-center px-2" : ""
              }`}
            >
              <LogOut className="size-4 shrink-0" />
              {!collapsed && <span>Sign out</span>}
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur sm:px-6">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileOpen(true)}
                className="rounded-lg border border-zinc-200 p-2 text-zinc-700 hover:bg-zinc-100 lg:hidden"
              >
                <Menu className="size-4" />
              </button>
              <div className="min-w-0">
                <nav aria-label="Breadcrumb" className="hidden items-center gap-1.5 text-[11px] font-medium text-zinc-500 sm:flex">
                  {breadcrumbs.map((crumb, idx) => (
                    <span key={`${crumb.label}-${idx}`} className="inline-flex items-center gap-1.5">
                      {idx > 0 && <span className="text-zinc-300">/</span>}
                      {crumb.href && idx < breadcrumbs.length - 1 ? (
                        <Link href={crumb.href} className="hover:text-teal-700">{crumb.label}</Link>
                      ) : (
                        <span className="text-zinc-700">{crumb.label}</span>
                      )}
                    </span>
                  ))}
                </nav>
                <h1 className="truncate text-base font-semibold text-zinc-950 sm:text-lg leading-tight">{title}</h1>
                {subtitle && <p className="hidden truncate text-xs text-zinc-500 md:block">{subtitle}</p>}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              {actions}
              <Link
                href="/platform/notifications"
                aria-label="Platform notifications"
                className="flex size-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 transition-colors hover:bg-zinc-100 hover:text-zinc-950"
              >
                <Bell className="size-4" />
              </Link>
              {operator && (
                <div className="hidden items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 sm:flex">
                  <span className="flex size-6 items-center justify-center rounded-full bg-teal-600 text-[11px] font-semibold text-white">
                    {(operator.name || "P").slice(0, 1).toUpperCase()}
                  </span>
                  <div className="text-left leading-tight">
                    <div className="text-xs font-medium text-zinc-900">{operator.name}</div>
                    <div className="text-[10px] text-zinc-500">{operator.role?.replaceAll("_", " ")}</div>
                  </div>
                </div>
              )}
            </div>
          </header>

          <main className="flex-1 p-4 sm:p-6 xl:p-8">
            <div className="animate-page-enter mx-auto max-w-7xl space-y-6">{children}</div>
          </main>
        </div>
      </div>
    </PlatformOperatorContext.Provider>
  );
}
