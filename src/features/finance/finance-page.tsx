import { PageHeader } from "@/components/ds/page-header";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { LoadingState, PermissionState } from "@/components/ds/states";
import { OrgFinanceView } from "@/features/finance/org-finance-view";
import { ParentFinanceView } from "@/features/finance/parent-finance-view";
import { canAccessFinance, canManageFinance, canViewGuardianFinance } from "@/lib/finance-access";
import { useRole } from "@/lib/role-context";

export function FinancePage() {
  const { role, ready } = useRole();

  if (!ready) return <LoadingState rows={3} />;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Club Operations · Preview"
        title="Finance & Payments"
        description={
          canManageFinance(role)
            ? "Kelola paket iuran, terbitkan tagihan, dan catat pembayaran SSB Garuda Makassar."
            : canViewGuardianFinance(role)
              ? "Lihat tagihan anak yang terhubung dan bukti pembayaran klub."
              : "Informasi keuangan hanya tersedia untuk pengurus organisasi dan wali terhubung."
        }
      />
      <PrototypeNotice moduleId="finance" />
      {canManageFinance(role) ? (
        <OrgFinanceView />
      ) : canViewGuardianFinance(role) ? (
        <ParentFinanceView />
      ) : (
        <PermissionState
          title="Akses finansial dibatasi"
          description={
            canAccessFinance(role)
              ? "Akun ini tidak memiliki cakupan keuangan yang sesuai."
              : "Tagihan dan status pembayaran hanya dapat dilihat oleh pengurus organisasi atau wali terverifikasi. Data keuangan tidak ditampilkan pada profil pemain maupun workspace pelatih."
          }
        />
      )}
    </div>
  );
}
