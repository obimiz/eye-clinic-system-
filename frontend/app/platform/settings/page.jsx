"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, ShieldAlert } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell, { usePlatformOperator } from "@/components/platform/PlatformShell";
import ConfirmActionDialog from "@/components/platform/ConfirmActionDialog";
import { useToast } from "@/components/shared/ToastProvider";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function PlatformSettingsContent() {
  const { operator } = usePlatformOperator();
  const toast = useToast();
  const isOwner = operator?.role === "PLATFORM_OWNER";

  const [settings, setSettings] = useState({
    defaultTrialDays: 14,
    supportEmail: "support@eyeclinic.com",
    enforceEmailVerificationInProduction: true,
  });
  const [integrations, setIntegrations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    platformApi
      .get("/platform/settings")
      .then((res) => {
        if (!active) return;
        if (res.data.settings) setSettings(res.data.settings);
        setIntegrations(res.data.integrations || null);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Unable to load platform settings");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveSettings = async () => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const res = await platformApi.patch("/platform/settings", {
        defaultTrialDays: Number(settings.defaultTrialDays),
        supportEmail: settings.supportEmail,
        enforceEmailVerificationInProduction: Boolean(settings.enforceEmailVerificationInProduction),
      });
      if (res.data.settings) setSettings(res.data.settings);
      setConfirmOpen(false);
      setMessage("Platform settings saved.");
      toast.success("Settings saved", "Onboarding and trial policy updated.");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update platform settings");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {message && <p className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">{message}</p>}

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2 animate-pulse">
          <div className="h-64 rounded-xl bg-white ring-1 ring-zinc-200" />
          <div className="h-64 rounded-xl bg-white ring-1 ring-zinc-200" />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="bg-white">
            <CardHeader>
              <CardTitle>Onboarding & Trial Policy</CardTitle>
              <CardDescription>Controls applied to newly registered clinic workspaces</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Default Free Trial Duration (days)</label>
                <Input
                  type="number"
                  min={1}
                  max={365}
                  disabled={!isOwner}
                  value={settings.defaultTrialDays}
                  onChange={(e) => setSettings((s) => ({ ...s, defaultTrialDays: Number(e.target.value) }))}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-zinc-700">Platform Support Email</label>
                <Input
                  type="email"
                  disabled={!isOwner}
                  value={settings.supportEmail}
                  onChange={(e) => setSettings((s) => ({ ...s, supportEmail: e.target.value }))}
                />
              </div>

              <label className="flex items-start gap-2.5 text-sm text-zinc-700">
                <input
                  type="checkbox"
                  disabled={!isOwner}
                  checked={Boolean(settings.enforceEmailVerificationInProduction)}
                  onChange={(e) =>
                    setSettings((s) => ({ ...s, enforceEmailVerificationInProduction: e.target.checked }))
                  }
                  className="mt-1 rounded border-zinc-300"
                />
                <span>
                  Enforce email verification for new clinic owners in production
                  <span className="block text-xs text-zinc-500">
                    Development onboarding remains usable without SMTP configured.
                  </span>
                </span>
              </label>

              {isOwner ? (
                <Button
                  type="button"
                  className="bg-teal-700 hover:bg-teal-600 text-white"
                  onClick={() => setConfirmOpen(true)}
                >
                  Save Settings
                </Button>
              ) : (
                <p className="text-xs text-zinc-500">Only a Platform Owner may modify platform-wide settings.</p>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white">
            <CardHeader>
              <CardTitle>Integration & Security Readiness</CardTitle>
              <CardDescription>Sanitized runtime configuration status (secrets are never exposed)</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex items-center justify-between rounded-lg border border-zinc-100 bg-zinc-50 px-3.5 py-2.5">
                <div>
                  <p className="font-medium text-zinc-900">SMTP Email Service</p>
                  <p className="text-xs text-zinc-500">
                    {integrations?.smtpConfigured
                      ? "Configured for password resets & email verification"
                      : `Unconfigured (missing: ${(integrations?.smtpMissing || []).join(", ")})`}
                  </p>
                </div>
                {integrations?.smtpConfigured ? (
                  <CheckCircle2 className="size-5 text-emerald-600 shrink-0" />
                ) : (
                  <ShieldAlert className="size-5 text-amber-600 shrink-0" />
                )}
              </div>

              <div className="flex items-center justify-between rounded-lg border border-zinc-100 bg-zinc-50 px-3.5 py-2.5">
                <div>
                  <p className="font-medium text-zinc-900">Flutterwave Billing</p>
                  <p className="text-xs text-zinc-500">
                    {integrations?.flutterwaveConfigured ? "API keys & webhook hash present" : "Not configured in backend/.env"}
                  </p>
                </div>
                {integrations?.flutterwaveConfigured ? (
                  <CheckCircle2 className="size-5 text-emerald-600 shrink-0" />
                ) : (
                  <ShieldAlert className="size-5 text-amber-600 shrink-0" />
                )}
              </div>

              <div className="rounded-lg border border-zinc-100 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600 space-y-1">
                <p>Runtime Environment: <strong className="uppercase text-zinc-900">{integrations?.environment || "development"}</strong></p>
                <p>Platform & Clinic Auth: <strong className="text-zinc-900">Isolated HTTP-only cookies + CSRF double-submit</strong></p>
                <p>Clinical Data Confidentiality: <strong className="text-zinc-900">No clinical/patient endpoints exposed on /api/v1/platform</strong></p>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Save platform settings?"
        description="These onboarding and trial defaults will apply immediately to newly registered clinics."
        confirmLabel="Save changes"
        loading={saving}
        onConfirm={saveSettings}
      />
    </>
  );
}

export default function PlatformSettingsPage() {
  return (
    <PlatformShell title="Settings" subtitle="Configure global trial defaults and inspect platform integration readiness">
      <PlatformSettingsContent />
    </PlatformShell>
  );
}
