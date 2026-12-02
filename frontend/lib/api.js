import axios from "axios";
 
const API = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});
let refreshPromise = null;

export const normalizePathname = (path = "") => {
  if (!path || path === "/") return "/";
  return path.replace(/\/+$/, "") || "/";
};

export const isPublicPath = (path) => {
  const normalized = normalizePathname(path);
  return (
    normalized === "/" ||
    normalized === "/login" ||
    normalized === "/signup" ||
    normalized === "/terms" ||
    normalized === "/privacy" ||
    normalized === "/forgot-password" ||
    normalized.startsWith("/forgot-password/") ||
    normalized === "/reset-password" ||
    normalized.startsWith("/reset-password/") ||
    normalized === "/verify-email" ||
    normalized.startsWith("/verify-email/") ||
    normalized === "/portal" ||
    normalized.startsWith("/portal/") ||
    normalized === "/platform" ||
    normalized.startsWith("/platform/")
  );
};

// ─── Request interceptor — attach CSRF token to every request ─────
API.interceptors.request.use(
  (config) => {
    if (typeof document !== "undefined") {
      const csrfToken = document.cookie
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith("csrfToken="))
        ?.split("=")
        .slice(1)
        .join("=");
      if (csrfToken) config.headers["X-CSRF-Token"] = decodeURIComponent(csrfToken);
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// ─── Response interceptor — handle token expiry ──────────────
API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    const url = original?.url || "";
    const skipRefresh =
      url.includes("/auth/refresh-token") ||
      url.includes("/users/login") ||
      url.startsWith("/platform") ||
      url.startsWith("/portal");

    if (error.response?.status === 401 && !original?._retry && !skipRefresh) {
      original._retry = true;
      try {
        refreshPromise ||= API.post("/auth/refresh-token", {}).finally(() => {
          refreshPromise = null;
        });
        await refreshPromise;
        return API(original);
      } catch {
        if (typeof window !== "undefined") {
          localStorage.removeItem("user");
          if (!isPublicPath(window.location.pathname)) {
            window.location.href = "/login";
          }
        }
      }
    }
    return Promise.reject(error);
  }
);
 
export default API;
 
