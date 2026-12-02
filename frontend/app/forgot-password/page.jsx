"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import authService from "@/lib/authService";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useHydrated, useScrubSensitiveQueryParams } from "@/lib/authFormGuard";

export default function ForgotPasswordPage() {
  const hydrated = useHydrated();
  useScrubSensitiveQueryParams();
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [isError, setIsError] = useState(false);
  const [loading, setLoading] = useState(false);
  const emailRef = useRef(null);
  const submittingRef = useRef(false);

  useEffect(() => {
    const domEmail = emailRef.current?.value || "";
    if (domEmail) setEmail((prev) => prev || domEmail);
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const targetEmail = (emailRef.current?.value ?? email).trim();
    if (!targetEmail) {
      setIsError(true);
      setMessage("Email is required.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setMessage("");
    setIsError(false);

    try {
      const data = await authService.forgotPassword(targetEmail);
      setIsError(false);
      setMessage(data.message);
    } catch (err) {
      setIsError(true);
      setMessage(err.response?.data?.message || "Request failed");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
      <form method="post" onSubmit={submit} className="w-full max-w-md space-y-4 rounded-xl bg-white p-6">
        <h1 className="text-2xl font-semibold">Reset password</h1>
        <p className="text-sm text-zinc-600">Enter your staff email to receive a reset link.</p>
        <noscript>
          <p className="rounded bg-amber-50 p-2 text-xs text-amber-800">JavaScript is required to submit this form securely.</p>
        </noscript>
        <Input
          ref={emailRef}
          name="email"
          type="email"
          defaultValue=""
          autoComplete="email"
          placeholder="staff@eyeclinic.com"
          onChange={(e) => {
            setEmail(e.target.value);
            setMessage("");
          }}
          required
        />
        {message && <p className={`text-sm ${isError ? "text-red-600" : "text-teal-700"}`}>{message}</p>}
        <Button type="submit" disabled={!hydrated || loading}>{loading ? "Sending…" : "Send reset link"}</Button>
        <p className="text-sm text-zinc-600">
          <Link className="text-teal-700 hover:underline" href="/login">Back to sign in</Link>
        </p>
      </form>
    </main>
  );
}
