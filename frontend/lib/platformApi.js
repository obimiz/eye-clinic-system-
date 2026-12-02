import axios from "axios";

const platformApi = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000/api/v1",
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

platformApi.interceptors.request.use(
  (config) => {
    if (typeof document !== "undefined") {
      const csrfToken = document.cookie
        .split(";")
        .map((part) => part.trim())
        .find((part) => part.startsWith("platformCsrfToken="))
        ?.split("=")
        .slice(1)
        .join("=");
      if (csrfToken) {
        config.headers["X-CSRF-Token"] = decodeURIComponent(csrfToken);
      }
    }
    return config;
  },
  (error) => Promise.reject(error)
);

platformApi.interceptors.response.use(
  (response) => response,
  (error) => {
    const url = error.config?.url || "";
    if (
      error.response?.status === 401 &&
      !url.includes("/platform/auth/login") &&
      typeof window !== "undefined" &&
      window.location.pathname.replace(/\/+$/, "") !== "/platform/login"
    ) {
      window.location.href = "/platform/login";
    }
    return Promise.reject(error);
  }
);

export default platformApi;
