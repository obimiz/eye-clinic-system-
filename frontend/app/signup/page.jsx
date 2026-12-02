"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, CheckCircle2, Circle, Eye, EyeOff, Loader2, ShieldCheck } from "lucide-react";
import API from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/shared/ToastProvider";
import { useHydrated, useScrubSensitiveQueryParams } from "@/lib/authFormGuard";

const evaluatePasswordStrength = (password) => {
  const checks = {
    length: password.length >= 12,
    caseMix: /[a-z]/.test(password) && /[A-Z]/.test(password),
    number: /\d/.test(password),
    symbol: /[^A-Za-z0-9]/.test(password),
  };
  const score = Object.values(checks).filter(Boolean).length;
  const labels = ["", "Weak", "Fair", "Good", "Strong"];
  const colors = ["bg-slate-700", "bg-rose-500", "bg-amber-400", "bg-sky-400", "bg-emerald-400"];
  const textColors = ["text-slate-300", "text-rose-300", "text-amber-300", "text-sky-300", "text-emerald-300"];
  return {
    checks,
    score,
    label: labels[score] || "",
    color: colors[score] || "bg-slate-700",
    textColor: textColors[score] || "text-slate-300",
  };
};

const HIGHLIGHTS = [
  "Manage patients, appointments and exams in one place",
  "Invite doctors, optometrists and front-desk staff easily",
  "Keep your clinic records private, organized and ready anytime",
  "No credit card required during your free trial",
];

const inputClass =
  "h-11 w-full rounded-xl border border-slate-700 bg-slate-900/90 px-4 text-sm text-white placeholder-slate-400 transition-all duration-200 hover:border-slate-500 focus:border-teal-400 focus:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-400/25";

