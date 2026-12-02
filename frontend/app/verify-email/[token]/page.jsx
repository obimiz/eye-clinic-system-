"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import API from "@/lib/api";

export default function VerifyEmailPage() {
  const { token } = useParams();
  const [status, setStatus] = useState("verifying");
  const [message, setMessage] = useState("Verifying your email address…");

  useEffect(() => {
    if (!token) return;
    let active = true;
    API.post(`/auth/verify-email/${token}`)
      .then((res) => {
        if (!active) return;
        setStatus("success");
        setMessage(res.data?.message || "Email verified successfully.");
      })
      .catch((err) => {
        if (!active) return;
        setStatus("error");
        setMessage(err.response?.data?.message || "Invalid or expired verification link.");
      });
    return () => {
      active = false;
    };
  }, [token]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-6">
      <div className="w-full max-w-md rounded-2xl bg-white p-7 text-center shadow-xl space-y-4">
        {status === "verifying" && <Loader2 className="mx-auto size-10 animate-spin text-teal-600" />}
        {status === "success" && <CheckCircle2 className="mx-auto size-10 text-emerald-600" />}
        {status === "error" && <XCircle className="mx-auto size-10 text-red-600" />}

        <h1 className="text-xl font-semibold text-zinc-950">
          {status === "verifying" ? "Verifying email" : status === "success" ? "Email verified" : "Verification failed"}
        </h1>
        <p className="text-sm text-zinc-600">{message}</p>

        <div className="flex justify-center gap-3 pt-2">
          <Link href="/dashboard" className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-medium text-white hover:bg-teal-500">
            Go to Dashboard
          </Link>
          <Link href="/login" className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50">
            Sign in
          </Link>
        </div>
      </div>
    </main>
  );
}
