import { useState, type FormEvent } from "react";
import { Banknote, CalendarClock, CircleDollarSign, FilePlus2 } from "lucide-react";
import { DataTable, type Column } from "@/components/ds/data-table";
import { EmptyState, SuccessState } from "@/components/ds/states";
import { FilterBar, FilterSelect } from "@/components/ds/filter-bar";
import {
  PageTabs,
  PageTabsContent,
  PageTabsList,
  PageTabsTrigger,
} from "@/components/ds/page-tabs";
import { Section } from "@/components/ds/section";
import { StatCard } from "@/components/ds/stat-card";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  getFeePlans,
  getFinanceOrganization,
  getFinanceSummary,
  getInvoiceRecipients,
  getInvoices,
  issueInvoice,
  recordManualPayment,
  type FeePlan,
  type Invoice,
  type ManualPaymentDetails,
} from "@/data/finance-repository";

const rupiah = (amount: number) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);

const invoiceStatus: Record<
  Invoice["status"],
  { badge: "active" | "pending" | "verified" | "cancelled"; label: string }
> = {
  paid: { badge: "verified", label: "Lunas" },
  unpaid: { badge: "pending", label: "Belum dibayar" },
  overdue: { badge: "cancelled", label: "Jatuh tempo" },
  pending_verification: { badge: "active", label: "Menunggu konfirmasi" },
};

const intervalLabel: Record<FeePlan["interval"], string> = {
  monthly: "Bulanan",
  term: "Per semester",
  one_off: "Sekali bayar",
};

const filterOptions = [
  { value: "all", label: "Semua status" },
  { value: "unpaid", label: "Belum Bayar" },
  { value: "pending_verification", label: "Menunggu Konfirmasi" },
  { value: "paid", label: "Lunas" },
];

