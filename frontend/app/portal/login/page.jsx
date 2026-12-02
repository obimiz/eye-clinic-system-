"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import portalApi from "@/lib/portalApi";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useHydrated, useScrubSensitiveQueryParams } from "@/lib/authFormGuard";

export default function PatientPortalLoginPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  useScrubSensitiveQueryParams();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    const domEmail = emailRef.current?.value || "";
    const domPassword = passwordRef.current?.value || "";
    if (domEmail) setEmail((prev) => prev || domEmail);
    if (domPassword) setPassword((prev) => prev || domPassword);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const currentEmail = (emailRef.current?.value ?? email).trim();
    const currentPassword = passwordRef.current?.value ?? password;
    if (!currentEmail || !currentPassword) {
      setError("Email and password are required");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setError("");
    try {
      await portalApi.post("/portal/login", { email: currentEmail, password: currentPassword });
      router.push("/portal");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-teal-950 p-6">
      <form method="post" onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6">
        <h1 className="text-2xl font-semibold">EyeClinic patient portal</h1>
        <p className="text-sm text-zinc-600">View your appointments, prescriptions and balances.</p>
        <noscript>
          <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">JavaScript is required to sign in securely.</p>
        </noscript>
        <Input
          ref={emailRef}
          name="email"
          type="email"
          defaultValue=""
          autoComplete="email"
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          placeholder="Email"
          required
        />
        <Input
          ref={passwordRef}
          name="password"
          type="password"
          defaultValue=""
          autoComplete="current-password"
          onChange={(e) => {
            setPassword(e.target.value);
            setError("");
          }}
          placeholder="Password"
          required
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" disabled={!hydrated || loading}>
          {loading ? "Signing in…" : "Sign in"}
        </Button>
      </form>
    </main>
  );
}
