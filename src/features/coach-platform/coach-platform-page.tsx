import { useState } from "react";
import { BadgeCheck, BookOpen, CalendarDays, Clock3, MapPin, ShieldCheck } from "lucide-react";
import { PageHeader } from "@/components/ds/page-header";
import {
  PageTabs,
  PageTabsContent,
  PageTabsList,
  PageTabsTrigger,
} from "@/components/ds/page-tabs";
import { PrototypeNotice } from "@/components/ds/prototype-notice";
import { Section } from "@/components/ds/section";
import { LoadingState, PermissionState } from "@/components/ds/states";
import { StatusBadge } from "@/components/ds/status-badge";
import { Switch } from "@/components/ui/switch";
import {
  getCoachPlatformActor,
  getCoachProfile,
  listCoachLicences,
  listCoachingHistory,
  listCpdCourses,
  updateCoachLicenceVisibility,
  type CoachLicence,
} from "@/data/coach-platform-repository";
import { useRole } from "@/lib/role-context";

const dateLabel = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "long", year: "numeric" }).format(
    new Date(value),
  );

const licenceStatus: Record<CoachLicence["verificationStatus"], string> = {
  verified: "Terverifikasi",
  pending: "Menunggu verifikasi",
  expired: "Kedaluwarsa",
};

const licenceBadgeStatus: Record<
  CoachLicence["verificationStatus"],
  "verified" | "pending" | "archived"
> = {
  verified: "verified",
  pending: "pending",
  expired: "archived",
};

