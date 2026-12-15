# Audit Codebase dan Peta Gap

**Tanggal:** 2026-12-15  
**Cakupan:** source aplikasi, konfigurasi, tests, package/dependencies, dokumentasi, dan seluruh migration Supabase yang tersedia di checkout.  
**Mode:** inspeksi source/database read-only. File `.env` dan `docker.env` tidak dibaca. Cache lokal `.temp/rest-version` dikosongkan untuk memperbaiki `supabase start`; laporan ini mencatat temuan. Tidak ada source aplikasi, migration, atau project hosted yang diubah.

## Kesimpulan

**Status keseluruhan: BELUM SIAP untuk data operasional nyata, terutama data anak, consent, dokumen identitas, dan penggunaan environment lokal yang aman.** Repo bukan lagi sekadar UI prototype: ada Supabase migrations, RLS, Storage bucket privat, query browser, serta server functions identitas. Namun, jalur-jalur tersebut belum konsisten memakai authorization tepercaya, browser client masih terikat ke host Supabase tetap, dan ada file environment/cache yang tracked. Status deployment migration, RLS, grants, Storage, Auth, dan secrets pada project hosted tidak diverifikasi.

Yang sudah baik: auth middleware memverifikasi claims, server functions mendapatkan CSRF middleware, bucket dokumen didefinisikan private, test aplikasi cukup luas, dan beberapa helper RLS dibuat `SECURITY INVOKER` dengan satu helper `SECURITY DEFINER` di schema private. Hal ini belum menggantikan perbaikan prioritas di bawah.

## Temuan Prioritas

### P0 - Tutup sebelum repo/deployment dipakai dengan kredensial nyata

