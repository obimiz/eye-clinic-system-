"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Building2, Eye, EyeOff, Loader2, ShieldCheck, Stethoscope } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useHydrated, useScrubSensitiveQueryParams } from "@/lib/authFormGuard";

const CAPABILITIES = [
  {
    icon: Stethoscope,
    title: "Structured Eye Care",
    detail: "Examinations, visual acuity, consultations and prescriptions",
  },
  {
    icon: Building2,
    title: "Multi-Branch Ready",
    detail: "Isolated clinic workspaces with branch-level operations",
  },
  {
    icon: ShieldCheck,
    title: "Role-Based Security",
    detail: "Granular clinical permissions and complete audit trails",
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const hydrated = useHydrated();
  useScrubSensitiveQueryParams();

  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const emailRef = useRef(null);
  const passwordRef = useRef(null);
  const submittingRef = useRef(false);

  // Sync any text typed or browser-autofilled before React hydration
  useEffect(() => {
    const domEmail = emailRef.current?.value || "";
    const domPassword = passwordRef.current?.value || "";
    if (domEmail || domPassword) {
      setFormData((prev) => ({
        email: prev.email || domEmail,
        password: prev.password || domPassword,
      }));
    }
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const email = (emailRef.current?.value ?? formData.email).trim();
    const password = passwordRef.current?.value ?? formData.password;

    if (!email || !password) {
      setError("Email and password are required.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setError("");

    try {
      await login(email, password);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.message ||
          "Cannot connect to server. Make sure backend is running."
      );
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left brand panel */}
      <aside
        className="hidden lg:flex lg:w-1/2 flex-col justify-between p-12 xl:p-16 relative overflow-hidden"
        style={{ background: "linear-gradient(145deg, #0f766e 0%, #0d9488 42%, #134e4a 100%)" }}
      >
        <div className="pointer-events-none absolute -top-24 -left-24 size-96 rounded-full bg-white/5" />
        <div className="pointer-events-none absolute -bottom-20 -right-20 size-80 rounded-full bg-white/5" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl bg-white shadow-xs">
            <svg className="size-6 text-teal-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
            </svg>
          </div>
          <div>
            <span className="block text-white font-bold text-xl leading-none">EyeClinic</span>
            <span className="text-xs font-medium text-teal-100/80">Cloud Practice Platform</span>
          </div>
        </div>

        <div className="relative z-10 max-w-md">
          <h1 className="text-4xl xl:text-5xl font-bold tracking-tight text-white leading-[1.12]">
            Vision Care<br />
            <span className="text-teal-200">Management</span><br />
            System
          </h1>
          <p className="mt-5 text-base xl:text-lg leading-relaxed text-white/80">
            Unified clinical records, appointment queues, optical dispensing, inventory and billing built for modern ophthalmology and optometry clinics.
          </p>
        </div>

        <div className="relative z-10 grid gap-3 sm:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, detail }) => (
            <div key={title} className="rounded-xl border border-white/15 bg-white/10 p-3.5 backdrop-blur-[2px]">
              <Icon className="size-4 text-teal-200" />
              <p className="mt-2 text-xs font-semibold text-white">{title}</p>
              <p className="mt-0.5 text-[11px] leading-snug text-teal-100/80">{detail}</p>
            </div>
          ))}
        </div>
      </aside>

      {/* Right login form */}
      <main className="flex flex-1 items-center justify-center px-6 py-12 sm:px-10">
        <div className="animate-page-enter w-full max-w-md">
          {/* Mobile brand header */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex size-9 items-center justify-center rounded-xl bg-teal-600 text-white">
              <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
              </svg>
            </div>
            <span className="text-lg font-bold text-white">EyeClinic Cloud</span>
          </div>

          <div className="mb-8">
            <h2 className="text-3xl font-bold tracking-tight text-white">Welcome back</h2>
            <p className="mt-2 text-sm text-slate-400">Sign in to your clinic workspace.</p>
          </div>

          {error && (
            <div role="alert" className="mb-6 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5">
              <p className="text-sm text-red-400">{error}</p>
            </div>
          )}

          <noscript>
            <div className="mb-6 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5">
              <p className="text-sm text-amber-300">JavaScript is required to sign in securely.</p>
            </div>
          </noscript>

          <form method="post" onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2">
              <label htmlFor="login-email" className="block text-sm font-medium text-slate-200">
                Email Address <span className="text-rose-400" aria-hidden="true">*</span>
              </label>
              <input
                id="login-email"
                ref={emailRef}
                type="email"
                name="email"
                defaultValue=""
                autoComplete="email"
                onChange={handleChange}
                required
                placeholder="doctor@yourclinic.com"
                className="h-11 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 text-sm text-white placeholder-slate-500 transition-colors focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="login-password" className="block text-sm font-medium text-slate-200">
                  Password <span className="text-rose-400" aria-hidden="true">*</span>
                </label>
                <Link href="/forgot-password" className="text-xs font-medium text-teal-400 hover:text-teal-300">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <input
                  id="login-password"
                  ref={passwordRef}
                  type={showPassword ? "text" : "password"}
                  name="password"
                  defaultValue=""
                  autoComplete="current-password"
                  onChange={handleChange}
                  required
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-xl border border-slate-700 bg-slate-900 px-4 pr-12 text-sm text-white placeholder-slate-500 transition-colors focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 transition-colors hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={!hydrated || loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 text-sm font-semibold text-white transition-all hover:bg-teal-500 active:translate-y-px disabled:cursor-not-allowed disabled:bg-teal-600/50"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Signing in...
                </>
              ) : (
                "Sign In"
              )}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-slate-400">
            Don&apos;t have an account?{" "}
            <Link href="/signup" className="font-semibold text-teal-400 transition-colors hover:text-teal-300">
              Register your clinic
            </Link>
          </p>

          <p className="mt-4 text-center text-xs text-slate-500">
            Need help accessing your workspace?{" "}
            <a href="mailto:support@eyeclinic.com" className="text-slate-300 underline-offset-2 hover:text-white hover:underline">
              Contact support
            </a>
          </p>
        </div>
      </main>
    </div>
  );
}
