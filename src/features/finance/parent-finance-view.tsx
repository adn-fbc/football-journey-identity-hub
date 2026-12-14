import { useState, type FormEvent } from "react";
import { ArrowUpRight, Check, Clipboard, Landmark, ReceiptText, Upload } from "lucide-react";
import { EmptyState } from "@/components/ds/states";
import { Section } from "@/components/ds/section";
import { StatusBadge } from "@/components/ds/status-badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { getCurrentGuardianId } from "@/data/repository";
import {
  getFinanceOrganization,
  getInvoicesForGuardian,
  getPaymentReceipt,
  submitTransferConfirmation,
  type Invoice,
  type PaymentRecord,
} from "@/data/finance-repository";

const rupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const statusInfo: Record<
  Invoice["status"],
  { badge: "active" | "pending" | "verified" | "cancelled"; label: string }
> = {
  paid: { badge: "verified", label: "Lunas" },
  unpaid: { badge: "pending", label: "Belum dibayar" },
  overdue: { badge: "cancelled", label: "Jatuh tempo" },
  pending_verification: { badge: "active", label: "Menunggu konfirmasi" },
};

export function ParentFinanceView() {
  const guardianId = getCurrentGuardianId();
  const organization = getFinanceOrganization();
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice>();
  const [receipt, setReceipt] = useState<{ invoice: Invoice; payment: PaymentRecord }>();
  const [selectedFileName, setSelectedFileName] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const invoices = guardianId ? getInvoicesForGuardian(guardianId) : [];
  const children = [
    ...new Map(invoices.map((invoice) => [invoice.playerId, invoice.playerName])).entries(),
  ];

  const confirmTransfer = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!guardianId || !selectedInvoice || !selectedFileName) return;
    const result = submitTransferConfirmation(
      guardianId,
      selectedInvoice.id,
      `Bukti transfer: ${selectedFileName}`,
    );
    if (!result.ok) {
      setError(
        result.reason === "forbidden"
          ? "Tagihan ini bukan milik akun wali Anda."
          : "Tagihan ini tidak dapat dikonfirmasi saat ini.",
      );
      return;
    }
    setError("");
    setSelectedInvoice(undefined);
    setSelectedFileName("");
    setNotice(`Bukti transfer ${result.invoice.invoiceNumber} dikirim untuk verifikasi klub.`);
    setRefreshKey((key) => key + 1);
  };

  const openReceipt = (invoice: Invoice) => {
    if (!guardianId) return;
    const payment = getPaymentReceipt(invoice.id, guardianId);
    if (payment) setReceipt({ invoice, payment });
  };

  return (
    <div className="space-y-6">
      {notice && (
        <p
          role="status"
          className="flex items-center gap-2 rounded-md border border-success/25 bg-success/5 px-4 py-3 text-small"
        >
          <Check className="size-4 shrink-0 text-success" aria-hidden="true" />
          {notice}
        </p>
      )}

      <Section
        title="Tagihan Anak Saya"
        description="Tagihan hanya menampilkan anak-anak yang terhubung dan terverifikasi pada akun wali."
        flush
      >
        {!children.length ? (
          <EmptyState
            title="Belum ada tagihan anak"
            description="Tagihan akan tampil setelah organisasi menerbitkan invoice untuk anak yang terhubung."
          />
        ) : (
          <div className="divide-y">
            {children.map(([playerId, playerName]) => {
              const childInvoices = invoices.filter((invoice) => invoice.playerId === playerId);
              return (
                <section key={playerId} className="px-5 py-5 first:pt-0 last:pb-0">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-h3">{playerName}</h3>
                    <span className="text-small text-muted-foreground">
                      {childInvoices.length} tagihan
                    </span>
                  </div>
                  <ul className="divide-y">
                    {childInvoices.map((invoice) => (
                      <li
                        key={`${invoice.id}-${refreshKey}`}
                        className="flex flex-col gap-3 py-4 first:pt-2 last:pb-1 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-semibold">{invoice.title}</p>
                            <StatusBadge
                              status={statusInfo[invoice.status].badge}
                              label={statusInfo[invoice.status].label}
                            />
                          </div>
                          <p className="mt-1 text-small text-muted-foreground">
                            {invoice.invoiceNumber} · Jatuh tempo {invoice.dueDate}
                          </p>
                          <p className="mt-1 font-semibold tabular-nums">
                            {rupiah(invoice.amount)}
                          </p>
                        </div>
                        {invoice.status === "paid" ? (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full sm:w-auto"
                            onClick={() => openReceipt(invoice)}
                          >
                            <ReceiptText aria-hidden="true" /> Lihat kuitansi digital
                          </Button>
                        ) : invoice.status === "pending_verification" ? (
                          <span className="text-small text-muted-foreground">
                            Bukti diterima klub
                          </span>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            className="w-full sm:w-auto"
                            onClick={() => {
                              setSelectedInvoice(invoice);
                              setError("");
                            }}
                          >
                            <Upload aria-hidden="true" /> Konfirmasi transfer
                          </Button>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </Section>

      <Section
        title="Rekening transfer resmi klub"
        description="Pastikan nama penerima sesuai sebelum melakukan transfer."
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
              <Landmark className="size-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-semibold">{organization.bankName}</p>
              <p className="mt-1 font-mono text-body tabular-nums">{organization.accountNumber}</p>
              <p className="mt-1 text-small text-muted-foreground">
                a.n. {organization.accountHolder}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => void navigator.clipboard?.writeText(organization.accountNumber)}
          >
            <Clipboard aria-hidden="true" /> Salin nomor rekening
          </Button>
        </div>
        <p className="mt-4 flex items-start gap-2 border-t pt-4 text-small text-muted-foreground">
          <ArrowUpRight className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Pembayaran digital tidak diproses oleh platform. Konfirmasi transfer akan ditinjau oleh
          bendahara klub.
        </p>
      </Section>

      <TransferDialog
        invoice={selectedInvoice}
        fileName={selectedFileName}
        error={error}
        onFileChange={setSelectedFileName}
        onSubmit={confirmTransfer}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedInvoice(undefined);
            setSelectedFileName("");
            setError("");
          }
        }}
      />
      <ReceiptDialog
        receipt={receipt}
        organizationName={organization.name}
        onOpenChange={(open) => {
          if (!open) setReceipt(undefined);
        }}
      />
    </div>
  );
}

function TransferDialog({
  invoice,
  fileName,
  error,
  onFileChange,
  onSubmit,
  onOpenChange,
}: {
  invoice: Invoice | undefined;
  fileName: string;
  error: string;
  onFileChange: (name: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Konfirmasi transfer</DialogTitle>
          <DialogDescription>
            {invoice
              ? `${invoice.playerName} · ${invoice.invoiceNumber} · ${rupiah(invoice.amount)}`
              : ""}
          </DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={onSubmit}>
          <label className="block space-y-1.5 text-small font-medium">
            Unggah bukti transfer
            <Input
              required
              type="file"
              accept="image/*,.pdf"
              onChange={(event) => onFileChange(event.target.files?.[0]?.name ?? "")}
            />
          </label>
          {fileName && (
            <p className="break-all text-small text-muted-foreground">File dipilih: {fileName}</p>
          )}
          <p className="text-small text-muted-foreground">
            Status tagihan berubah menjadi menunggu konfirmasi setelah bukti dikirim.
          </p>
          {error && (
            <p role="alert" className="text-small text-destructive">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="submit" disabled={!fileName}>
              <Upload aria-hidden="true" /> Kirim bukti transfer
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function ReceiptDialog({
  receipt,
  organizationName,
  onOpenChange,
}: {
  receipt: { invoice: Invoice; payment: PaymentRecord } | undefined;
  organizationName: string;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={Boolean(receipt)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Kuitansi digital</DialogTitle>
          <DialogDescription>
            Bukti pembayaran yang tercatat pada {organizationName}.
          </DialogDescription>
        </DialogHeader>
        {receipt && (
          <div className="space-y-3 rounded-md border p-4 text-small">
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Nomor kuitansi</span>
              <span className="font-mono font-semibold">{receipt.payment.id}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Nomor tagihan</span>
              <span className="font-mono">{receipt.invoice.invoiceNumber}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Tagihan</span>
              <span className="text-right">{receipt.invoice.title}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Dibayar</span>
              <span className="font-semibold tabular-nums">{rupiah(receipt.payment.amount)}</span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Waktu</span>
              <span>
                {new Intl.DateTimeFormat("id-ID", {
                  dateStyle: "medium",
                  timeStyle: "short",
                }).format(new Date(receipt.payment.paidAt))}
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-muted-foreground">Metode</span>
              <span>
                {receipt.payment.method === "bank_transfer"
                  ? "Transfer bank"
                  : receipt.payment.method === "cash"
                    ? "Tunai"
                    : "QRIS simulasi"}
              </span>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Tutup kuitansi
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
