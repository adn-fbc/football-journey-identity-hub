# Phase 2.1 — Supabase Authentication Architecture Audit

**Tanggal:** 2026-11-14  
**Mode:** Read-only, repository source audit. Tidak ada login, perubahan Supabase hosted settings, koneksi ke project remote, atau penggunaan kredensial yang dilakukan.

## Ringkasan

Supabase Auth belum menjadi bagian aktif dari alur aplikasi. SDK browser dan helper middleware tersedia sebagai scaffold, tetapi browser client dan middleware tidak dipanggil oleh aplikasi. `src/start.ts` hanya memasang error dan CSRF request middleware; tidak ada `functionMiddleware` untuk meneruskan bearer token dan tidak ada route `beforeLoad` auth guard. Form identity adalah preview lokal yang tidak mengirim kredensial.

Route-level role/access checks membaca `RoleProvider`, dengan role dipulihkan dari `localStorage`. Itu adalah pembatasan tampilan prototipe, bukan identitas yang diverifikasi server. Belum ditemukan domain server function/handler yang memakai Supabase. Data dan mutasi domain masih berbasis fixture serta `Map` di repository.

## Diagram Alur

```mermaid
flowchart LR
    B[Browser / UI<br/>Role state dari localStorage<br/>PARTIAL] -->|UI-only role checks| R[Route presentation guards<br/>PARTIAL]
    B -.->|Browser client ada, tidak dipakai| C[Supabase browser client<br/>session persistence + auto refresh<br/>PARTIAL]
    C -.->|Jika dipanggil| S[Supabase Auth session storage<br/>localStorage / preview broker<br/>PARTIAL]
    S -.->|Bearer forwarding tidak dikonfigurasi| M[requireSupabaseAuth<br/>getClaims + sub<br/>PARTIAL]
    M -.->|Tidak terdaftar di start.ts| A[Server authorization<br/>NOT IMPLEMENTED]
    A -.->|Domain handler tidak ditemukan| D[Domain handlers / DB operations<br/>NOT IMPLEMENTED]
    R -->|Data saat ini| MOCK[Mock repository + in-memory Maps<br/>MOCK ONLY]
```

Garis putus-putus menunjukkan komponen yang ada sebagai scaffold, tetapi tidak membentuk alur aktif. Jalur yang digunakan aplikasi saat ini berakhir pada pemeriksaan tampilan dan data mock.

## Status Per Komponen

| Komponen | Status | Bukti dan batasan |
|---|---|---|
| Supabase browser client | `PARTIAL` | [client.ts](src/integrations/supabase/client.ts) membuat client dengan publishable key, brokered storage, `persistSession: true`, dan `autoRefreshToken: true`. Proxy client dibuat lazily. Tidak ada import atau pemanggilan client dari application routes/features. |
| Supabase server client untuk user-authenticated request | `PARTIAL` | [auth-middleware.ts](src/integrations/supabase/auth-middleware.ts) membuat client per request dengan publishable key dan bearer token, bila middleware dijalankan. Tidak ada client server-side yang aktif di domain repository. |
| Supabase admin/service-role client | `PARTIAL` | [client.server.ts](src/integrations/supabase/client.server.ts) membangun client memakai `SUPABASE_SERVICE_ROLE_KEY`, dengan komentar bahwa ia bypasses RLS. Tidak ada callsite aplikasi ditemukan. File berada di modul `.server.ts`; tidak ditemukan import dari kode aplikasi/browser. Bundle produksi tidak dibangun untuk audit ini, jadi pemeriksaan exposure terbatas pada source/import graph. |
| Middleware authentication terpasang | `NOT IMPLEMENTED` | [start.ts](src/start.ts) memasang `requestMiddleware: [errorMiddleware, csrfMiddleware]`; tidak mengatur `functionMiddleware`. Komentar di file menyebut `attachSupabaseAuth` sebagai integrasi kondisional, bukan middleware yang sedang dipasang. |
| Token validation helper | `PARTIAL` | Middleware mensyaratkan `Authorization: Bearer`, lalu memanggil `supabase.auth.getClaims(token)` dan menolak token tanpa claims/sub. Validasi ini hanya berlaku jika helper dipasang dan dipanggil; saat ini tidak terjadi. |
| Route guards berbasis Auth | `NOT IMPLEMENTED` | Tidak ditemukan route `beforeLoad`/auth guard atau validasi session pada route. Beberapa komponen menampilkan `PermissionState` berdasarkan `useRole()` dan selector lokal. Ini bukan server enforcement. |
| Login / signup | `NOT IMPLEMENTED` | [identity-onboarding.tsx](src/features/identity/identity-onboarding.tsx) memiliki kontrol Sign up/Sign in demo, validasi input lokal, menghapus password dari state pada langkah berikutnya, dan menyatakan kredensial tidak dikirim/disimpan. Hasilnya hanya preview Football ID. |
| Logout | `NOT IMPLEMENTED` | Tidak ditemukan pemanggilan `supabase.auth.signOut()` atau alur logout aplikasi. |
| Session refresh | `PARTIAL` | Browser client mengaktifkan auto-refresh pada Supabase SDK, tetapi tidak ada alur sign-in/client use atau listener `onAuthStateChange`. Server-side request token forwarding/session refresh tidak dikonfigurasi. |
| Password reset | `NOT IMPLEMENTED` | Tidak ditemukan `resetPasswordForEmail`, `updateUser`, atau UI/workflow reset. |
| OAuth | `NOT IMPLEMENTED` | Tidak ditemukan `signInWithOAuth` atau OAuth callback/exchange route. |
| Protected routes | `PARTIAL` | Ada pembatasan UX, misalnya [children.index.tsx](src/routes/children.index.tsx) dan [players.$playerId.tsx](src/routes/players.$playerId.tsx), berdasarkan role/scope client-side. Tidak ada rute yang dilindungi oleh session Supabase di server. |
| Server handlers / server functions | `NOT IMPLEMENTED` | Pencarian `createServerFn` dan integrasi client tidak menemukan domain server function/handler yang memanggil Supabase. `src/start.ts` juga tidak mendaftarkan auth middleware. |
| Trusted claims subject context | `PARTIAL` | Jika middleware diaktifkan, ia mengisi `userId` dari `claims.sub` sesudah `getClaims`. Middleware dan context tersebut saat ini tidak dipakai oleh aplikasi. |
| Trusted user identity in active app | `NOT IMPLEMENTED` | Aplikasi aktif menggunakan `CURRENT_USER` fixture dan role pilihan di localStorage, bukan Supabase user identity. |
| Authorization role/scope di server | `NOT IMPLEMENTED` | Middleware hanya memvalidasi token dan meneruskan claims/sub. Tidak ditemukan policy server-side untuk memetakan user ke role, tenant, team, consent, atau action. Client-side checks tidak membentuk trusted authorization. |
| Session expiry / unauthorized response | `PARTIAL` | SDK client dikonfigurasi auto-refresh jika session digunakan; `getClaims` akan menolak token invalid/expired bila helper dipanggil. Belum ada handler aktif yang mengarahkan ke login atau mengembalikan kontrak 401. Helper melempar `Error` biasa, bukan `Response`/error dengan status 401; error middleware global mengubah error generik menjadi halaman 500 pada jalur yang dibungkusnya. Perilaku server-function spesifik belum diuji karena helper tidak terpasang. |
| Operasi sensitif dari browser | `PARTIAL` | Tidak ditemukan operasi Supabase/database yang dijalankan dari browser. Namun interaksi prototipe seperti assign/remove roster memanggil repository langsung dari event UI dan mengubah `Map` lokal; role/scope yang diberikan dari client bukan kontrol akses server. Saat ini objeknya fixture, bukan data persisten pengguna. |
| Service-role client dipakai aplikasi | `NOT IMPLEMENTED` | Admin client dan nama env key ada dalam `client.server.ts`, tetapi tidak ada pemanggilannya dari source aplikasi. |
| Service-role exposure ke client bundle | `PARTIAL` | Tidak ditemukan import dari kode aplikasi/browser dan modul berakhiran `.server.ts`. Tidak ada exposure pada source/import graph yang diperiksa, tetapi build artifact tidak diperiksa sehingga bundle akhir belum diverifikasi. |

