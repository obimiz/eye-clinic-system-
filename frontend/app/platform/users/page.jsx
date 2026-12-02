"use client";

import { useCallback, useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import platformApi from "@/lib/platformApi";
import PlatformShell, { usePlatformOperator } from "@/components/platform/PlatformShell";
import ConfirmActionDialog from "@/components/platform/ConfirmActionDialog";
import FormField from "@/components/shared/FormField";
import { useToast } from "@/components/shared/ToastProvider";
import { formatDateTime, getStatusBadgeStyle } from "@/components/platform/formatters";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function PlatformUsersContent() {
  const { operator } = usePlatformOperator();
  const toast = useToast();
  const isOwner = operator?.role === "PLATFORM_OWNER";

  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [pendingAction, setPendingAction] = useState(null);
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "PLATFORM_ADMIN" });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await platformApi.get("/platform/users");
      setUsers(res.data.users || []);
      setError("");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to load platform users");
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

  const createUser = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await platformApi.post("/platform/users", form);
      setCreateOpen(false);
      setForm({ name: "", email: "", password: "", role: "PLATFORM_ADMIN" });
      setMessage("Platform operator created.");
      toast.success("Operator created", `${form.name} can now sign in at /platform/login.`);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create platform user");
    } finally {
      setSaving(false);
    }
  };

  const applyUpdate = async (id, payload, successLabel) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await platformApi.patch(`/platform/users/${id}`, payload);
      setPendingAction(null);
      setMessage(successLabel);
      toast.success("Operator updated", successLabel);
      await load();
    } catch (err) {
      setError(err.response?.data?.message || "Unable to update platform user");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-zinc-600">
          Platform operator accounts are isolated from clinic users and cannot access confidential clinical records.
        </p>
        {isOwner && (
          <Button size="sm" className="bg-teal-700 hover:bg-teal-600 text-white" onClick={() => setCreateOpen(true)}>
            <UserPlus className="mr-1.5 size-4" />
            Add Platform Operator
          </Button>
        )}
      </div>

      {error && <p className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">{error}</p>}
      {message && <p className="rounded-lg border border-teal-200 bg-teal-50 p-3 text-sm text-teal-800">{message}</p>}

      <Card className="bg-white">
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-zinc-50/80 text-left text-xs font-medium uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-3">Operator</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Last Login</th>
                  {isOwner && <th className="px-4 py-3 text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {loading && !users.length ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td colSpan={5} className="px-4 py-4"><div className="h-5 rounded bg-zinc-100" /></td>
                    </tr>
                  ))
                ) : users.length ? (
                  users.map((row) => {
                    const isSelf = String(row._id) === String(operator?.id);
                    return (
                      <tr key={row._id} className="hover:bg-zinc-50/70">
                        <td className="px-4 py-3">
                          <div className="font-medium text-zinc-950">
                            {row.name} {isSelf && <span className="ml-1 text-xs text-teal-700">(You)</span>}
                          </div>
                          <div className="text-xs text-zinc-500">{row.email}</div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="rounded bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700">
                            {row.role?.replaceAll("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium ${getStatusBadgeStyle(row.status)}`}>
                            {row.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-500">{formatDateTime(row.lastLoginAt)}</td>
                        {isOwner && (
                          <td className="px-4 py-3 text-right">
                            {!isSelf && (
                              <Button
                                size="xs"
                                variant={row.status === "ACTIVE" ? "destructive" : "outline"}
                                onClick={() =>
                                  setPendingAction({
                                    id: row._id,
                                    title: `${row.status === "ACTIVE" ? "Disable" : "Re-enable"} ${row.name}?`,
                                    description:
                                      row.status === "ACTIVE"
                                        ? `This will immediately block ${row.email} from accessing the platform console.`
                                        : `Restore platform console access for ${row.email}.`,
                                    confirmLabel: row.status === "ACTIVE" ? "Disable account" : "Re-enable",
                                    destructive: row.status === "ACTIVE",
                                    payload: { status: row.status === "ACTIVE" ? "DISABLED" : "ACTIVE" },
                                    successLabel: `${row.name} marked ${row.status === "ACTIVE" ? "DISABLED" : "ACTIVE"}.`,
                                  })
                                }
                              >
                                {row.status === "ACTIVE" ? "Disable" : "Enable"}
                              </Button>
                            )}
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-sm text-zinc-500">No platform users found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle>Add Platform Operator</DialogTitle>
            <DialogDescription>Platform registration is private and restricted to Platform Owners.</DialogDescription>
          </DialogHeader>
          <form method="post" onSubmit={createUser} className="space-y-4">
            <FormField label="Full Name" htmlFor="pu-name" required>
              <Input id="pu-name" required placeholder="e.g. Chinedu Eze" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
            </FormField>
            <FormField label="Work Email" htmlFor="pu-email" required>
              <Input id="pu-email" required type="email" placeholder="admin@eyeclinic.com" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} />
            </FormField>
            <FormField label="Initial Password" htmlFor="pu-pass" required helper="Minimum 12 characters with uppercase, lowercase, number, and symbol.">
              <Input
                id="pu-pass"
                required
                type="password"
                minLength={12}
                autoComplete="new-password"
                placeholder="Strong initial password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
              />
            </FormField>
            <FormField label="Platform Role" htmlFor="pu-role" required helper="Platform Owners manage billing plans, settings, and operator accounts.">
              <select id="pu-role" value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))} className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm">
                <option value="PLATFORM_ADMIN">Platform Admin</option>
                <option value="PLATFORM_SUPPORT">Platform Support</option>
                <option value="PLATFORM_OWNER">Platform Owner</option>
              </select>
            </FormField>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving} className="bg-teal-700 hover:bg-teal-600 text-white">
                {saving ? "Creating…" : "Create operator"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmActionDialog
        open={Boolean(pendingAction)}
        onOpenChange={(open) => { if (!open) setPendingAction(null); }}
        title={pendingAction?.title || ""}
        description={pendingAction?.description || ""}
        confirmLabel={pendingAction?.confirmLabel || "Confirm"}
        destructive={Boolean(pendingAction?.destructive)}
        loading={saving}
        onConfirm={() => {
          if (pendingAction) void applyUpdate(pendingAction.id, pendingAction.payload, pendingAction.successLabel);
        }}
      />
    </>
  );
}

export default function PlatformUsersPage() {
  return (
    <PlatformShell title="Platform Users" subtitle="Manage isolated SaaS operator roles and access">
      <PlatformUsersContent />
    </PlatformShell>
  );
}
