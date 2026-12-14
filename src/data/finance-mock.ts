export type FeePlan = {
  id: string;
  organizationId: string;
  title: string;
  amount: number;
  interval: "monthly" | "term" | "one_off";
  targetTeamIds: string[];
  description: string;
};

export type Invoice = {
  id: string;
  invoiceNumber: string;
  organizationId: string;
  playerId: string;
  playerName: string;
  guardianId: string;
  feePlanId: string;
  title: string;
  amount: number;
  dueDate: string;
  status: "paid" | "unpaid" | "overdue" | "pending_verification";
  paidAt?: string;
  paymentMethod?: string;
  paymentProofNote?: string;
};

export type PaymentRecord = {
  id: string;
  invoiceId: string;
  amount: number;
  paidAt: string;
  method: "bank_transfer" | "cash" | "qris_mock";
  proofNote: string;
  recordedBy: string;
};

export const FINANCE_ORGANIZATION = {
  id: "garuda",
  name: "SSB Garuda Makassar",
  bankName: "Bank Mandiri",
  accountNumber: "152-00-1928374-1",
  accountHolder: "SSB Garuda Makassar",
};

export const FEE_PLANS: FeePlan[] = [
  {
    id: "fee-spp-monthly",
    organizationId: "garuda",
    title: "SPP Bulanan U-10 & U-12",
    amount: 250_000,
    interval: "monthly",
    targetTeamIds: ["garuda-u10", "garuda-u12"],
    description: "Iuran pembinaan dan operasional latihan bulanan.",
  },
  {
    id: "fee-registration-kit-2027",
    organizationId: "garuda",
    title: "Registrasi & Kit Seragam 2027",
    amount: 750_000,
    interval: "one_off",
    targetTeamIds: ["garuda-u10", "garuda-u12"],
    description: "Biaya registrasi musim 2027 termasuk satu set seragam pertandingan.",
  },
  {
    id: "fee-myc-2027",
    organizationId: "garuda",
    title: "Iuran Kompetisi Makassar Youth Cup",
    amount: 150_000,
    interval: "one_off",
    targetTeamIds: ["garuda-u10", "garuda-u12"],
    description: "Kontribusi pendaftaran pemain untuk Makassar Youth Cup 2027.",
  },
];

export const INITIAL_INVOICES: Invoice[] = [
  {
    id: "inv-rizky-spp-2027-01",
    invoiceNumber: "GAR-2027-001",
    organizationId: "garuda",
    playerId: "p-123",
    playerName: "Muhammad Rizky Pratama",
    guardianId: "g-1",
    feePlanId: "fee-spp-monthly",
    title: "SPP Januari 2027",
    amount: 250_000,
    dueDate: "2027-01-10",
    status: "paid",
    paidAt: "2027-01-08T09:30:00+08:00",
    paymentMethod: "bank_transfer",
  },
  {
    id: "inv-andi-registration",
    invoiceNumber: "GAR-2027-002",
    organizationId: "garuda",
    playerId: "p-125",
    playerName: "Andi Baso Pratama",
    guardianId: "g-1",
    feePlanId: "fee-registration-kit-2027",
    title: "Registrasi & Kit Seragam 2027",
    amount: 750_000,
    dueDate: "2027-01-15",
    status: "pending_verification",
    paymentMethod: "bank_transfer",
    paymentProofNote: "Bukti transfer Mandiri · andi-baso-januari.jpg",
  },
  {
    id: "inv-andi-spp",
    invoiceNumber: "GAR-2027-003",
    organizationId: "garuda",
    playerId: "p-125",
    playerName: "Andi Baso Pratama",
    guardianId: "g-1",
    feePlanId: "fee-spp-monthly",
    title: "SPP Januari 2027",
    amount: 250_000,
    dueDate: "2027-01-15",
    status: "unpaid",
  },
  {
    id: "inv-fajar-spp",
    invoiceNumber: "GAR-2027-004",
    organizationId: "garuda",
    playerId: "finance-player-fajar",
    playerName: "Fajar Pratama",
    guardianId: "g-2",
    feePlanId: "fee-spp-monthly",
    title: "SPP Januari 2027",
    amount: 250_000,
    dueDate: "2027-01-20",
    status: "unpaid",
  },
  {
    id: "inv-fajar-myc",
    invoiceNumber: "GAR-2026-095",
    organizationId: "garuda",
    playerId: "finance-player-fajar",
    playerName: "Fajar Pratama",
    guardianId: "g-2",
    feePlanId: "fee-myc-2027",
    title: "Makassar Youth Cup · uang muka",
    amount: 150_000,
    dueDate: "2026-12-01",
    status: "overdue",
  },
];

export const INITIAL_PAYMENT_RECORDS: PaymentRecord[] = [
  {
    id: "payment-rizky-spp-2027-01",
    invoiceId: "inv-rizky-spp-2027-01",
    amount: 250_000,
    paidAt: "2027-01-08T09:30:00+08:00",
    method: "bank_transfer",
    proofNote: "Transfer Mandiri · tercatat oleh bendahara klub",
    recordedBy: "Bendahara SSB Garuda",
  },
];
