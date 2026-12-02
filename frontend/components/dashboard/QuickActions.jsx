"use client";

import Link from "next/link";
import { CalendarPlus, ClipboardPlus, FilePlus2, ListOrdered, Receipt, UserPlus, WalletCards } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { usePermissions } from "@/context/PermissionContext";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

const QUICK_ACTIONS = [
  { label: "Register patient", href: "/patients/new", icon: UserPlus, perms: ["patient.demographics.write", "patients.create"] },
  { label: "Book appointment", href: "/appointments/new", icon: CalendarPlus, perms: ["appointment.write", "appointments.create"] },
  { label: "Waiting queue", href: "/appointments/queue", icon: ListOrdered, perms: ["appointment.queue", "appointment.read"] },
  { label: "Eye examination", href: "/eye-examinations/new", icon: ClipboardPlus, perms: ["diagnostic.write", "eye_examinations.create"] },
  { label: "New prescription", href: "/prescriptions/new", icon: FilePlus2, perms: ["prescription.write", "prescriptions.create"] },
  { label: "Create invoice", href: "/billing/invoices/new", icon: Receipt, perms: ["billing.write", "billing.invoices.create"] },
  { label: "Outstanding bills", href: "/billing/outstanding", icon: WalletCards, perms: ["billing.read", "billing.invoices.view"] },
];

export default function QuickActions() {
  const { user } = useAuth();
  const { canAny, loading } = usePermissions();

  const visible = QUICK_ACTIONS.filter(
    (item) => user?.role === "admin" || (!loading && canAny(item.perms))
  ).slice(0, 6);

  if (!visible.length) return null;

  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="text-base">Quick actions</CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {visible.map(({ label, href, icon: Icon }) => (
          <Link
            key={label}
            href={href}
            className="group flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white p-3 text-center text-xs font-medium text-zinc-700 transition-all duration-150 hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-900"
          >
            <Icon className="size-5 text-teal-600 transition-transform duration-150 group-hover:scale-105" />
            <span>{label}</span>
          </Link>
        ))}
      </CardContent>
    </Card>
  );
}
