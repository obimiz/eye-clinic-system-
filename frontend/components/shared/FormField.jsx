"use client";

export default function FormField({
  label,
  htmlFor,
  required = false,
  helper,
  error,
  className = "",
  children,
}) {
  return (
    <div className={`space-y-1.5 ${className}`}>
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-zinc-800">
          {label}
          {required && <span className="ml-0.5 text-rose-600" aria-hidden="true">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs font-medium text-rose-600" role="alert">{error}</p>
      ) : helper ? (
        <p className="text-xs text-zinc-500">{helper}</p>
      ) : null}
    </div>
  );
}
