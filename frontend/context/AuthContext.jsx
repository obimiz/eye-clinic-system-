"use client";

import { createContext, useCallback, useContext, useState } from "react";
import { useRouter } from "next/navigation";
import authService from "@/lib/authService";

export const AuthContext = createContext(null);

const TOKEN_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

function readStoredAuth() {
  if (typeof window === "undefined") {
    return { user: null, token: null };
  }

  try {
    const storedToken = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    return {
      token: storedToken,
      user: storedUser ? JSON.parse(storedUser) : null,
    };
  } catch (error) {
    console.error(error);
    return { user: null, token: null };
  }
}

function setTokenCookie(token) {
  document.cookie = `token=${token}; path=/; max-age=${TOKEN_COOKIE_MAX_AGE}; SameSite=Lax`;
}

function clearTokenCookie() {
  document.cookie = "token=; path=/; max-age=0; SameSite=Lax";
}

export function AuthProvider({ children }) {
  const router = useRouter();
  const [auth, setAuth] = useState(readStoredAuth);

  const login = useCallback(async (email, password) => {
    const data = await authService.login(email, password);

    localStorage.setItem("token", data.token);
    localStorage.setItem("user", JSON.stringify(data.user));
    setTokenCookie(data.token);
    setAuth({ token: data.token, user: data.user });
    router.push("/dashboard");

    return data;
  }, [router]);

  const refreshProfile = useCallback(async () => {
    const data = await authService.getProfile();
    localStorage.setItem("user", JSON.stringify(data.user));
    setAuth((current) => ({ ...current, user: data.user }));
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      if (auth.token) {
        await authService.logout();
      }
    } catch (error) {
      console.error(error);
    }

    localStorage.removeItem("token");
    localStorage.removeItem("user");
    clearTokenCookie();
    setAuth({ token: null, user: null });
    router.push("/login");
  }, [auth.token, router]);

  return (
    <AuthContext.Provider
      value={{
        user: auth.user,
        token: auth.token,
        loading: false,
        login,
        logout,
        refreshProfile,
        isAuthenticated: !!auth.token,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
}
