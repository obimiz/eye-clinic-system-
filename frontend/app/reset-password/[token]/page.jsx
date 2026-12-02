"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import authService from "@/lib/authService";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useHydrated, useScrubSensitiveQueryParams } from "@/lib/authFormGuard";

export default function ResetPasswordPage() {
  const { token } = useParams();
  const router = useRouter();
  const hydrated = useHydrated();
  useScrubSensitiveQueryParams();
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const passwordRef = useRef(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    const domPassword = passwordRef.current?.value || "";
    if (domPassword) setPassword((prev) => prev || domPassword);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const nextPassword = passwordRef.current?.value ?? password;
    if (nextPassword.length < 8) {
      setMessage("Password must be at least 8 characters.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setMessage("");
    try {
      await authService.resetPassword(token, nextPassword);
      router.push("/login");
    } catch (err) {
      setMessage(err.response?.data?.message || "Reset failed");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
      <form method="post" onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6">
        <h1 className="text-2xl font-semibold">Choose a new password</h1>
        <noscript>
          <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">JavaScript is required to update your password securely.</p>
        </noscript>
        <Input
          ref={passwordRef}
          name="password"
          type="password"
          minLength={8}
          defaultValue=""
          autoComplete="new-password"
          placeholder="New password (8+ characters)"
          onChange={(e) => {
            setPassword(e.target.value);
            setMessage("");
          }}
          required
        />
        {message && <p className="text-sm text-red-600">{message}</p>}
        <Button type="submit" disabled={!hydrated || loading}>{loading ? "Updating…" : "Update password"}</Button>
      </form>
    </main>
  );
}
