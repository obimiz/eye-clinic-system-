"use client";

import { Suspense, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import API from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useHydrated, useScrubSensitiveQueryParams } from "@/lib/authFormGuard";

function ChangePasswordForm() {
  const router = useRouter();
  const required = useSearchParams().get("required");
  const { refreshProfile } = useAuth();
  const hydrated = useHydrated();
  useScrubSensitiveQueryParams();
  const currentRef = useRef(null);
  const nextRef = useRef(null);
  const confirmRef = useRef(null);
  const submittingRef = useRef(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const current = currentRef.current?.value || "";
    const next = nextRef.current?.value || "";
    const confirm = confirmRef.current?.value || "";

    setError("");
    if (next !== confirm) {
      setError("New passwords do not match");
      return;
    }

    submittingRef.current = true;
    setSaving(true);
    try {
      await API.post("/auth/change-password", { currentPassword: current, newPassword: next });
      await refreshProfile();
      router.replace("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to change password");
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 p-5">
      <form method="post" onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl border bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">
          {required ? "Change your temporary password" : "Change password"}
        </h1>
        <noscript>
          <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">JavaScript is required to change your password securely.</p>
        </noscript>
        {required && (
          <p className="text-sm text-zinc-600">
            Your administrator issued a temporary password. Set a new password before continuing.
          </p>
        )}
        <input
          ref={currentRef}
          required
          name="currentPassword"
          type="password"
          minLength={8}
          defaultValue=""
          autoComplete="current-password"
          placeholder="Current temporary password"
          onChange={() => setError("")}
          className="h-10 w-full rounded border px-3"
        />
        <input
          ref={nextRef}
          required
          name="newPassword"
          type="password"
          minLength={8}
          defaultValue=""
          autoComplete="new-password"
          placeholder="New password (8+ characters)"
          onChange={() => setError("")}
          className="h-10 w-full rounded border px-3"
        />
        <input
          ref={confirmRef}
          required
          name="confirmPassword"
          type="password"
          minLength={8}
          defaultValue=""
          autoComplete="new-password"
          placeholder="Confirm new password"
          onChange={() => setError("")}
          className="h-10 w-full rounded border px-3"
        />
        {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button type="submit" disabled={!hydrated || saving} className="w-full rounded bg-teal-700 py-2 text-white disabled:opacity-60">
          {saving ? "Saving…" : "Set new password"}
        </button>
      </form>
    </main>
  );
}

export default function ChangePasswordPage() {
  return (
    <Suspense fallback={<main className="flex min-h-screen items-center justify-center bg-zinc-50 p-5" />}>
      <ChangePasswordForm />
    </Suspense>
  );
}
