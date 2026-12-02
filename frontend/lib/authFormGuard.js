"use client";

import { useEffect, useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

/**
 * Returns false during SSR and when JavaScript is disabled, and true once
 * React hydrates on the client. Disabling submit buttons while !hydrated
 * prevents native browser GET/POST form submission (including Enter key)
 * before React's onSubmit handler is bound.
 */
export function useHydrated() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

const SENSITIVE_PARAMS = new Set([
  "password",
  "currentpassword",
  "newpassword",
  "confirmpassword",
  "pass",
  "pwd",
  "email",
  "token",
]);

export function useScrubSensitiveQueryParams() {
  useEffect(() => {
    if (typeof window === "undefined" || !window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    let mutated = false;
    for (const key of Array.from(params.keys())) {
      if (SENSITIVE_PARAMS.has(key.toLowerCase())) {
        params.delete(key);
        mutated = true;
      }
    }
    if (mutated) {
      const nextSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ""}`;
      window.history.replaceState({}, "", cleanUrl);
    }
  }, []);
}
