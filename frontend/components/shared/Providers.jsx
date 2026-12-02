"use client";

import { AuthProvider } from "@/context/AuthContext";
import { PermissionProvider } from "@/context/PermissionContext";
import { ToastProvider } from "@/components/shared/ToastProvider";

export default function Providers({ children }) {
  return (
    <ToastProvider>
      <AuthProvider>
        <PermissionProvider>{children}</PermissionProvider>
      </AuthProvider>
    </ToastProvider>
  );
}
