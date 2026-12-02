"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import platformApi from "@/lib/platformApi";
import { useHydrated, useScrubSensitiveQueryParams } from "@/lib/authFormGuard";

export default function PlatformLoginPage() {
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

  const submit = async (event) => {
    event.preventDefault();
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
      await platformApi.post("/platform/auth/login", {
        email: currentEmail,
        password: currentPassword,
      });
      router.push("/platform");
    } catch (err) {
      setError(err.response?.data?.message || "Unable to sign in");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-zinc-50 p-5">
      <form method="post" onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl border bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Platform administration</h1>
        <noscript>
          <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">JavaScript is required to sign in securely.</p>
        </noscript>
        <input
          ref={emailRef}
          required
          name="email"
          type="email"
          defaultValue=""
          autoComplete="email"
          placeholder="Email"
          onChange={(e) => {
            setEmail(e.target.value);
            setError("");
          }}
          className="h-10 w-full rounded border px-3"
        />
        <input
          ref={passwordRef}
          required
          name="password"
          type="password"
          defaultValue=""
          autoComplete="current-password"
          placeholder="Password"
          onChange={(e) => {
            setPassword(e.target.value);
            setError("");
          }}
          className="h-10 w-full rounded border px-3"
        />
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={!hydrated || loading}
          className="w-full rounded bg-teal-700 py-2 text-white disabled:opacity-60"
        >
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
