import { describe, expect, it } from "vitest";
import {
  getFeePlans,
  getFinanceSummary,
  getInvoices,
  getInvoicesForGuardian,
  getPaymentReceipt,
  issueInvoice,
  recordManualPayment,
  submitTransferConfirmation,
} from "@/data/finance-repository";

describe("finance repository", () => {
  it("returns the Garuda fee plans and organization-scoped invoice summary", () => {
    expect(getFeePlans("garuda").map((plan) => plan.title)).toEqual([
      "SPP Bulanan U-10 & U-12",
      "Registrasi & Kit Seragam 2027",
      "Iuran Kompetisi Makassar Youth Cup",
    ]);
    expect(getInvoices("garuda", "paid")).toEqual([
      expect.objectContaining({ playerName: "Muhammad Rizky Pratama", status: "paid" }),
    ]);
    expect(getInvoices("another-organization")).toEqual([]);
    expect(getFinanceSummary("garuda")).toMatchObject({
      totalBilled: expect.any(Number),
      totalReceived: expect.any(Number),
      outstanding: expect.any(Number),
      overdueCount: expect.any(Number),
    });
  });

  it("returns only invoices belonging to the requested guardian", () => {
    const invoices = getInvoicesForGuardian("g-1");

    expect(invoices.map((invoice) => invoice.playerName)).toContain("Muhammad Rizky Pratama");
    expect(invoices.map((invoice) => invoice.playerName)).toContain("Andi Baso Pratama");
    expect(invoices.map((invoice) => invoice.playerName)).not.toContain("Fajar Pratama");
    expect(getInvoicesForGuardian("unknown-guardian")).toEqual([]);
  });

  it("scopes digital receipts to the guardian who owns the paid invoice", () => {
    expect(getPaymentReceipt("inv-rizky-spp-2027-01", "g-1")).toMatchObject({
      invoiceId: "inv-rizky-spp-2027-01",
      amount: 250_000,
      method: "bank_transfer",
    });
    expect(getPaymentReceipt("inv-rizky-spp-2027-01", "g-2")).toBeUndefined();
  });

  it("issues a plan-priced invoice to a linked player", () => {
    expect(
      issueInvoice("garuda", {
        playerId: "finance-player-fajar",
        playerName: "Fajar Pratama",
        guardianId: "g-2",
        feePlanId: "fee-myc-2027",
        dueDate: "2027-02-01",
      }),
    ).toMatchObject({
      ok: true,
      invoice: {
        organizationId: "garuda",
        playerName: "Fajar Pratama",
        title: "Iuran Kompetisi Makassar Youth Cup",
        amount: 150_000,
        status: "unpaid",
      },
    });
  });

  it("requires exact payment amount, records admin payment, and preserves the receipt record", () => {
    expect(
      recordManualPayment("inv-andi-registration", {
        amount: 700_000,
        paidAt: "2027-01-10T09:00:00+08:00",
        method: "bank_transfer",
        proofNote: "Mutasi Mandiri",
        recordedBy: "Admin Garuda",
      }),
    ).toMatchObject({ ok: false, reason: "amount_mismatch" });

    const outstandingBefore = getFinanceSummary("garuda").outstanding;
    const result = recordManualPayment("inv-andi-registration", {
      amount: 750_000,
      paidAt: "2027-01-10T09:00:00+08:00",
      method: "bank_transfer",
      proofNote: "Mutasi Mandiri",
      recordedBy: "Admin Garuda",
    });
    expect(result).toMatchObject({ ok: true, invoice: { status: "paid" } });
    expect(getFinanceSummary("garuda").outstanding).toBe(outstandingBefore - 750_000);
    expect(
      recordManualPayment("inv-andi-registration", {
        amount: 750_000,
        paidAt: "2027-01-10T09:00:00+08:00",
        method: "bank_transfer",
        proofNote: "Mutasi Mandiri",
        recordedBy: "Admin Garuda",
      }),
    ).toMatchObject({ ok: false, reason: "invoice_already_paid" });
  });

  it("moves a guardian-owned invoice to verification without marking it paid", () => {
    expect(
      submitTransferConfirmation("g-1", "inv-andi-spp", "Bukti transfer Mandiri"),
    ).toMatchObject({
      ok: true,
      invoice: { status: "pending_verification" },
    });
    expect(
      submitTransferConfirmation("g-2", "inv-andi-spp", "Bukti milik wali lain"),
    ).toMatchObject({
      ok: false,
      reason: "forbidden",
    });
  });
});
