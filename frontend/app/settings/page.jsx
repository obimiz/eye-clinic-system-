"use client";

import Link from "next/link";
import {
  Bell,
  Building2,
  CalendarClock,
  Clock,
  CreditCard,
  Palette,
  Phone,
  Printer,
  Sliders,
} from "lucide-react";
import AppShell from "@/components/shared/AppShell";
import { Card, CardContent } from "@/components/ui/card";

const SECTIONS = [
  { slug: "general", title: "General", desc: "Clinic identity, registration details and overview", icon: Building2 },
  { slug: "branding", title: "Branding", desc: "Clinic logo, accent color and printed headers", icon: Palette },
  { slug: "contact", title: "Contact & Address", desc: "Phones, clinic email and physical address", icon: Phone },
  { slug: "working-hours", title: "Working Hours", desc: "Opening days, consultation hours and breaks", icon: Clock },
  { slug: "appointments", title: "Appointments", desc: "Default slot duration, booking rules and walk-ins", icon: CalendarClock },
  { slug: "billing", title: "Billing", desc: "Currency, tax rules and discount approvals", icon: CreditCard },
  { slug: "receipts", title: "Receipts & Prints", desc: "Invoice footer, prescription and receipt layout", icon: Printer },
  { slug: "notifications", title: "Notifications", desc: "Appointment and follow-up reminder preferences", icon: Bell },
  { slug: "preferences", title: "Preferences", desc: "Timezone, date format and regional defaults", icon: Sliders },
];

export default function ClinicSettingsPage() {
  return (
    <AppShell title="Clinic Settings" subtitle="Configure workspace branding, operational hours, billing and preferences">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {SECTIONS.map(({ slug, title, desc, icon: Icon }) => (
          <Link key={slug} href={`/settings/${slug}`} className="group block">
            <Card className="h-full bg-white transition-all duration-150 group-hover:border-teal-300 group-hover:shadow-sm">
              <CardContent className="flex items-start gap-3.5 pt-1">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-700 ring-1 ring-teal-200/60 transition-colors group-hover:bg-teal-600 group-hover:text-white">
                  <Icon className="size-5" />
                </span>
                <div>
                  <h2 className="font-semibold text-zinc-950 group-hover:text-teal-800">{title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-500">{desc}</p>
                </div>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </AppShell>
  );
}
