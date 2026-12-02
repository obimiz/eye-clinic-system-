"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, MailWarning, Menu, Search, UserRound } from "lucide-react";
import API from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/shared/ToastProvider";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import NotificationBell from "@/components/notifications/NotificationBell";

const segmentLabel = (segment) =>
  segment
    .replaceAll("-", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

export default function AppShell({ title, subtitle, actions, children }) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();
  const { user, logout, loading, isAuthenticated } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [quickQuery, setQuickQuery] = useState("");
  const [resending, setResending] = useState(false);

  useEffect(() => {
    if (!loading && !isAuthenticated) router.replace("/login");
    else if (!loading && isAuthenticated && user?.mustChangePassword) router.replace("/change-password?required=1");
  }, [isAuthenticated, loading, router, user?.mustChangePassword]);

  if (loading || !isAuthenticated) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-zinc-50">
        <div className="size-6 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" />
        <span className="ml-3 text-sm text-zinc-600">Checking workspace session…</span>
      </main>
    );
  }

  const name = `${user?.firstName || "Staff"} ${user?.lastName || ""}`.trim();

  const handleGlobalSearch = (e) => {
    e.preventDefault();
    const q = quickQuery.trim();
    if (!q) return;
    router.push(`/patients?search=${encodeURIComponent(q)}`);
  };

  const resendVerification = async () => {
    setResending(true);
    try {
      const { data } = await API.post("/auth/resend-verification");
      toast.success("Verification email sent", data.message || "Please check your inbox.");
    } catch (err) {
      toast.error("Unable to send email", err.response?.data?.message || "Email delivery failed.");
    } finally {
      setResending(false);
    }
  };

  const segments = pathname.split("/").filter(Boolean);
  const showBreadcrumbs = segments.length > 1 || (segments.length === 1 && segments[0] !== "dashboard");

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950 lg:flex">
      <DashboardSidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
        pathname={pathname}
        user={user}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-zinc-200 bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            aria-label="Open sidebar"
            onClick={() => setSidebarOpen(true)}
            className="rounded-lg border border-zinc-200 p-2 text-zinc-700 hover:bg-zinc-100 lg:hidden"
          >
            <Menu className="size-4" />
          </button>

          <form onSubmit={handleGlobalSearch} className="relative hidden max-w-md flex-1 sm:block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="search"
              value={quickQuery}
              onChange={(e) => setQuickQuery(e.target.value)}
              placeholder="Search patients by name, MRN or phone…"
              className="h-9 w-full rounded-lg border border-zinc-200 bg-zinc-50 pl-9 pr-3 text-sm outline-none transition-colors focus:border-teal-500 focus:bg-white"
            />
          </form>

          <div className="ml-auto flex items-center gap-2">
            <NotificationBell />
            <details className="relative">
              <summary className="flex cursor-pointer list-none items-center gap-2 rounded-lg p-1.5 transition-colors hover:bg-zinc-100">
                <span className="flex size-8 items-center justify-center rounded-full bg-teal-100 text-teal-800">
                  <UserRound className="size-4" />
                </span>
                <span className="hidden text-left sm:block">
                  <span className="block text-xs font-semibold text-zinc-900">{name}</span>
                  <span className="block text-[10px] capitalize text-zinc-500">
                    {user?.role?.replaceAll("_", " ")}
                  </span>
                </span>
                <ChevronDown className="size-3 text-zinc-500" />
              </summary>
              <div className="absolute right-0 mt-2 w-52 rounded-xl border border-zinc-200 bg-white p-1.5 shadow-lg">
                <Link href="/organization" className="block rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100">
                  Workspace & subscription
                </Link>
                <Link href="/change-password" className="block rounded-lg px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100">
                  Change password
                </Link>
                <div className="my-1 border-t border-zinc-100" />
                <button
                  type="button"
                  onClick={logout}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  <LogOut className="size-4" />
                  Sign out
                </button>
              </div>
            </details>
          </div>
        </header>

        {user?.emailVerified === false && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-xs text-amber-900 sm:px-6">
            <span className="inline-flex items-center gap-2">
              <MailWarning className="size-4 shrink-0 text-amber-700" />
              Please verify your email address ({user.email}) to secure your clinic workspace.
            </span>
            <button
              type="button"
              disabled={resending}
              onClick={resendVerification}
              className="rounded-md border border-amber-300 bg-white px-2.5 py-1 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-60"
            >
              {resending ? "Sending…" : "Resend verification email"}
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 xl:p-8">
          <div className="animate-page-enter mx-auto max-w-7xl">
            {(title || actions) && (
              <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
                <div className="min-w-0">
                  {showBreadcrumbs && (
                    <nav aria-label="Breadcrumb" className="mb-1 flex items-center gap-1.5 text-xs text-zinc-500">
                      <Link href="/dashboard" className="hover:text-teal-700">Dashboard</Link>
                      {segments.slice(0, 2).map((seg, idx) => (
                        <span key={`${seg}-${idx}`} className="inline-flex items-center gap-1.5">
                          <span className="text-zinc-300">/</span>
                          <span className="text-zinc-700">{seg.length > 20 ? "Details" : segmentLabel(seg)}</span>
                        </span>
                      ))}
                    </nav>
                  )}
                  {title && <h1 className="text-2xl font-bold tracking-tight text-zinc-950">{title}</h1>}
                  {subtitle && <p className="mt-1 text-sm text-zinc-500">{subtitle}</p>}
                </div>
                {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
