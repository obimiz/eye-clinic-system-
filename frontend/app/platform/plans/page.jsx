"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Info, Layers, Pencil, Plus } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell, { usePlatformOperator } from "@/components/platform/PlatformShell";
import FormField from "@/components/shared/FormField";
import EmptyState from "@/components/shared/EmptyState";
import StatusBadge from "@/components/shared/StatusBadge";
import { useToast } from "@/components/shared/ToastProvider";
import { formatMoney } from "@/components/platform/formatters";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

const CURRENCIES = ["NGN", "USD", "GBP", "EUR"];

const EMPTY_FORM = {
  name: "",
  code: "",
  description: "",
  featuresText: "",
  currency: "NGN",
  priceMajor: "15000",
  billingInterval: "MONTHLY",
  trialDays: "14",
  maxBranches: "1",
  maxStaff: "10",
  maxPatients: "500",
  isActive: true,
  isPublic: true,
  isDefault: false,
};

function planToForm(plan) {
  return {
    name: plan.name || "",
    code: plan.code || "",
    description: plan.description || "",
    featuresText: Array.isArray(plan.features) ? plan.features.join("\n") : "",
    currency: plan.currency || "NGN",
    priceMajor: typeof plan.priceMinor === "number" ? String(plan.priceMinor / 100) : "0",
    billingInterval: plan.billingInterval || "MONTHLY",
    trialDays: String(plan.trialDays ?? 14),
    maxBranches: plan.limits?.maxBranches != null ? String(plan.limits.maxBranches) : "",
    maxStaff: plan.limits?.maxStaff != null ? String(plan.limits.maxStaff) : "",
    maxPatients: plan.limits?.maxPatients != null ? String(plan.limits.maxPatients) : "",
    isActive: plan.isActive !== false,
    isPublic: plan.isPublic !== false,
    isDefault: Boolean(plan.isDefault),
  };
}