export function CoachPlatformPage() {
  const { role, ready } = useRole();
  const [, setRefreshKey] = useState(0);
  const actor = getCoachPlatformActor(role);
  const coachFootballId = actor.coachFootballId;
  const profile = coachFootballId ? getCoachProfile(actor, coachFootballId) : undefined;
  const licences = coachFootballId ? listCoachLicences(actor, coachFootballId) : [];
  const career = coachFootballId ? listCoachingHistory(actor, coachFootballId) : [];
  const courses = listCpdCourses(actor);

  if (!ready) return <LoadingState rows={3} />;
  if (!profile || !coachFootballId) {
    return (
      <PermissionState
        title="Coach Passport tidak tersedia"
        description="Lisensi dan riwayat karier hanya dapat dikelola oleh pemilik Football ID pelatih."
      />
    );
  }

  const changeVisibility = (licenceId: string, visibility: CoachLicence["visibility"]) => {
    const result = updateCoachLicenceVisibility(actor, licenceId, visibility);
    if (result.ok) setRefreshKey((key) => key + 1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Professional Network · Preview"
        title="Coach Platform"
        description="Satu passport digital untuk lisensi, rekam karier, dan pengembangan kepelatihan."
      />
      <PrototypeNotice moduleId="coach" />

      <Section
        title="Digital Coaching Passport"
        description="Identitas profesional milik pelatih, terhubung ke Football ID pribadi."
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <div className="grid size-14 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
              <BadgeCheck className="size-7" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-h2 truncate">{profile.displayName}</h2>
              <p className="mt-1 flex items-center gap-1.5 text-small text-muted-foreground">
                <MapPin className="size-4 shrink-0" aria-hidden="true" /> {profile.homeBase}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 sm:justify-end">
            <StatusBadge status="verified" label="Football ID terhubung" />
            <span className="inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-small font-medium">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" /> {licences.length}{" "}
              lisensi
            </span>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-1 gap-3 border-t pt-4 sm:grid-cols-2">
          <div>
            <p className="text-label text-muted-foreground">Football ID Pelatih</p>
            <p className="mt-1 break-all font-mono text-small">{profile.coachFootballId}</p>
          </div>
          <div>
            <p className="text-label text-muted-foreground">Lisensi utama</p>
            <p className="mt-1 text-small font-semibold">Lisensi C PSSI · AFC Grassroots</p>
          </div>
        </div>
      </Section>

      <PageTabs defaultValue="licences">
        <PageTabsList aria-label="Bagian Coach Platform">
          <PageTabsTrigger value="licences">Kredensial &amp; Lisensi</PageTabsTrigger>
          <PageTabsTrigger value="career">Riwayat Melatih (Career History)</PageTabsTrigger>
          <PageTabsTrigger value="cpd">Pengembangan Berkelanjutan (CPD)</PageTabsTrigger>
        </PageTabsList>

        <PageTabsContent value="licences" className="space-y-4">
          <div className="grid gap-4 md:grid-cols-2">
            {licences.map((licence) => (
              <Section
                key={licence.id}
                title={licence.level}
                description={`${licence.issuer} · ${licence.licenceNumber}`}
                action={
                  <StatusBadge
                    status={licenceBadgeStatus[licence.verificationStatus]}
                    label={licenceStatus[licence.verificationStatus]}
                  />
                }
              >
                <div className="grid grid-cols-1 gap-3 text-small sm:grid-cols-2">
                  <div>
                    <p className="text-label text-muted-foreground">Diterbitkan</p>
                    <p className="mt-1">{dateLabel(licence.issuedAt)}</p>
                  </div>
                  <div>
                    <p className="text-label text-muted-foreground">Berlaku sampai</p>
                    <p className="mt-1">{dateLabel(licence.expiresAt)}</p>
                  </div>
                </div>
                <label className="mt-5 flex min-h-11 items-center justify-between gap-4 border-t pt-4 text-small">
                  <span className="min-w-0">
                    <span className="block font-semibold">Tampilkan di passport publik</span>
                    <span className="mt-0.5 block text-muted-foreground">
                      {licence.visibility === "public"
                        ? "Dapat dilihat oleh orang lain"
                        : "Hanya Anda yang dapat melihat"}
                    </span>
                  </span>
                  <Switch
                    checked={licence.visibility === "public"}
                    onCheckedChange={(checked) =>
                      changeVisibility(licence.id, checked ? "public" : "private")
                    }
                    aria-label={`Visibilitas publik ${licence.level}`}
                  />
                </label>
              </Section>
            ))}
          </div>
        </PageTabsContent>

        <PageTabsContent value="career">
          <Section
            title="Riwayat melatih"
            description="Karier ini melekat pada Football ID Coach Budi Santoso."
          >
            <ol className="divide-y">
              {career.map((record) => (
                <li key={record.id} className="flex gap-4 py-4 first:pt-0 last:pb-0">
                  <span className="mt-1 grid size-9 shrink-0 place-items-center rounded-md bg-muted text-muted-foreground">
                    <BookOpen className="size-4" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-semibold">{record.organizationName}</h3>
                      {record.isCurrent && <StatusBadge status="active" label="Saat ini" />}
                    </div>
                    <p className="mt-1 text-small text-muted-foreground">
                      {record.roleTitle} · {record.teamName} · {record.ageCategory}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-small">
                      <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
                      {record.startYear} – {record.endYear ?? "Sekarang"}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Section>
        </PageTabsContent>

        <PageTabsContent value="cpd">
          <Section
            title="Pengembangan berkelanjutan"
            description="Kredit CPD dan bukti pembelajaran profesional."
          >
            <ul className="divide-y">
              {courses.map((course) => (
                <li
                  key={course.id}
                  className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center"
                >
                  <span className="grid size-10 shrink-0 place-items-center rounded-md bg-accent text-accent-foreground">
                    <Clock3 className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className="font-semibold">{course.title}</h3>
                    <p className="mt-1 text-small text-muted-foreground">
                      {course.organizer} · {dateLabel(course.completedAt)}
                    </p>
                    <p className="mt-1 break-all text-small">Sertifikat {course.certificateId}</p>
                  </div>
                  <span className="shrink-0 text-small font-semibold">{course.hours} jam</span>
                </li>
              ))}
            </ul>
          </Section>
        </PageTabsContent>
      </PageTabs>
    </div>
  );
}
