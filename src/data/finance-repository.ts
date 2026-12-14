import {
  FEE_PLANS,
  FINANCE_ORGANIZATION,
  INITIAL_INVOICES,
  INITIAL_PAYMENT_RECORDS,
  type FeePlan,
  type Invoice,
  type PaymentRecord,
} from "@/data/finance-mock";

export type { FeePlan, Invoice, PaymentRecord } from "@/data/finance-mock";

let invoices = INITIAL_INVOICES.map((invoice) => ({ ...invoice }));
let paymentRecords = INITIAL_PAYMENT_RECORDS.map((payment) => ({ ...payment }));

export function getFinanceOrganization() {
  return { ...FINANCE_ORGANIZATION };
}

export interface FinanceRecipient {
  playerId: string;
  playerName: string;
  guardianId: string;
}

export function getInvoiceRecipients(organizationId: string): FinanceRecipient[] {
  const recipients = new Map<string, FinanceRecipient>();
  invoices
    .filter((invoice) => invoice.organizationId === organizationId)
    .forEach((invoice) =>
      recipients.set(invoice.playerId, {
        playerId: invoice.playerId,
        playerName: invoice.playerName,
        guardianId: invoice.guardianId,
      }),
    );
  return [...recipients.values()].sort((left, right) =>
    left.playerName.localeCompare(right.playerName),
  );
}

export function getFeePlans(organizationId: string): FeePlan[] {
  return FEE_PLANS.filter((plan) => plan.organizationId === organizationId).map((plan) => ({
    ...plan,
    targetTeamIds: [...plan.targetTeamIds],
  }));
}

export function getInvoices(organizationId: string, filterStatus?: Invoice["status"]): Invoice[] {
  return invoices
    .filter((invoice) => invoice.organizationId === organizationId)
    .filter((invoice) => !filterStatus || invoice.status === filterStatus)
    .sort((left, right) => left.dueDate.localeCompare(right.dueDate))
    .map((invoice) => ({ ...invoice }));
}

export function getInvoicesForGuardian(guardianId: string): Invoice[] {
  if (!guardianId) return [];
  return invoices
    .filter((invoice) => invoice.guardianId === guardianId)
    .sort(
      (left, right) =>
        left.playerName.localeCompare(right.playerName) ||
        left.dueDate.localeCompare(right.dueDate),
    )
    .map((invoice) => ({ ...invoice }));
}

export interface FinanceSummary {
  invoiceCount: number;
  totalBilled: number;
  totalReceived: number;
  outstanding: number;
  overdueCount: number;
  overdueAmount: number;
}

export function getFinanceSummary(organizationId: string): FinanceSummary {
  const organizationInvoices = invoices.filter(
    (invoice) => invoice.organizationId === organizationId,
  );
  const paidInvoices = organizationInvoices.filter((invoice) => invoice.status === "paid");
  const outstandingInvoices = organizationInvoices.filter((invoice) => invoice.status !== "paid");
  const overdueInvoices = organizationInvoices.filter((invoice) => invoice.status === "overdue");
  return {
    invoiceCount: organizationInvoices.length,
    totalBilled: organizationInvoices.reduce((total, invoice) => total + invoice.amount, 0),
    totalReceived: paidInvoices.reduce((total, invoice) => total + invoice.amount, 0),
    outstanding: outstandingInvoices.reduce((total, invoice) => total + invoice.amount, 0),
    overdueCount: overdueInvoices.length,
    overdueAmount: overdueInvoices.reduce((total, invoice) => total + invoice.amount, 0),
  };
}

export type ManualPaymentDetails = Omit<PaymentRecord, "id" | "invoiceId">;

export type ManualPaymentResult =
  | { ok: true; invoice: Invoice; payment: PaymentRecord }
  | {
      ok: false;
      reason: "invoice_not_found" | "invoice_already_paid" | "amount_mismatch" | "invalid_payment";
    };