export default function SignupPage() {
  const router = useRouter();
  const { refreshProfile } = useAuth();
  const toast = useToast();
  const hydrated = useHydrated();
  useScrubSensitiveQueryParams();

  const formRef = useRef(null);
  const submittingRef = useRef(false);

  const [trialDays, setTrialDays] = useState(null);
  const [form, setForm] = useState({
    organizationName: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });
  const [passwordTouched, setPasswordTouched] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // Fetch actual configured trial duration dynamically from backend
  useEffect(() => {
    let active = true;
    API.get("/saas/public-config")
      .then((res) => {
        if (active && Number.isInteger(res.data?.defaultTrialDays)) {
          setTrialDays(res.data.defaultTrialDays);
        }
      })
      .catch(() => {
        if (active) setTrialDays(14);
      });
    return () => {
      active = false;
    };
  }, []);

  // Preserve pre-hydration typed or autofilled inputs
  useEffect(() => {
    const el = formRef.current;
    if (!el) return;
    const data = new FormData(el);
    const hydratedValues = {};
    let hasValues = false;
    for (const key of ["organizationName", "firstName", "lastName", "email", "phone", "password", "confirmPassword"]) {
      const value = String(data.get(key) || "");
      if (value) {
        hydratedValues[key] = value;
        hasValues = true;
      }
    }
    if (hasValues) {
      setForm((prev) => ({ ...prev, ...hydratedValues }));
    }
  }, []);

  const strength = useMemo(() => evaluatePasswordStrength(form.password), [form.password]);
  const showPasswordGuidance = passwordTouched || form.password.length > 0;
  const passwordsMismatch =
    form.confirmPassword.length > 0 && form.password !== form.confirmPassword;
  const passwordsMatch =
    form.confirmPassword.length >= 12 && form.password === form.confirmPassword;

  const change = (e) => {
    const { name, value } = e.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError("");
  };

  const submit = async (e) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const el = formRef.current;
    const fd = el ? new FormData(el) : null;
    const payload = {
      organizationName: String(fd?.get("organizationName") ?? form.organizationName).trim(),
      firstName: String(fd?.get("firstName") ?? form.firstName).trim(),
      lastName: String(fd?.get("lastName") ?? form.lastName).trim(),
      email: String(fd?.get("email") ?? form.email).trim(),
      phone: String(fd?.get("phone") ?? form.phone).trim(),
      password: String(fd?.get("password") ?? form.password),
    };
    const confirmPassword = String(fd?.get("confirmPassword") ?? form.confirmPassword);

    if (!payload.organizationName || !payload.firstName || !payload.lastName || !payload.email) {
      setError("Please fill in your clinic name and owner contact details.");
      return;
    }
    if (payload.password.length < 12) {
      setPasswordTouched(true);
      setError("Please choose a password with at least 12 characters.");
      return;
    }
    if (payload.password !== confirmPassword) {
      setError("Passwords do not match. Please re-enter both fields.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please accept the Terms of Service and Privacy Policy to continue.");
      return;
    }

    submittingRef.current = true;
    setLoading(true);
    setError("");

    try {
      const res = await API.post("/saas/onboard", payload);
      const activeTrial = res.data?.organization?.trialDays || trialDays || 14;
      toast.success(
        "Clinic account created",
        `Your ${activeTrial}-day free trial is active. Welcome to EyeClinic.`
      );
      try {
        await refreshProfile();
        router.push("/dashboard?welcome=1");
      } catch {
        router.push("/login?onboarded=1");
      }
    } catch (err) {
      setError(err.response?.data?.message || "Unable to create your clinic account. Please try again.");
    } finally {
      submittingRef.current = false;
      setLoading(false);
    }
  };

  const trialBadgeText = trialDays ? `${trialDays}-Day Free Trial Included` : "Free Trial Included";
  const trialInlineText = trialDays ? `${trialDays}-day free trial` : "free trial";

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col lg:flex-row">
      {/* Left brand panel — preserved split-screen identity */}
      <aside
        className="hidden lg:flex lg:w-[44%] xl:w-[42%] flex-col justify-between p-12 xl:p-16 relative overflow-hidden"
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
            <span className="block text-xl font-bold leading-none text-white">EyeClinic</span>
            <span className="text-xs font-medium text-teal-100/90">Eye Care Practice Software</span>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <div>
            <span className="inline-flex items-center rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white">
              {trialBadgeText}
            </span>
            <h1 className="mt-5 text-3xl xl:text-4xl font-bold tracking-tight text-white leading-[1.15]">
              Smarter clinic management starts here.
            </h1>
            <p className="mt-3.5 text-base leading-relaxed text-teal-50/90">
              Get your eye care team up and running in minutes—with everything you need to care for patients and run your practice smoothly.
            </p>
          </div>

          <ul className="space-y-3 text-sm text-white/95">
            {HIGHLIGHTS.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-teal-200" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-xs text-teal-50/90">
          <ShieldCheck className="size-4 shrink-0 text-teal-200" />
          <span>Private, encrypted and built specifically for eye care clinics</span>
        </div>
      </aside>

      {/* Right registration form */}
      <main className="flex flex-1 items-center justify-center px-5 py-10 sm:px-10 lg:py-12">
        <div className="animate-page-enter w-full max-w-xl">
          {/* Mobile / Tablet brand header */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-2 lg:hidden">
            <div className="flex items-center gap-2.5">
              <div className="flex size-9 items-center justify-center rounded-xl bg-teal-600 text-white">
                <svg className="size-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              </div>
              <span className="text-lg font-bold text-white">EyeClinic</span>
            </div>
            <span className="inline-flex items-center rounded-full border border-teal-500/35 bg-teal-500/15 px-3 py-1 text-xs font-medium text-teal-200">
              {trialBadgeText}
            </span>
          </div>

          <div className="mb-7">
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Create your clinic account
            </h2>
            <p className="mt-1.5 text-sm text-slate-300">
              Start your {trialInlineText} in under a minute.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="animate-page-enter mb-5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3"
            >
              <p className="text-sm font-medium text-rose-200">{error}</p>
            </div>
          )}

          <noscript>
            <div className="mb-5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-4 py-3">
              <p className="text-sm text-amber-200">JavaScript is required to register your clinic securely.</p>
            </div>
          </noscript>

          <form ref={formRef} method="post" onSubmit={submit} className="space-y-6">
            {/* Section 1: Clinic Details */}
            <div className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="signup-org" className="block text-sm font-medium text-slate-100">
                  Clinic Name <span className="text-rose-400" aria-hidden="true">*</span>
                </label>
                <input
                  id="signup-org"
                  name="organizationName"
                  defaultValue=""
                  onChange={change}
                  placeholder="e.g. Clearview Eye Clinic"
                  autoComplete="organization"
                  required
                  className={inputClass}
                />
                <p className="text-xs text-slate-300/90">
                  Shown on your clinic dashboard, prescriptions and patient receipts.
                </p>
              </div>
            </div>

            {/* Section 2: Clinic Owner Personal Information */}
            <div className="space-y-4 border-t border-slate-800/90 pt-5">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-teal-300">
                  Clinic Owner Details
                </h3>
                <p className="mt-0.5 text-xs text-slate-300/85">
                  Personal details for the primary clinic administrator account.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="signup-first" className="block text-sm font-medium text-slate-100">
                    Owner First Name <span className="text-rose-400" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="signup-first"
                    name="firstName"
                    defaultValue=""
                    onChange={change}
                    placeholder="Ada"
                    autoComplete="given-name"
                    required
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-last" className="block text-sm font-medium text-slate-100">
                    Owner Last Name <span className="text-rose-400" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="signup-last"
                    name="lastName"
                    defaultValue=""
                    onChange={change}
                    placeholder="Okafor"
                    autoComplete="family-name"
                    required
                    className={inputClass}
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-email" className="block text-sm font-medium text-slate-100">
                    Owner Work Email <span className="text-rose-400" aria-hidden="true">*</span>
                  </label>
                  <input
                    id="signup-email"
                    name="email"
                    type="email"
                    defaultValue=""
                    onChange={change}
                    placeholder="ada@clearvieweye.com"
                    autoComplete="email"
                    required
                    className={inputClass}
                  />
                  <p className="text-xs text-slate-300/85">Used for sign-in and account recovery.</p>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-phone" className="block text-sm font-medium text-slate-100">
                    Phone Number <span className="font-normal text-slate-400">(Optional)</span>
                  </label>
                  <input
                    id="signup-phone"
                    name="phone"
                    type="tel"
                    defaultValue=""
                    onChange={change}
                    placeholder="+234 800 000 0000"
                    autoComplete="tel"
                    className={inputClass}
                  />
                  <p className="text-xs text-slate-300/85">Helpful for clinic contact details.</p>
                </div>
              </div>
            </div>

            {/* Section 3: Password */}
            <div className="space-y-4 border-t border-slate-800/90 pt-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label htmlFor="signup-password" className="block text-sm font-medium text-slate-100">
                    Password <span className="text-rose-400" aria-hidden="true">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="signup-password"
                      name="password"
                      type={showPassword ? "text" : "password"}
                      minLength={12}
                      defaultValue=""
                      onFocus={() => setPasswordTouched(true)}
                      onChange={change}
                      placeholder="At least 12 characters"
                      autoComplete="new-password"
                      required
                      className={`${inputClass} pr-11`}
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-300 transition-colors duration-150 hover:text-white"
                    >
                      {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="signup-confirm" className="block text-sm font-medium text-slate-100">
                    Confirm Password <span className="text-rose-400" aria-hidden="true">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="signup-confirm"
                      name="confirmPassword"
                      type={showConfirmPassword ? "text" : "password"}
                      minLength={12}
                      defaultValue=""
                      onChange={change}
                      placeholder="Re-enter password"
                      autoComplete="new-password"
                      required
                      aria-invalid={passwordsMismatch}
                      className={`${inputClass} pr-11 ${
                        passwordsMismatch
                          ? "border-rose-400 focus:border-rose-400 focus:ring-rose-400/25"
                          : passwordsMatch
                            ? "border-emerald-500/70 focus:border-emerald-400"
                            : ""
                      }`}
                    />
                    <button
                      type="button"
                      aria-label={showConfirmPassword ? "Hide confirm password" : "Show confirm password"}
                      onClick={() => setShowConfirmPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-300 transition-colors duration-150 hover:text-white"
                    >
                      {showConfirmPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                    </button>
                  </div>
                  {passwordsMismatch && (
                    <p className="text-xs font-medium text-rose-300">Passwords do not match.</p>
                  )}
                  {passwordsMatch && (
                    <p className="inline-flex items-center gap-1 text-xs font-medium text-emerald-300">
                      <Check className="size-3.5" />
                      Passwords match
                    </p>
                  )}
                </div>
              </div>

              {/* Compact progressively revealed password strength & requirements */}
              {showPasswordGuidance && (
                <div className="animate-page-enter rounded-xl border border-slate-800 bg-slate-900/80 px-3.5 py-3">
                  <div className="flex items-center gap-3">
                    <span className="shrink-0 text-xs font-medium text-slate-200">Strength</span>
                    <div className="grid flex-1 grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((step) => (
                        <div
                          key={step}
                          className={`h-1.5 rounded-full transition-colors duration-200 ${
                            strength.score >= step ? strength.color : "bg-slate-700"
                          }`}
                        />
                      ))}
                    </div>
                    <span className={`min-w-12 text-right text-xs font-semibold ${strength.textColor}`}>
                      {strength.label || "Start typing"}
                    </span>
                  </div>

                  <div className="mt-2.5 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                    {[
                      [strength.checks.length, "12+ characters"],
                      [strength.checks.caseMix, "Upper & lowercase"],
                      [strength.checks.number, "Includes a number"],
                      [strength.checks.symbol, "Includes a symbol"],
                    ].map(([met, text]) => (
                      <span
                        key={text}
                        className={`inline-flex items-center gap-1.5 transition-colors duration-150 ${
                          met ? "font-medium text-emerald-300" : "text-slate-300"
                        }`}
                      >
                        {met ? (
                          <Check className="size-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                        ) : (
                          <Circle className="size-3 shrink-0 text-slate-400" aria-hidden="true" />
                        )}
                        {text}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Terms & Privacy */}
            <label className="flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-200">
              <input
                type="checkbox"
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  setError("");
                }}
                required
                className="mt-0.5 size-4 rounded border-slate-500 bg-slate-900 accent-teal-500"
              />
              <span>
                I agree to the{" "}
                <Link
                  href="/terms"
                  target="_blank"
                  className="font-semibold text-teal-300 underline-offset-2 transition-colors hover:text-teal-200 hover:underline"
                >
                  Terms of Service
                </Link>{" "}
                and{" "}
                <Link
                  href="/privacy"
                  target="_blank"
                  className="font-semibold text-teal-300 underline-offset-2 transition-colors hover:text-teal-200 hover:underline"
                >
                  Privacy Policy
                </Link>
                .
              </span>
            </label>

            {/* Primary CTA */}
            <button
              type="submit"
              disabled={!hydrated || loading}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:bg-teal-500 hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-teal-600/50"
            >
              {loading ? (
                <>
                  <Loader2 className="size-4 animate-spin" />
                  Creating your clinic account…
                </>
              ) : (
                "Create My Clinic Account"
              )}
            </button>

            <p className="text-center text-sm text-slate-300">
              Already have a clinic account?{" "}
              <Link
                className="font-semibold text-teal-300 transition-colors duration-150 hover:text-teal-200 hover:underline"
                href="/login"
              >
                Sign in
              </Link>
            </p>
          </form>
        </div>
      </main>
    </div>
  );
}