export function OrgFinanceView() {
  const organization = getFinanceOrganization();
  const [filter, setFilter] = useState("all");
  const [refreshKey, setRefreshKey] = useState(0);
  const [selectedInvoice, setSelectedInvoice] = useState<Invoice>();
  const [selectedPlan, setSelectedPlan] = useState<FeePlan>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const summary = getFinanceSummary(organization.id);
  const feePlans = getFeePlans(organization.id);
  const allInvoices = getInvoices(organization.id);
  const invoices = allInvoices.filter((invoice) => {
    if (filter === "unpaid") return invoice.status === "unpaid" || invoice.status === "overdue";
    return filter === "all" || invoice.status === filter;
  });

  const savePayment = (details: ManualPaymentDetails) => {
    if (!selectedInvoice) return;
    const result = recordManualPayment(selectedInvoice.id, details);
    if (!result.ok) {
      setError(
        result.reason === "amount_mismatch"
          ? "Nominal pembayaran harus sama dengan total tagihan."
          : "Pembayaran belum dapat dicatat. Periksa kembali datanya.",
      );
      return;
    }
    setError("");
    setSelectedInvoice(undefined);
    setNotice(
      `Pembayaran ${result.payment.id} berhasil dicatat untuk ${result.invoice.playerName}.`,
    );
    setRefreshKey((key) => key + 1);
  };

  const saveInvoice = (details: {
    playerId: string;
    playerName: string;
    guardianId: string;
    dueDate: string;
  }) => {
    if (!selectedPlan) return;
    const result = issueInvoice(organization.id, { ...details, feePlanId: selectedPlan.id });
    if (!result.ok) {
      setError(
        result.reason === "duplicate_invoice"
          ? "Tagihan untuk pemain dan tanggal tersebut sudah diterbitkan."
          : "Tagihan belum dapat diterbitkan. Periksa paket dan data pemain.",
      );
      return;
    }
    setError("");
    setSelectedPlan(undefined);
    setNotice(
      `Tagihan ${result.invoice.invoiceNumber} diterbitkan untuk ${result.invoice.playerName}.`,
    );
    setRefreshKey((key) => key + 1);
  };

  const columns: Column<Invoice>[] = [
    {
      key: "invoice",
      header: "Tagihan",
      cell: (invoice) => (
        <div>
          <p className="font-semibold">{invoice.title}</p>
          <p className="mt-0.5 text-small text-muted-foreground">{invoice.invoiceNumber}</p>
        </div>
      ),
    },
    {
      key: "player",
      header: "Pemain",
      cell: (invoice) => (
        <div>
          <p className="font-semibold">{invoice.playerName}</p>
          <p className="mt-0.5 text-small text-muted-foreground">Jatuh tempo {invoice.dueDate}</p>
        </div>
      ),
    },
    {
      key: "amount",
      header: "Nominal",
      cell: (invoice) => (
        <span className="font-semibold tabular-nums">{rupiah(invoice.amount)}</span>
      ),
    },
    {
      key: "status",
      header: "Status",
      cell: (invoice) => (
        <StatusBadge
          status={invoiceStatus[invoice.status].badge}
          label={invoiceStatus[invoice.status].label}
        />
      ),
    },
    {
      key: "action",
      header: "Aksi",
      cell: (invoice) =>
        invoice.status === "paid" ? (
          <span className="text-small text-muted-foreground">Tercatat</span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={(event) => {
              event.stopPropagation();
              setSelectedInvoice(invoice);
            }}
          >
            <Banknote aria-hidden="true" /> Catat pembayaran
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      {notice && <SuccessState title="Perubahan tersimpan" description={notice} className="py-5" />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total tagihan diterbitkan"
          value={rupiah(summary.totalBilled)}
          hint={`${summary.invoiceCount} tagihan`}
          icon={FilePlus2}
        />
        <StatCard
          label="Total dana diterima"
          value={rupiah(summary.totalReceived)}
          hint="Pembayaran terkonfirmasi"
          icon={CircleDollarSign}
        />
        <StatCard
          label="Sisa tunggakan"
          value={rupiah(summary.outstanding)}
          hint="Belum terkonfirmasi lunas"
          icon={Banknote}
        />
        <StatCard
          label="Tagihan jatuh tempo"
          value={summary.overdueCount.toLocaleString("id-ID")}
          hint={rupiah(summary.overdueAmount)}
          icon={CalendarClock}
        />
      </div>

      <PageTabs defaultValue="invoices" key={refreshKey}>
        <PageTabsList aria-label="Bagian Finance organisasi">
          <PageTabsTrigger value="invoices">Tagihan Aktif</PageTabsTrigger>
          <PageTabsTrigger value="plans">Paket Iuran</PageTabsTrigger>
        </PageTabsList>

        <PageTabsContent value="invoices" className="space-y-4">
          <FilterBar>
            <FilterSelect
              value={filter}
              onChange={setFilter}
              options={filterOptions}
              placeholder="Filter status"
            />
          </FilterBar>
          <Section
            title="Daftar tagihan"
            description={`${organization.name} · status pembayaran bersifat internal organisasi.`}
            flush
          >
            <DataTable
              rows={invoices}
              columns={columns}
              getRowId={(invoice) => invoice.id}
              getRowLabel={(invoice) => invoice.invoiceNumber}
              onRowClick={(invoice) => invoice.status !== "paid" && setSelectedInvoice(invoice)}
              mobileRow={(invoice) => (
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-semibold">{invoice.playerName}</p>
                      <p className="text-small text-muted-foreground">
                        {invoice.invoiceNumber} · {invoice.title}
                      </p>
                    </div>
                    <StatusBadge
                      status={invoiceStatus[invoice.status].badge}
                      label={invoiceStatus[invoice.status].label}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-3 text-small">
                    <span className="font-semibold tabular-nums">{rupiah(invoice.amount)}</span>
                    <span className="text-muted-foreground">Jatuh tempo {invoice.dueDate}</span>
                  </div>
                  {invoice.paymentProofNote && (
                    <p className="break-all text-small text-muted-foreground">
                      Bukti: {invoice.paymentProofNote}
                    </p>
                  )}
                </div>
              )}
              empty={
                <EmptyState
                  title="Tidak ada tagihan"
                  description="Coba pilih status lain atau terbitkan tagihan dari paket iuran."
                />
              }
            />
          </Section>
        </PageTabsContent>

        <PageTabsContent value="plans">
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {feePlans.map((plan) => (
              <Section
                key={plan.id}
                title={plan.title}
                description={plan.description}
                action={<StatusBadge status="active" label={intervalLabel[plan.interval]} />}
              >
                <p className="font-display text-2xl font-semibold tabular-nums">
                  {rupiah(plan.amount)}
                </p>
                <p className="mt-2 text-small text-muted-foreground">
                  Target tim: {plan.targetTeamIds.join(", ")}
                </p>
                <Button
                  className="mt-5 w-full"
                  variant="outline"
                  onClick={() => {
                    setSelectedPlan(plan);
                    setError("");
                  }}
                >
                  <FilePlus2 aria-hidden="true" /> Terbitkan tagihan
                </Button>
              </Section>
            ))}
          </div>
        </PageTabsContent>
      </PageTabs>

      <PaymentDialog
        invoice={selectedInvoice}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedInvoice(undefined);
            setError("");
          }
        }}
        onSave={savePayment}
      />
      <IssueInvoiceDialog
        plan={selectedPlan}
        error={error}
        onOpenChange={(open) => {
          if (!open) {
            setSelectedPlan(undefined);
            setError("");
          }
        }}
        onSave={saveInvoice}
      />
    </div>
  );
}