## Penilaian Temuan

1. **Authentication middleware benar-benar terpasang?** Tidak. `requireSupabaseAuth` diekspor, tetapi tidak diregistrasikan di `src/start.ts` atau middleware function lain.
2. **Apakah proteksi route hanya berdasarkan client state?** Ya untuk pembatasan role/scope yang ada. Route UI menggunakan context role dan selector fixture; tidak ditemukan guard berbasis session di server.
3. **Apakah server memvalidasi token/session?** Ada helper yang memvalidasi claims secara server-side jika dipakai, tetapi tidak ada alur aplikasi yang memakainya. Jadi tidak ada validasi aktif pada domain requests.
4. **Apakah user identity berasal dari sumber terpercaya?** Belum. `claims.sub` akan menjadi sumber terverifikasi di helper, tetapi konteks aplikasi sekarang memakai identity fixture dan `localStorage` role.
5. **Adakah operasi sensitif yang hanya berjalan dari browser?** Tidak ada operasi Supabase nyata yang ditemukan. Aksi prototipe seperti perubahan roster berjalan langsung dari UI ke repository in-memory, sehingga tidak boleh dipakai untuk melindungi data nyata.
6. **Apakah service-role client dipakai atau terekspos ke client bundle?** Tidak ada pemakaian atau source-level import dari aplikasi. Modulnya bernama `.server.ts`; tidak ada bukti source-level terekspos ke browser, tetapi bundle produksi tidak diverifikasi.

## Batas Audit

Audit hanya membaca source/config lokal. Tidak membaca nilai `.env`, tidak melakukan login dengan akun nyata maupun akun uji, tidak mengubah Supabase hosted settings, tidak membuat request ke Supabase, dan tidak membangun bundle untuk memeriksa hasil akhir client chunks. Konfigurasi remote, callback URL, provider OAuth, expiry settings, session revocation, serta RLS tidak dapat dipastikan dari checkout ini.

## NEXT TASK RECOMMENDATION

Sebelum mengaktifkan persistence, buat slice Auth terpisah yang disetujui pemilik: pilih model session/cookie yang cocok dengan TanStack Start runtime, daftarkan middleware dengan bearer/session forwarding, terapkan authorization server-side untuk role dan scope, lalu standarkan unauthorized/expiry ke respons 401 dan alur re-auth. Jangan gunakan service-role untuk request pengguna biasa; jika operasi admin benar-benar diperlukan, batasi pada handler server-only dengan authorization eksplisit. Verifikasi dengan akun dewasa khusus uji dan data sintetis, termasuk direct server-function calls, expired/revoked session, logout, serta pemeriksaan bundle agar key privileged tidak masuk client output.
