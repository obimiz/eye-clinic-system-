"use client";

import Link from "next/link";
import { usePermissions } from "@/context/PermissionContext";
import {
  Activity,
  Bell,
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  ClipboardPlus,
  CreditCard,
  FileText,
  Glasses,
  ListOrdered,
  Microscope,
  Package,
  Pill,
  Receipt,
  Settings,
  ShieldCheck,
  UserCog,
  Users,
  X,
} from "lucide-react";

const NAV_GROUPS = [
  {
    label: "Clinical",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: Activity, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse", "receptionist", "cashier", "manager", "auditor"], perms: ["dashboard.read", "dashboard.view"] },
      { href: "/patients", label: "Patients", icon: Users, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse", "receptionist", "cashier", "pharmacist", "optician", "technician", "manager"], perms: ["patient.read", "patients.view"] },
      { href: "/appointments", label: "Appointments", icon: CalendarDays, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse", "receptionist", "manager"], perms: ["appointment.read", "appointments.view"] },
      { href: "/appointments/queue", label: "Waiting Queue", icon: ListOrdered, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse", "receptionist", "manager"], perms: ["appointment.queue", "appointments.queue", "appointment.read"] },
      { href: "/consultations", label: "Consultations", icon: ClipboardPlus, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse"], perms: ["encounter.read", "consultations.view"] },
      { href: "/eye-examinations", label: "Eye Examinations", icon: Microscope, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse", "technician"], perms: ["diagnostic.read", "eye_examinations.view"] },
      { href: "/prescriptions", label: "Prescriptions", icon: Pill, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse", "pharmacist", "optician"], perms: ["prescription.read", "prescriptions.view"] },
    ],
  },
  {
    label: "Commercial",
    items: [
      { href: "/billing", label: "Billing & Payments", icon: Receipt, roles: ["admin", "receptionist", "cashier", "manager", "auditor"], perms: ["billing.read", "billing.invoices.view"] },
      { href: "/optical", label: "Optical Shop", icon: Glasses, roles: ["admin", "receptionist", "optician", "manager"], perms: ["optical.read", "optical.orders.view"] },
      { href: "/inventory", label: "Inventory", icon: Package, roles: ["admin", "pharmacist", "optician", "manager"], perms: ["inventory.read", "inventory.view"] },
      { href: "/reports", label: "Reports", icon: FileText, roles: ["admin", "manager", "auditor"], perms: ["report.read", "reports.view"] },
    ],
  },
  {
    label: "Administration",
    items: [
      { href: "/staff", label: "Staff", icon: UserCog, roles: ["admin"], perms: ["staff.view"] },
      { href: "/settings/roles", label: "Roles & Permissions", icon: ShieldCheck, roles: ["admin"], perms: ["roles.view"] },
      { href: "/branches", label: "Branches", icon: Building2, roles: ["admin"], perms: ["branches.view", "settings.manage"] },
      { href: "/security", label: "Audit & Security", icon: ShieldCheck, roles: ["admin", "auditor"], perms: ["audit.read", "settings.manage"] },
      { href: "/notifications", label: "Notifications", icon: Bell, roles: ["admin", "doctor", "ophthalmologist", "optometrist", "nurse", "receptionist", "cashier", "manager", "auditor"], perms: ["notifications.view", "dashboard.read"] },
      { href: "/organization", label: "Subscription", icon: CreditCard, roles: ["admin"], perms: ["settings.manage"] },
      { href: "/settings", label: "Clinic Settings", icon: Settings, roles: ["admin"], perms: ["settings.manage", "settings.view"] },
    ],
  },
];

export default function DashboardSidebar({ open, onClose, collapsed = false, onToggleCollapse, pathname, user }) {
  const { canAny, loading: permissionsLoading } = usePermissions();
  const clinicName = user?.tenant?.name || "EyeClinic";
  const branchName = user?.currentBranch?.name || "All branches";
  const name = `${user?.firstName || "Staff"} ${user?.lastName || ""}`.trim();

  const isRouteActive = (href) => {
    if (href === "/appointments" && pathname.startsWith("/appointments/queue")) return false;
    if (href === "/settings" && pathname.startsWith("/settings/roles")) return false;
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  return (
    <>
      {open && (
        <button
          type="button"
          aria-label="Close sidebar"
          onClick={onClose}
          className="fixed inset-0 z-30 bg-slate-950/40 backdrop-blur-[1px] lg:hidden"
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-zinc-200 bg-white transition-all duration-200 lg:sticky lg:top-0 lg:h-screen ${
          open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        } ${collapsed ? "lg:w-[72px]" : "w-64"}`}
      >
        <div className="flex h-16 items-center justify-between border-b border-zinc-200 px-4">
          <Link href="/dashboard" className="flex items-center gap-2.5 overflow-hidden">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-white shadow-2xs">
              <Activity className="size-4" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <span className="block truncate text-sm font-bold text-zinc-950">EyeClinic</span>
                <span className="block truncate text-[10px] font-medium text-teal-700">{clinicName}</span>
              </div>
            )}
          </Link>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-500 hover:bg-zinc-100 lg:hidden"
          >
            <X className="size-5" />
          </button>
          {onToggleCollapse && (
            <button
              type="button"
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              onClick={onToggleCollapse}
              className="hidden rounded-md p-1 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700 lg:inline-flex"
            >
              {collapsed ? <ChevronRight className="size-4" /> : <ChevronLeft className="size-4" />}
            </button>
          )}
        </div>

        <nav aria-label="Clinic navigation" className="flex-1 space-y-5 overflow-y-auto px-2.5 py-4">
          {NAV_GROUPS.map((group) => {
            const visibleItems = group.items.filter(
              (item) =>
                item.roles.includes(user?.role) &&
                (user?.role === "admin" || (!permissionsLoading && canAny(item.perms)))
            );
            if (!visibleItems.length) return null;
            return (
              <div key={group.label} className="space-y-1">
                {!collapsed && (
                  <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                    {group.label}
                  </p>
                )}
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  const active = isRouteActive(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      title={collapsed ? item.label : undefined}
                      className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                        active
                          ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200/70"
                          : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
                      } ${collapsed ? "justify-center px-2" : ""}`}
                    >
                      <Icon className={`size-4 shrink-0 ${active ? "text-teal-700" : "text-zinc-400"}`} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="border-t border-zinc-200 p-3">
          <div className={`flex items-center gap-2.5 ${collapsed ? "justify-center" : ""}`}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-600 text-sm font-semibold text-white">
              {clinicName.slice(0, 1).toUpperCase()}
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-xs font-semibold text-zinc-900">{name}</p>
                <p className="truncate text-[11px] capitalize text-zinc-500">
                  {user?.role?.replaceAll("_", " ")} · {branchName}
                </p>
              </div>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