function PaymentDialog({
  invoice,
  error,
  onOpenChange,
  onSave,
}: {
  invoice: Invoice | undefined;
  error: string;
  onOpenChange: (open: boolean) => void;
  onSave: (details: ManualPaymentDetails) => void;
}) {
  const [paidAt, setPaidAt] = useState("2027-01-10T09:00");
  const [method, setMethod] = useState<ManualPaymentDetails["method"]>("bank_transfer");
  const [proofNote, setProofNote] = useState("");

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!invoice) return;
    onSave({
      amount: invoice.amount,
      paidAt,
      method,
      proofNote,
      recordedBy: "Bendahara SSB Garuda",
    });
  };

  return (
    <Dialog open={Boolean(invoice)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Catat konfirmasi pembayaran</DialogTitle>
          <DialogDescription>
            {invoice ? `${invoice.playerName} · ${invoice.invoiceNumber}` : ""}
          </DialogDescription>
        </DialogHeader>
        {invoice && (
          <form className="space-y-4" onSubmit={submit}>
            <p className="rounded-md bg-muted/50 px-3 py-2 font-semibold tabular-nums">
              Total tagihan {rupiah(invoice.amount)}
            </p>
            {invoice.paymentProofNote && (
              <p className="break-all text-small text-muted-foreground">
                Bukti transfer wali: {invoice.paymentProofNote}
              </p>
            )}
            <label className="block space-y-1.5 text-small font-medium">
              Waktu pembayaran
              <Input
                required
                type="datetime-local"
                value={paidAt}
                onChange={(event) => setPaidAt(event.target.value)}
              />
            </label>
            <label className="block space-y-1.5 text-small font-medium">
              Metode pembayaran
              <Select
                value={method}
                onValueChange={(value) => setMethod(value as ManualPaymentDetails["method"])}
              >
                <SelectTrigger aria-label="Metode pembayaran">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bank_transfer">Transfer bank</SelectItem>
                  <SelectItem value="cash">Tunai</SelectItem>
                  <SelectItem value="qris_mock">QRIS simulasi</SelectItem>
                </SelectContent>
              </Select>
            </label>
            <label className="block space-y-1.5 text-small font-medium">
              Catatan bukti bayar
              <Textarea
                required
                rows={3}
                value={proofNote}
                onChange={(event) => setProofNote(event.target.value)}
                placeholder="Nomor referensi atau catatan verifikasi"
              />
            </label>
            {error && (
              <p role="alert" className="text-small text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="submit">
                <Banknote aria-hidden="true" /> Konfirmasi lunas
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

function IssueInvoiceDialog({
  plan,
  error,
  onOpenChange,
  onSave,
}: {
  plan: FeePlan | undefined;
  error: string;
  onOpenChange: (open: boolean) => void;
  onSave: (details: {
    playerId: string;
    playerName: string;
    guardianId: string;
    dueDate: string;
  }) => void;
}) {
  const recipients = getInvoiceRecipients(getFinanceOrganization().id);
  const [playerId, setPlayerId] = useState(recipients[0]?.playerId ?? "");
  const [dueDate, setDueDate] = useState("2027-02-15");
  const selectedRecipient = recipients.find((recipient) => recipient.playerId === playerId);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedRecipient) return;
    onSave({ ...selectedRecipient, dueDate });
  };

  return (
    <Dialog open={Boolean(plan)} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Terbitkan tagihan</DialogTitle>
          <DialogDescription>
            {plan ? `${plan.title} · ${rupiah(plan.amount)}` : ""}
          </DialogDescription>
        </DialogHeader>
        {plan && (
          <form className="space-y-4" onSubmit={submit}>
            <label className="block space-y-1.5 text-small font-medium">
              Pemain dan wali
              <Select value={playerId} onValueChange={setPlayerId}>
                <SelectTrigger aria-label="Pemain dan wali">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {recipients.map((recipient) => (
                    <SelectItem key={recipient.playerId} value={recipient.playerId}>
                      {recipient.playerName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </label>
            <label className="block space-y-1.5 text-small font-medium">
              Tanggal jatuh tempo
              <Input
                required
                type="date"
                value={dueDate}
                onChange={(event) => setDueDate(event.target.value)}
              />
            </label>
            {error && (
              <p role="alert" className="text-small text-destructive">
                {error}
              </p>
            )}
            <DialogFooter>
              <Button type="submit" disabled={!selectedRecipient}>
                <FilePlus2 aria-hidden="true" /> Terbitkan tagihan
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