export function recordManualPayment(
  invoiceId: string,
  details: ManualPaymentDetails,
): ManualPaymentResult {
  const invoice = invoices.find((item) => item.id === invoiceId);
  if (!invoice) return { ok: false, reason: "invoice_not_found" };
  if (invoice.status === "paid") return { ok: false, reason: "invoice_already_paid" };
  if (details.amount !== invoice.amount) return { ok: false, reason: "amount_mismatch" };
  if (
    !details.proofNote.trim() ||
    !details.recordedBy.trim() ||
    !Number.isFinite(Date.parse(details.paidAt))
  ) {
    return { ok: false, reason: "invalid_payment" };
  }

  const payment: PaymentRecord = {
    ...details,
    id: `payment-${invoice.id}-${Date.now()}`,
    invoiceId: invoice.id,
  };
  const paidInvoice: Invoice = {
    ...invoice,
    status: "paid",
    paidAt: details.paidAt,
    paymentMethod: details.method,
  };
  invoices = invoices.map((item) => (item.id === invoice.id ? paidInvoice : item));
  paymentRecords = [...paymentRecords, payment];
  return { ok: true, invoice: { ...paidInvoice }, payment: { ...payment } };
}

export type TransferConfirmationResult =
  | { ok: true; invoice: Invoice }
  | { ok: false; reason: "forbidden" | "invoice_not_found" | "invalid_status" | "invalid_proof" };

export function submitTransferConfirmation(
  guardianId: string,
  invoiceId: string,
  proofNote: string,
): TransferConfirmationResult {
  const invoice = invoices.find((item) => item.id === invoiceId);
  if (!invoice) return { ok: false, reason: "invoice_not_found" };
  if (invoice.guardianId !== guardianId) return { ok: false, reason: "forbidden" };
  if (invoice.status !== "unpaid" && invoice.status !== "overdue") {
    return { ok: false, reason: "invalid_status" };
  }
  if (!proofNote.trim()) return { ok: false, reason: "invalid_proof" };

  const updated: Invoice = {
    ...invoice,
    status: "pending_verification",
    paymentMethod: "bank_transfer",
  };
  updated.paymentProofNote = proofNote.trim();
  invoices = invoices.map((item) => (item.id === invoice.id ? updated : item));
  return { ok: true, invoice: { ...updated } };
}

export function getPaymentReceipt(
  invoiceId: string,
  guardianId: string,
): PaymentRecord | undefined {
  const invoice = invoices.find(
    (item) => item.id === invoiceId && item.guardianId === guardianId && item.status === "paid",
  );
  if (!invoice) return undefined;
  const payment = paymentRecords.find((item) => item.invoiceId === invoiceId);
  return payment ? { ...payment } : undefined;
}

export function getTransferProofNote(invoiceId: string, organizationId = FINANCE_ORGANIZATION.id) {
  const invoice = invoices.find(
    (item) => item.id === invoiceId && item.organizationId === organizationId,
  );
  return invoice?.paymentProofNote;
}

export type IssueInvoiceDetails = {
  playerId: string;
  playerName: string;
  guardianId: string;
  feePlanId: string;
  dueDate: string;
};

export type IssueInvoiceResult =
  | { ok: true; invoice: Invoice }
  | { ok: false; reason: "fee_plan_not_found" | "invalid_invoice" | "duplicate_invoice" };

export function issueInvoice(
  organizationId: string,
  details: IssueInvoiceDetails,
): IssueInvoiceResult {
  const plan = FEE_PLANS.find(
    (item) => item.id === details.feePlanId && item.organizationId === organizationId,
  );
  if (!plan) return { ok: false, reason: "fee_plan_not_found" };
  if (
    !details.playerId.trim() ||
    !details.playerName.trim() ||
    !details.guardianId.trim() ||
    !Number.isFinite(Date.parse(details.dueDate))
  ) {
    return { ok: false, reason: "invalid_invoice" };
  }
  if (
    invoices.some(
      (invoice) =>
        invoice.organizationId === organizationId &&
        invoice.playerId === details.playerId &&
        invoice.feePlanId === plan.id &&
        invoice.dueDate === details.dueDate &&
        invoice.status !== "paid",
    )
  ) {
    return { ok: false, reason: "duplicate_invoice" };
  }

  const year = new Date(`${details.dueDate}T00:00:00`).getFullYear();
  const sequence = invoices.length + 1;
  const invoice: Invoice = {
    id: `inv-${organizationId}-${sequence}`,
    invoiceNumber: `${organizationId === FINANCE_ORGANIZATION.id ? "GAR" : organizationId.toUpperCase()}-${year}-${String(sequence).padStart(3, "0")}`,
    organizationId,
    playerId: details.playerId,
    playerName: details.playerName,
    guardianId: details.guardianId,
    feePlanId: plan.id,
    title: plan.title,
    amount: plan.amount,
    dueDate: details.dueDate,
    status: "unpaid",
  };
  invoices = [...invoices, invoice];
  return { ok: true, invoice: { ...invoice } };
}
