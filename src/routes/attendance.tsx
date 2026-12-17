import { createFileRoute } from "@tanstack/react-router";
import { AttendancePage } from "@/features/attendance/attendance-page";
import { pageHead } from "@/lib/seo";

export const Route = createFileRoute("/attendance")({
  head: () =>
    pageHead(
      "Attendance",
      "Consent-aware session check-ins, attendance history and team participation rates.",
    ),
  component: AttendancePage,
});