function PlanEditorDialog({ open, onOpenChange, editingPlan, onSaved }) {
  const toast = useToast();
  const isEdit = Boolean(editingPlan);
  const [form, setForm] = useState(() => (editingPlan ? planToForm(editingPlan) : EMPTY_FORM));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const parsedPriceMinor = Math.max(0, Math.round(Number(form.priceMajor || 0) * 100));
  const formattedPreview = formatMoney(parsedPriceMinor, form.currency);

  const submit = async (e) => {
    e.preventDefault();
    setError("");

    const cleanName = form.name.trim();
    const cleanCode = form.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "_");
    const trialNum = Number(form.trialDays);

    if (!cleanName) {
      setError("Plan name is required.");
      return;
    }
    if (!isEdit && !cleanCode) {
      setError("Plan code is required (e.g. STARTER, PROFESSIONAL).");
      return;
    }
    if (Number.isNaN(Number(form.priceMajor)) || Number(form.priceMajor) < 0) {
      setError("Price must be 0 or greater.");
      return;
    }
    if (!Number.isInteger(trialNum) || trialNum < 0 || trialNum > 365) {
      setError("Trial duration must be a whole number between 0 and 365 days.");
      return;
    }

    const limits = {};
    for (const [field, label] of [
      ["maxBranches", "Maximum branches"],
      ["maxStaff", "Maximum staff"],
      ["maxPatients", "Maximum monthly patients"],
    ]) {
      const raw = String(form[field] || "").trim();
      if (raw !== "") {
        const num = Number(raw);
        if (!Number.isInteger(num) || num < 1) {
          setError(`${label} must be a whole number of at least 1, or left blank for unlimited.`);
          return;
        }
        limits[field] = num;
      }
    }

    const features = form.featuresText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);

    const payload = {
      name: cleanName,
      ...(isEdit ? {} : { code: cleanCode }),
      description: form.description.trim(),
      features,
      currency: form.currency,
      priceMinor: parsedPriceMinor,
      billingInterval: form.billingInterval,
      trialDays: trialNum,
      limits,
      isActive: Boolean(form.isActive),
      isPublic: Boolean(form.isPublic),
      isDefault: Boolean(form.isDefault),
    };

    setSaving(true);
    try {
      if (isEdit) {
        await platformApi.patch(`/platform/plans/${editingPlan._id}`, payload);
        toast.success("Plan updated", `${cleanName} settings saved. Existing subscriptions keep their historical pricing.`);
      } else {
        await platformApi.post("/platform/plans", payload);
        toast.success("Plan created", `${cleanName} (${cleanCode}) is ready.`);
      }
      onOpenChange(false);
      await onSaved();
    } catch (err) {
      setError(err.response?.data?.message || `Unable to ${isEdit ? "update" : "create"} subscription plan.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto bg-white sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="text-lg font-semibold text-zinc-950">
            {isEdit ? `Edit Plan — ${editingPlan.name}` : "Create Subscription Plan"}
          </DialogTitle>
          <DialogDescription className="text-zinc-600">
            {isEdit
              ? "Update pricing, quotas, or availability. Active subscribers retain their historical subscribed price snapshot."
              : "Configure a new SaaS subscription tier for EyeClinic Cloud workspaces."}
          </DialogDescription>
        </DialogHeader>

        <form method="post" onSubmit={submit} className="space-y-6 pt-2">
          {/* Group 1: Plan Information */}
          <section className="space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Plan Information</h3>
              <p className="text-xs text-zinc-500">Customer-facing name, unique internal code, and included capabilities.</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Plan Name" htmlFor="plan-name" required helper="Shown on clinic billing and upgrade screens.">
                <Input
                  id="plan-name"
                  required
                  placeholder="e.g. Professional"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                />
              </FormField>

              <FormField
                label="Plan Code"
                htmlFor="plan-code"
                required={!isEdit}
                helper={isEdit ? "Plan code is locked after creation to preserve references." : "Unique uppercase identifier (e.g. STARTER, PRO_MONTHLY)."}
              >
                <Input
                  id="plan-code"
                  required={!isEdit}
                  disabled={isEdit}
                  placeholder="e.g. PROFESSIONAL"
                  value={form.code}
                  onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                  className="font-mono uppercase"
                />
              </FormField>

              <FormField label="Description" htmlFor="plan-desc" className="sm:col-span-2" helper="Brief summary describing who this tier is best suited for.">
                <Input
                  id="plan-desc"
                  placeholder="e.g. For growing multi-branch clinics with optical and inventory modules"
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                />
              </FormField>

              <FormField label="Included Features" htmlFor="plan-features" className="sm:col-span-2" helper="Optional. Enter one highlight per line.">
                <textarea
                  id="plan-features"
                  rows={3}
                  placeholder={"Full clinical encounters & eye examinations\nOptical shop & inventory tracking\nPriority support"}
                  value={form.featuresText}
                  onChange={(e) => setForm((f) => ({ ...f, featuresText: e.target.value }))}
                  className="w-full rounded-lg border border-input bg-white px-3 py-2 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/25"
                />
              </FormField>
            </div>
          </section>

          {/* Group 2: Pricing & Billing */}
          <section className="space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">Pricing & Billing</h3>
                <p className="text-xs text-zinc-500">Stored accurately in integer minor units (e.g. kobo/cents).</p>
              </div>
              <span className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800">
                Preview: {formattedPreview} / {form.billingInterval === "YEARLY" ? "year" : "month"}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label="Currency" htmlFor="plan-currency" required>
                <select
                  id="plan-currency"
                  value={form.currency}
                  onChange={(e) => setForm((f) => ({ ...f, currency: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/25"
                >
                  {CURRENCIES.map((cur) => (
                    <option key={cur} value={cur}>{cur}</option>
                  ))}
                </select>
              </FormField>

              <FormField
                label={`Subscription Price (${form.currency})`}
                htmlFor="plan-price"
                required
                helper="Enter major units (e.g. 40000 for ₦40,000). Use 0 for free tier."
              >
                <Input
                  id="plan-price"
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.priceMajor}
                  onChange={(e) => setForm((f) => ({ ...f, priceMajor: e.target.value }))}
                />
              </FormField>

              <FormField label="Billing Cycle" htmlFor="plan-interval" required>
                <select
                  id="plan-interval"
                  value={form.billingInterval}
                  onChange={(e) => setForm((f) => ({ ...f, billingInterval: e.target.value }))}
                  className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/25"
                >
                  <option value="MONTHLY">Monthly recurring</option>
                  <option value="YEARLY">Yearly recurring</option>
                </select>
              </FormField>

              <FormField
                label="Free Trial Duration (Days)"
                htmlFor="plan-trial"
                required
                helper="Between 0 and 365 days. Set 0 for no trial."
              >
                <Input
                  id="plan-trial"
                  required
                  type="number"
                  min="0"
                  max="365"
                  value={form.trialDays}
                  onChange={(e) => setForm((f) => ({ ...f, trialDays: e.target.value }))}
                />
              </FormField>
            </div>
          </section>

          {/* Group 3: Usage Limits */}
          <section className="space-y-4 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Usage Limits</h3>
              <p className="text-xs text-zinc-500">
                Leave any quota field blank to allow unlimited usage under this plan.
              </p>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <FormField label="Maximum Branches" htmlFor="plan-branches" helper="Blank = unlimited">
                <Input
                  id="plan-branches"
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={form.maxBranches}
                  onChange={(e) => setForm((f) => ({ ...f, maxBranches: e.target.value }))}
                />
              </FormField>

              <FormField label="Maximum Active Staff" htmlFor="plan-staff" helper="Blank = unlimited">
                <Input
                  id="plan-staff"
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={form.maxStaff}
                  onChange={(e) => setForm((f) => ({ ...f, maxStaff: e.target.value }))}
                />
              </FormField>

              <FormField label="Monthly Patients" htmlFor="plan-patients" helper="Blank = unlimited">
                <Input
                  id="plan-patients"
                  type="number"
                  min="1"
                  placeholder="Unlimited"
                  value={form.maxPatients}
                  onChange={(e) => setForm((f) => ({ ...f, maxPatients: e.target.value }))}
                />
              </FormField>
            </div>
          </section>

          {/* Group 4: Plan Availability */}
          <section className="space-y-3 rounded-xl border border-zinc-200/80 bg-zinc-50/50 p-4">
            <div>
              <h3 className="text-sm font-semibold text-zinc-900">Plan Availability</h3>
              <p className="text-xs text-zinc-500">Control whether this plan is active, visible to clinics, or default.</p>
            </div>

            <label className="flex items-start gap-2.5 text-sm text-zinc-800">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                className="mt-1 size-4 rounded border-zinc-300 accent-teal-600"
              />
              <span>
                <strong className="font-medium">Active plan</strong>
                <span className="block text-xs text-zinc-500">Allow platform operators and billing workflows to assign this plan.</span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-zinc-800">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm((f) => ({ ...f, isPublic: e.target.checked }))}
                className="mt-1 size-4 rounded border-zinc-300 accent-teal-600"
              />
              <span>
                <strong className="font-medium">Publicly listed</strong>
                <span className="block text-xs text-zinc-500">Display in self-service clinic upgrade options. Uncheck for private enterprise tiers.</span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-sm text-zinc-800">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(e) => setForm((f) => ({ ...f, isDefault: e.target.checked }))}
                className="mt-1 size-4 rounded border-zinc-300 accent-teal-600"
              />
              <span>
                <strong className="font-medium">Default onboarding plan</strong>
                <span className="block text-xs text-zinc-500">Mark as the recommended baseline tier for new clinic registrations.</span>
              </span>
            </label>
          </section>

          {error && (
            <p role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {error}
            </p>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" disabled={saving} onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving…" : isEdit ? "Save plan changes" : "Create subscription plan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function PlansContent() {
  const { operator } = usePlatformOperator();
  const toast = useToast();
  const isOwner = operator?.role === "PLATFORM_OWNER";
  const canEdit = ["PLATFORM_OWNER", "PLATFORM_ADMIN"].includes(operator?.role);

  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.get("/platform/plans");
      setPlans(res.data.plans || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load subscription plans");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const toggleActive = async (plan) => {
    try {
      await platformApi.patch(`/platform/plans/${plan._id}`, { isActive: !plan.isActive });
      toast.success("Plan updated", `${plan.name} is now ${plan.isActive ? "inactive" : "active"}.`);
      await load();
    } catch (err) {
      toast.error("Update failed", err.response?.data?.message || "Unable to update plan");
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-teal-200/70 bg-teal-50/60 px-4 py-3 text-xs text-teal-900">
        <span className="inline-flex items-center gap-2">
          <Info className="size-4 shrink-0 text-teal-700" />
          Updating plan prices only affects future or newly changed subscriptions. Active subscribers retain their historical subscribed price.
        </span>
        {isOwner && (
          <Button
            size="sm"
            onClick={() => {
              setEditingPlan(null);
              setDialogOpen(true);
            }}
          >
            <Plus className="size-4" />
            Create Plan
          </Button>
        )}
      </div>

      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}

      {loading && !plans.length ? (
        <div className="grid gap-4 md:grid-cols-3 animate-pulse">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-56 rounded-xl bg-white border border-zinc-200" />
          ))}
        </div>
      ) : plans.length ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {plans.map((plan) => (
            <Card key={plan._id} className="bg-white transition-shadow hover:shadow-md">
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2">
                      <span>{plan.name}</span>
                      {plan.isDefault && (
                        <span className="rounded-full bg-teal-100 px-2 py-0.5 text-[10px] font-semibold uppercase text-teal-800">
                          Default
                        </span>
                      )}
                    </CardTitle>
                    <CardDescription className="font-mono text-xs">{plan.code}</CardDescription>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <StatusBadge status={plan.isActive ? "active" : "disabled"} label={plan.isActive ? "Active" : "Inactive"} />
                    {!plan.isPublic && <StatusBadge status="draft" label="Private" />}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <p className="text-3xl font-bold tracking-tight text-zinc-950">
                    {formatMoney(plan.priceMinor, plan.currency)}
                    <span className="text-xs font-normal text-zinc-500">
                      {" "}/ {plan.billingInterval === "YEARLY" ? "year" : "month"}
                    </span>
                  </p>
                  {plan.description && <p className="text-xs leading-relaxed text-zinc-600">{plan.description}</p>}

                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-zinc-100 bg-zinc-50 p-3 text-xs text-zinc-700">
                    <div>Trial: <strong>{plan.trialDays ?? 0} days</strong></div>
                    <div>Branches: <strong>{plan.limits?.maxBranches ?? "Unlimited"}</strong></div>
                    <div>Staff: <strong>{plan.limits?.maxStaff ?? "Unlimited"}</strong></div>
                    <div>Patients/mo: <strong>{plan.limits?.maxPatients ?? "Unlimited"}</strong></div>
                  </div>

                  {Array.isArray(plan.features) && plan.features.length > 0 && (
                    <ul className="space-y-1 text-xs text-zinc-600">
                      {plan.features.slice(0, 4).map((feat) => (
                        <li key={feat} className="flex items-start gap-1.5">
                          <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-teal-600" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                {canEdit && (
                  <div className="flex items-center gap-2 border-t border-zinc-100 pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      className="flex-1"
                      onClick={() => {
                        setEditingPlan(plan);
                        setDialogOpen(true);
                      }}
                    >
                      <Pencil className="size-3.5" />
                      Edit Plan
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => toggleActive(plan)}>
                      {plan.isActive ? "Deactivate" : "Activate"}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={Layers}
          title="No subscription plans configured"
          description="Create your first pricing tier to define recurring billing amounts, trial periods, and clinic usage limits."
          actionLabel={isOwner ? "Create first plan" : undefined}
          onAction={
            isOwner
              ? () => {
                  setEditingPlan(null);
                  setDialogOpen(true);
                }
              : undefined
          }
        />
      )}

      <PlanEditorDialog
        key={`${editingPlan?._id || "new"}-${dialogOpen ? "open" : "closed"}`}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        editingPlan={editingPlan}
        onSaved={load}
      />
    </>
  );
}

export default function PlatformPlansPage() {
  return (
    <PlatformShell title="Subscription Plans" subtitle="Manage SaaS pricing tiers, billing cycles, trial durations and usage limits">
      <PlansContent />
    </PlatformShell>
  );
}
