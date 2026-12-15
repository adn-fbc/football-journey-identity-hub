import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { PermissionState } from "@/components/ds/states";
import { Button } from "@/components/ui/button";
import { safeAuthReturnTo } from "@/features/auth/auth-redirect";
import { PasswordRecoveryForm } from "@/features/auth/password-recovery-form";
import { useRole } from "@/lib/role-context";

export const Route = createFileRoute("/auth/callback")({
  validateSearch: (search: Record<string, unknown>) => ({
    next: typeof search["next"] === "string" ? search["next"] : "/",
    mode: search["mode"] === "recovery" ? "recovery" : "signin",
  }),
  component: AuthCallbackRoute,
});

function AuthCallbackRoute() {
  const { mode, next } = Route.useSearch();
  const { authenticated, ready } = useRole();

  useEffect(() => {
    if (!ready || !authenticated || mode === "recovery") return;
    window.location.replace(safeAuthReturnTo(next, window.location.origin));
  }, [authenticated, mode, next, ready]);

  if (!ready) {
    return (
      <PermissionState
        title="Menyelesaikan proses masuk"
        description="Sesi akun sedang diverifikasi."
      />
    );
  }

  if (!authenticated) {
    return (
      <PermissionState
        title="Sesi masuk tidak ditemukan"
        description="Tautan mungkin kedaluwarsa atau sudah digunakan. Kembali ke aplikasi untuk mencoba masuk lagi."
        action={
          <Button asChild variant="outline">
            <Link to="/">Kembali ke aplikasi</Link>
          </Button>
        }
      />
    );
  }

  if (mode === "recovery") {
    return (
      <PasswordRecoveryForm
        onComplete={() => window.location.replace(safeAuthReturnTo(next, window.location.origin))}
      />
    );
  }

  return <PermissionState title="Membuka workspace" description="Sesi berhasil diverifikasi." />;
}
