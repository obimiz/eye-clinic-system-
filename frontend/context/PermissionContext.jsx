"use client";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import API, { isPublicPath } from "@/lib/api";
import { useAuth } from "./AuthContext";

const PermissionContext = createContext({
  permissions: [],
  loading: true,
  can: () => false,
  canAny: () => false,
  canAll: () => false,
});

export function PermissionProvider({ children }) {
  const pathname = usePathname();
  const skipClinicPermissions = isPublicPath(pathname);
  const { user, loading: authLoading } = useAuth();
  const [permissions, setPermissions] = useState([]);
  const [loadedFor, setLoadedFor] = useState(null);

  useEffect(() => {
    if (skipClinicPermissions || !user || authLoading) {
      return undefined;
    }

    const userId = String(user.id || user._id);
    if (loadedFor === userId) return undefined;

    let active = true;
    API.get("/roles/me/permissions")
      .then((r) => {
        if (active) {
          setPermissions(r.data.permissions || []);
          setLoadedFor(userId);
        }
      })
      .catch(() => {
        if (active) {
          setPermissions([]);
          setLoadedFor(userId);
        }
      });

    return () => {
      active = false;
    };
  }, [user, authLoading, skipClinicPermissions, loadedFor]);

  const currentUserId = user ? String(user.id || user._id) : null;
  const activePermissions = useMemo(
    () => (currentUserId && loadedFor === currentUserId ? permissions : []),
    [currentUserId, loadedFor, permissions]
  );

  const loading = skipClinicPermissions
    ? false
    : authLoading || Boolean(currentUserId && loadedFor !== currentUserId);

  const value = useMemo(
    () => ({
      permissions: activePermissions,
      loading,
      can: (permission) => !loading && (activePermissions.includes("*") || activePermissions.includes(permission)),
      canAny: (list) => !loading && (activePermissions.includes("*") || list.some((permission) => activePermissions.includes(permission))),
      canAll: (list) => !loading && (activePermissions.includes("*") || list.every((permission) => activePermissions.includes(permission))),
    }),
    [activePermissions, loading]
  );

  return <PermissionContext.Provider value={value}>{children}</PermissionContext.Provider>;
}

export const usePermissions = () => useContext(PermissionContext);