1. **File `.env` tercatat sebagai tracked Git.** `git ls-files -- .env` mengembalikan `.env`; aturan ignore pada [`.gitignore`](.gitignore#L33) tidak membatalkan tracking file yang sudah masuk index. Nilai file tidak dibaca dan audit ini tidak memastikan apakah berisi secret atau sudah terpublikasi. Keluarkan file dari tracking dengan prosedur aman, periksa riwayat/remote tanpa mencetak nilai, dan rotasi credential bila ada secret yang pernah tersimpan.

2. **Migration lolos apply dan lint lokal; status hosted tetap belum diketahui.** Akar kegagalan `supabase start` adalah pin cache lokal `supabase/.temp/rest-version` bernilai `v17.1`, yang bukan tag PostgREST image valid. Setelah pin lokal dikosongkan, seluruh migration berhasil diterapkan pada stack fresh; `supabase db lint --schema public --fail-on error` dan `supabase db advisors --type all --level warn` tidak menemukan issue. Ini memverifikasi eksekusi lokal, bukan bahwa migration/policy yang sama sudah diterapkan atau benar di hosted project. Hosted tidak disentuh karena target/lingkungannya belum diverifikasi.

**Temuan P0 tambahan pasca-start lokal:**

- **Cache dan file environment Supabase lokal tercatat di Git.** `git ls-files` mengembalikan `.env`, `supabase/.temp/rest-version`, serta `supabase/.temp/start-secrets/.../docker.env`; `.gitignore` hanya mengabaikan `.env` dan tidak memiliki aturan untuk `supabase/.temp`. Isi file tidak dibaca, jadi apakah ada secret production tidak diketahui. Untrack file generated/cache dan ignore folder `.temp`; audit riwayat/remote tanpa mencetak values dan rotasi credential bila ada secret nyata yang pernah tersimpan.
- **Browser client hardcoded ke host Supabase hosted, bukan environment lokal.** [Supabase browser client](src/integrations/supabase/client.ts#L6) menginisialisasi URL/key literal dan tidak memakai `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, atau URL lokal `127.0.0.1:54321`. Karena itu `supabase start` tidak otomatis membuat aplikasi browser menggunakan DB lokal; aktivitas melalui UI lokal berpotensi menuju host yang tertanam. Pastikan konfigurasi generated/Lovable menginjeksikan target environment yang eksplisit dan fail-closed sebelum memakai UI dengan data/credential nyata.

### P1 - Keamanan data dan batas tenant

3. **Consent dapat dibuat untuk pemain yang tidak terkait dengan wali.** Policy `consent_grants` hanya memastikan `guardian_id` milik user, bukan bahwa pasangan `(guardian_id, player_id)` ada di `guardian_players`; tak ada composite FK/constraint yang mengikat keduanya. Wali dapat menulis grant untuk `player_id` lain. Helper `is_guardian_of_player` juga tidak mensyaratkan `guardians.verified`, `guardian_players.access_status`, atau grant aktif/berkategori. Lihat [migration consent](supabase/migrations/004_consent_and_timeline.sql#L18) dan [helper/relationship](supabase/migrations/003_players_and_guardians.sql#L55).

4. **Guardian dapat mengubah field pemain yang semestinya dikelola pejabat.** Policy update pemain mengecek hubungan guardian saja; grant tabel memberi `UPDATE` pada seluruh kolom. Ini memungkinkan guardian mengubah nilai seperti `verification_status`, `scout_discoverable`, `football_id`, dan field profil lain, selama ia memiliki link guardian. Policy guardian juga mengizinkan `INSERT/UPDATE` pada row profil guardian miliknya, termasuk kolom `verified`. Lihat [policy pemain](supabase/migrations/003_players_and_guardians.sql#L121) dan [policy guardian](supabase/migrations/20261215030000_security_and_linter_hardening.sql#L75).

5. **Penulisan metadata dokumen dapat memalsukan status verifikasi.** Role `authenticated` mendapat `INSERT` tabel dokumen tanpa pembatasan kolom, sedangkan `WITH CHECK` hanya memeriksa relasi guardian. Payload insert dapat menyertakan `status='verified'`, `verified_by`, dan catatan verifikasi. Selain itu, `storage_path` tidak diwajibkan menunjuk object yang diunggah atau berhubungan dengan `player_id`. Lihat [grants dan policy dokumen](supabase/migrations/20261215020000_identity_documents.sql#L26).

6. **Consent tidak menjadi syarat akses baca data sensitif.** RLS `players` mengizinkan guardian, anggota organisasi pemain, scout untuk pemain discoverable, dan association membaca row pemain; policy tidak mengevaluasi kategori consent, expiry, revocation, atau tujuan. Query aplikasi meminta `select("*")`, sehingga field seperti `date_of_birth` ikut tersedia bagi setiap row yang lolos RLS. RLS membatasi row, bukan field. Lihat [policy pemain](supabase/migrations/003_players_and_guardians.sql#L112) dan [query repository](src/data/repository.ts#L326).

7. **Storage dokumen punya akses lebih luas dan berbeda dari server guard.** Policy `storage.objects` mengizinkan owner dan admin organisasi membaca object. Owner tetap dapat membaca dokumen setelah relasi guardian dicabut; admin organisasi dapat mengakses isi dokumen langsung melalui Storage walau server function signed-URL hanya menerima role `association`. Sebaliknya, association/official yang boleh membaca metadata tidak otomatis memenuhi policy Storage untuk menandatangani URL. Hasilnya adalah potensi akses berlebih sekaligus kegagalan workflow reviewer. Lihat [policy Storage](supabase/migrations/20261215030000_security_and_linter_hardening.sql#L219) dan [signed URL handler](src/features/identity/identity.server.ts#L112).

8. **Role-based document access bersifat global dan tidak purpose-scoped.** Policy metadata final memberi `association`, `competition_organizer`, dan `referee` akses baca ke seluruh identity documents, bukan berdasarkan mandate, kompetisi, region, atau kebutuhan tugas. Ini termasuk metadata PII dan berisiko menjadi content access melalui kombinasi policy Storage lain. Lihat [policy final dokumen](supabase/migrations/20261215031000_linter_and_index_cleanup.sql#L210).

9. **Authorization service belum operasional; sebagian besar aplikasi tetap memakai mock.** `authorizationService` default selalu memakai source yang melempar error; tidak ada callsite domain yang memakai `requirePermission` atau `authorizeServerContext`. Repository menjalankan query Supabase untuk data referensi tetapi pada error maupun hasil kosong kembali ke fixture tanpa membedakan mode/lingkungan. Mutasi domain lain memakai mock/local state. Lihat [authorization source](src/lib/authorization.server.ts#L418), [fallback repository](src/data/repository.ts#L201), dan [domain services](src/data/domain-services.ts#L1).

10. **Upload dokumen tanpa login diarahkan ke mock pada endpoint status.** Auth middleware sengaja mengecualikan `getPlayerIdentityStatusServerFn` bila tidak ada Authorization header; handler mengembalikan fixture dalam kondisi itu. Fixture terbatas, tetapi kontrak endpoint ini membingungkan untuk jalur yang sama-sama melayani mode Supabase. Pisahkan API demo dari API data nyata dan pastikan tidak ada fallback diam-diam di production. Lihat [handler status](src/features/identity/identity.server.ts#L46) dan [auth boundary](src/integrations/supabase/auth-boundary.ts#L122).

11. **Tipe database tidak mengikuti migration operasional terbaru.** `types.ts` memuat tabel dasar dan dokumen, tetapi tidak memuat tabel yang ditambah migration Wave 1, termasuk `team_coach_assignments`, `fee_plans`, `invoices`, `drills`, `training_sessions`, `training_session_staff_notes`, dan `player_evaluations`. Ini menghilangkan perlindungan type-check saat tabel tersebut mulai dipakai. Regenerate hanya setelah schema lokal/development berhasil diverifikasi. Lihat [Database types](src/integrations/supabase/types.ts#L16) dan [migration Wave 1](supabase/migrations/20261215033000_wave1_operational_modules.sql#L21).

12. **Ada dua advisory High pada dependency yang terpasang.** `npm audit --omit=dev` menemukan Vite `8.1.5` dan Zod v3 pada rentang advisory. Perbaikan yang ditawarkan npm memerlukan perubahan major/rentang di luar constraint saat ini; jangan jalankan `npm audit fix --force` tanpa uji kompatibilitas. Lihat [package manifest](package.json#L72).

## P2 - Kesiapan Engineering dan Produk

13. **Lint gate saat ini gagal di banyak file.** `npm run lint` menghasilkan error Prettier `Delete CR` pada line ending CRLF di banyak file dan beberapa perbedaan format. Build tetap berhasil. Tetapkan line-ending/Prettier policy, rapikan terkontrol, lalu jadikan lint required check.

14. **Typecheck terpisah belum tersedia sebagai verifikasi yang dapat dijalankan.** `package.json` tidak memiliki script `typecheck`; `npx tsc --noEmit` menawarkan instalasi paket bernama `tsc` (bukan package `typescript`) karena binary tidak tersedia di environment. Instalasi dibatalkan. Tambahkan script resmi dan pastikan install dari lockfile menyediakan compiler yang benar.

15. **Tidak ditemukan workflow CI dalam checkout.** Root tidak memiliki `.github/`; tidak ada bukti workflow PR yang menjalankan lint, test, build, typecheck, dependency audit, atau migration checks. Ini bukan bukti bahwa tidak ada pipeline eksternal, tetapi quality gate yang ada di repo tidak dapat diverifikasi.

16. **Audit readiness terdahulu sudah tidak sinkron.** [Phase 4.3](phase-4.3-supabase-backend-integration-readiness.md#L8) menyatakan tidak ada migration/schema/RLS, padahal checkout ini memiliki migration dan tabel operasional. [Authorization audit](AUTHORIZATION_ENFORCEMENT_AUDIT.md#L157) juga menyebut tidak ada model DB/RLS. Pertahankan dokumen tersebut sebagai snapshot historis atau tandai statusnya dengan jelas agar tidak dipakai sebagai gambaran keadaan sekarang.

17. **Aplikasi belum memiliki integration test untuk RLS/migration.** 68 file test dengan 287 tes lulus, tetapi pencarian repo tidak menemukan pgTAP atau test database untuk cross-tenant access, consent revocation, guardian verification, kolom yang boleh diubah, Storage access, maupun migrasi fresh install.

18. **Lingkup produk yang tampak operasional masih belum persistens.** Beberapa modul seperti finance, training, attendance, association, scouting, analytics, referee, federation, dan development memiliki UI/data repository fixture; migration Wave 1 baru menambah bagian schema, bukan keseluruhan workflow dan authorization server-side. Modul harus tetap diberi label preview/mock sampai penerimaan persistence dan security selesai.

19. **Ketahanan data dan operasi belum dapat dibuktikan.** Tidak ditemukan bukti repo untuk backup/restore drill, retention/deletion policy dokumen dan data anak, antivirus/content scanning, audit trail immutable untuk perubahan sensitif, monitoring/incident process, atau lingkungan staging terpisah. Hosted configuration tidak diperiksa.

## Ringkasan Verifikasi

| Pemeriksaan | Hasil |
|---|---|
| `npm test` | Lulus: 68 test files, 287 tests |
| `npm run build` | Lulus; memperingatkan file test di folder routes dan konfigurasi/plugin Vite |
| `npm run lint` | Gagal: banyak error line ending CRLF/Prettier |
| `npm audit --omit=dev` | Gagal: 2 advisory High (Vite, Zod) |
| Typecheck eksplisit | Belum terverifikasi; binary TypeScript lokal tidak tersedia melalui `npx tsc` |
| Supabase local migrations | Seluruh migration berhasil diterapkan pada database lokal fresh |
| Supabase DB lint lokal | Lulus: tidak ada schema errors |
| Supabase DB advisors lokal | Lulus: tidak ada security/performance issues pada level warning ke atas |
| Hosted Supabase | Tidak diakses; project/schema/RLS/grants/bucket/Auth/deployment tetap UNVERIFIED |
| Working tree | Laporan audit diperbarui dan pin cache lokal dikosongkan; source/migration tidak diubah |

## Rencana Penutupan Gap

1. **Secret hygiene:** verifikasi `.env` tracked dan riwayatnya tanpa memunculkan nilai; untrack dengan prosedur repo; rotasi hanya credential yang teridentifikasi sebagai secret.
2. **Database validation:** pulihkan versi/image Supabase CLI lokal yang kompatibel; apply semua migration pada database disposable; jalankan advisors/lint; regen `types.ts` dari schema terverifikasi.
3. **Child-data security:** betulkan pasangan guardian-player/consent dengan constraint dan RLS, proses verifikasi guardian hanya oleh trusted workflow, batasi kolom update/insert, dan uji expiry/revocation.
4. **Document access:** satu kebijakan akses metadata/object yang konsisten, purpose/tenant-scoped, tidak mengandalkan `owner_id` setelah hubungan berakhir; tambahkan signed-URL dan negative tests serta retention/scanning.
5. **Application boundary:** hentikan fallback mock di production; pindahkan semua read/write privat ke server functions dengan actor dari verified claims dan assignment dari DB; RLS tetap defense in depth.
6. **Release gates:** tambah typecheck script dan CI checks; bereskan lint/line endings; evaluasi upgrade Vite/Zod terpisah karena potensi breaking change.
7. **Hosted verification:** setelah pemilik memastikan target environment, lakukan audit remote read-only atas migration history, schema, RLS/grants, Storage policies, Auth settings, secrets, backup, dan deployment. Jangan melakukan production migration tanpa approval eksplisit.

## Batas Audit

Temuan migration menggambarkan perilaku SQL yang ada di repo **jika diterapkan**, bukan bukti bahwa migration sudah terpasang di hosted database. File `.env` ditemukan tracked tetapi tidak dibuka; keberadaan secret di dalamnya maupun exposure ke remote tidak dipastikan. Tidak ada data real, dashboard, API hosted, credential, atau project database yang diakses. Audit ini bukan persetujuan untuk meluncurkan fitur anak atau menjalankan migration production.
*** End Patch