"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import authService from "@/lib/authService";
import { isPublicPath } from "@/lib/api";

export const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const skipClinicBootstrap = isPublicPath(pathname);

  const [user, setUser] = useState(null);
  const [checkedSession, setCheckedSession] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);

  const loginInFlightRef = useRef(false);
  const profileInFlightRef = useRef(null);
  const userRef = useRef(null);

  const persistSession = useCallback((nextUser) => {
    userRef.current = nextUser;
    if (typeof window !== "undefined") {
      if (nextUser) localStorage.setItem("user", JSON.stringify(nextUser));
      else localStorage.removeItem("user");
    }
    setUser(nextUser);
  }, []);

  const login = useCallback(async (email, password) => {
    if (loginInFlightRef.current) return null;
    loginInFlightRef.current = true;
    setAuthLoading(true);

    try {
      const data = await authService.login(email, password);
      persistSession(data.user);
      setCheckedSession(true);
      if (data.user?.mustChangePassword) {
        router.push("/change-password?required=1");
      } else if (data.user?.tenant?.status === "suspended") {
        router.push("/organization");
      } else {
        router.push("/dashboard");
      }
      return data;
    } catch (error) {
      throw error;
    } finally {
      loginInFlightRef.current = false;
      setAuthLoading(false);
    }
  }, [persistSession, router]);

  const refreshProfile = useCallback(async () => {
    if (typeof window === "undefined") return null;
    if (profileInFlightRef.current) return profileInFlightRef.current;

    setCheckedSession(false);
    const request = authService.getProfile()
      .then((data) => {
        persistSession(data.user);
        return data.user;
      })
      .finally(() => {
        profileInFlightRef.current = null;
        setCheckedSession(true);
      });

    profileInFlightRef.current = request;
    return request;
  }, [persistSession]);

  useEffect(() => {
    if (skipClinicBootstrap || userRef.current) {
      return undefined;
    }

    let active = true;
    const request = profileInFlightRef.current || authService.getProfile();
    profileInFlightRef.current = request;

    request
      .then((data) => {
        if (!active) return;
        persistSession(data.user);
      })
      .catch(() => {
        if (active) persistSession(null);
      })
      .finally(() => {
        profileInFlightRef.current = null;
        if (active) setCheckedSession(true);
      });

    return () => {
      active = false;
    };
  }, [skipClinicBootstrap, persistSession]);

  const loading = skipClinicBootstrap ? false : !user && !checkedSession;

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      /* local logout still completes */
    }
    persistSession(null);
    setCheckedSession(true);
    router.push("/login");
  }, [persistSession, router]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        authLoading,
        login,
        logout,
        refreshProfile,
        isAuthenticated: !!user,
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
