import { createFileRoute } from "@tanstack/react-router";
import { FinancePage } from "@/features/finance/finance-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/finance")({
  head: () => pageHead("Finance & Payments", "Membership fees, invoices and payments overview."),
  component: FinancePage,
});
