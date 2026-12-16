# KYB Payment Onboarding — Design Pattern & Implementation Instruction

> Panduan desain, alur interaksi, dan arsitektur komponen untuk mengimplementasikan pola onboarding **Parallel DJP + Document/KYB Flow** (seperti yang disempurnakan di Credor Financing) ke **KYB Payment** pada repositori `achilles-homepage`.

---

## 1. Tujuan & Prinsip Utama

1. **Non-Blocking & Paralel**: Pengguna tidak dipaksa menghubungkan DJP Online / memasukkan NPWP terlebih dahulu. Pengguna dapat memilih mengerjakan **Connect DJP Online** atau **KYB & Dokumen** dalam urutan bebas.
2. **Fokus Penuh Tanpa Nested Modal**: Gunakan **Full-Page Focus Shell (100% viewport)** yang menyembunyikan sidebar dan topbar workspace. Hindari membungkus seluruh flow dalam modal luar agar dialog di dalamnya (seperti `ConnectDjpDialog` dan `DocGroupSheet`) tidak menjadi *modal di dalam modal*.
3. **Any-Order & Reviewable**: Pengguna bisa melewati step yang belum siap (`Skip for now`), melompat ke step mana saja lewat dropdown/dialog pemilih step, dan selalu bisa meninjau ulang semua dokumen sebelum submit melalui step terakhir **Review documents (Accordion)**.
4. **Reuse Komponen Asli `achilles-homepage`**: Gunakan langsung `ConnectDjpStep`, `ConnectDjpDialog` (dengan 5-digit `PinInput` & `SecretInput` tanpa pre-fill), `UploadRow`, `DocGroupSheet`, `CircularProgress`, dan `Accordion` yang sudah ada.

---

## 2. Arsitektur Alur (Flowchart)

```mermaid
flowchart TD
    Entry[User klik Activate Payment / KYB Payment] --> Check{DJP Online sudah connected?}

    Check -- Belum --> Hub[Full-Page Task Hub: 0 of 2 ready]
    Hub -->|Task 1 - Paralel| DJP[Step Connect DJP Online]
    DJP -->|Connect DJP Online| DJPDialog[Modal: Sign In -> 5-digit OTP -> Sync Progress]
    DJP -->|Enter manually| Manual[Manual NPWP & Key Form]
    DJPDialog --> Hub
    Manual --> Hub

    Hub -->|Task 2 - Paralel| Docs[KYB & Document Steps]
    Docs --> S1[Step 1..N: KYB Form & Document Groups]
    S1 --> Settlement[Step N+1: Settlement / Bank Account & Consents]
    Settlement --> Review[Step N+2: Review Documents - Accordion]
    Review -->|Done / Back to Hub| Hub

    Hub -->|2 of 2 ready: Submit documents| Submit[Proses Submit -> In Review]

    Check -- Sudah --> DocsDirect[Direct Mode: Langsung ke Step 1 KYB & Dokumen]
    DocsDirect --> SettlementDirect[Settlement / Bank Account & Consents]
    SettlementDirect --> ReviewDirect[Review Documents - Accordion]
    ReviewDirect -->|All ready: Submit documents| Submit
```

---

## 3. Spesifikasi Layout & Chrome

### A. Full-Page Focus Shell
- Tampil penuh `100vw × 100dvh` menutupi workspace (tanpa sidebar & topbar utama).
- Animasi buka/tutup: subtle fade + `translateY(10px)` (`200ms–240ms`), wajib menghormati `@media (prefers-reduced-motion: reduce)`.
- **Minimal Top Header (`height: 56px`)**:
  - **Kiri**: Tombol Close (`×`) + divider vertikal tipis (`1px × 18px`) + judul proses (contoh: `Payment Activation`).
  - **Tanpa logo brand** di header dan **tanpa tombol Exit duplikat** di sisi kanan.
- **Content Stage**:
  - Single-column centered (`max-width: 620px`), scrollable di dalam stage (`overflow-y: auto`), padding atas/bawah lega.
- **Konteks Strip (Opsional)**:
  - Jika user masuk dari konteks spesifik (misal fitur/metode pembayaran atau transaksi tertentu), tampilkan satu kartu konteks ringkas di atas step agar konteks tujuan tidak hilang.

### B. Navigasi & Transisi Antar Layar (Mobile-Style Slide)
- Terapkan `<Transition mode="out-in">` dengan arah dinamis (`forward` vs `back`):
  - **Forward** (`Connect`, `Fill documents`, `Continue`, `Skip for now`, `Enter manually`): masuk dari `translateX(20–24px)` → `0`, keluar ke `translateX(-20–24px)`.
  - **Back** (`← Back to Hub`, `Back to Connect DJP`, atau lompat ke indeks step lebih kecil): masuk dari `translateX(-20–24px)` → `0`, keluar ke `translateX(20–24px)`.
- **Jangan duplikasi tombol Back**: Letakkan satu tombol `← Back to Hub` di atas konten (ketika berada di sub-step dari Hub). Jangan menambahkan tombol `Back to Hub` kedua di footer.

---

## 4. Spesifikasi Layar per Mode

### Mode 1: Task Hub (Paralel — Saat DJP Belum Connected)
- **Header**: Judul jelas (contoh: `Activate Payment` atau `Apply for Payment`) + 1 kalimat pengantar bahwa kedua task dapat dikerjakan dalam urutan bebas.
- **Readiness Counter**: `X of 2 ready` (`tabular-nums`, `aria-live="polite"`).
- **2 Task Cards**:
  1. **Connect DJP Online**:
     - Status badge: `To do` / `Syncing` / `Done`.
     - Deskripsi: manfaat singkat saat belum connect, atau `Nama Perusahaan · NPWP` saat `Done`.
     - CTA kanan: `Connect` / `View progress` / `View details` (`variant="outline" color="neutral" size="small"`).
  2. **Complete KYB & documents**:
     - Status badge: `To do` / `In progress` / `Done`.
     - Sub-info: `X of Y steps done` (menghitung seluruh grup KYB/dokumen + step Settlement Account).
     - CTA kanan: `Fill documents` / `Continue` / `Review`.
- **Footer Hub**:
  - Tombol `Cancel` (`variant="outline" color="neutral"`) + tombol utama **`Submit documents`** (`color="primary"`, disabled hingga `readyCount === 2`).
  - Saat **`Submit documents`** diklik, langsung masuk ke proses submit / halaman status *In Review*.

### Mode 2: Connect DJP Online
- Render `ConnectDjpStep` di dalam full-page stage (bukan drawer/modal tambahan).
- Klik **`Connect DJP Online`** membuka modal **`ConnectDjpDialog`** (`p-0 gap-0 overflow-hidden`, seluruh padding di dalam inner wrapper div agar tidak hilang oleh `DialogPortal`):
  - **Phase 1 (`signin`)**: Field `NIK/NPWP` dan `DJP Online password` (`SecretInput`) **harus kosong secara default** (tidak boleh pre-filled).
  - **Phase 2 (`code`)**: **5 kotak `PinInputSlot`** kosong default + timer `Resend code` + `Alert` netral `This code is from djponline.pajak.go.id, not Achilles.`.
  - **Phase 3 (`progress`)**: `Finishing your connection` dengan daftar langkah di dalam box `bg-canvas` (baris selesai: check hijau; baris aktif: card `bg-surface shadow-xs` + spinner brand; baris pending: lingkaran putus-putus).
- Link **`Enter manually`** membuka form manual di dalam full-page stage.

### Mode 3: KYB & Document Steps (Termasuk Settlement Account)
Urutan step untuk **KYB Payment** di `achilles-homepage` (memetakan grup existing dari `PaymentSetupDocuments.vue`):
1. `About your business` (pertanyaan transaksi & penggunaan)
2. `Contact person` (nama, telepon, email PIC)
3. `Company NPWP` (upload foto NPWP perusahaan & direktur — **jangan pre-fill otomatis sebelum DJP connected**)
4. `Business details` (produk, region, industri, omzet, dll.)
5. `Business documents` (Company profile, KTP direktur, NIB, Akta, SK, foto lokasi, toggle Akta Perubahan)
6. `Settlement / Bank account & consents` (jika berlaku di KYB Payment)
7. **`Review documents`** (step terakhir — lihat Mode 4)

Aturan interaksi di setiap step:
- **Header Step**:
  - Label kecil netral di atas: `Payment KYB documents` (jangan sebut nama produk/slide yang tidak relevan).
  - Judul grup aktif berupa tombol dengan ikon chevron yang membuka **`DocGroupSheet`** (dialog pemilih step *any-order*, dengan inner wrapper padding).
  - **`CircularProgress`** di kanan menampilkan persentase kelengkapan seluruh item wajib lintas semua step.
- **Daftar Dokumen**:
  - Gunakan list flat `divide-y` dengan `UploadRow` (4 state: empty, uploading progress bar, ready dengan preview + view/edit icon, replacing).
  - **Jangan tampilkan box alert abu-abu** tentang "connect DJP nanti" di dalam step dokumen (cukup tampilkan info perusahaan hanya bila DJP sudah connected).
- **Sticky Footer Step**:
  - Menempel di bawah viewport (`position: sticky; bottom: 0; background: surface`) dengan garis pemisah atas.
  - **Sisi kiri**: 3 icon button dengan `Tooltip` saat hover: **Invite colleague** (`social/group-add`), **Chat with Credor** (`communications/chat`), dan **Setup meeting** (`common-actions/event`).
  - **Sisi kanan**: `Skip for now` (`variant="outline" color="neutral"`, tampil bila step belum lengkap) + `Continue` (`color="primary"`, selalu maju ke step berikutnya hingga mencapai `Review documents`).

### Mode 4: `Review documents` (Step Terakhir — Accordion)
- **Status Banner**:
  - Jika masih ada item wajib kosong: banner warning (`X required items need attention. You can upload or edit documents directly below.`).
  - Jika semua lengkap: banner success (`All required documents and details are ready.`).
- **`Accordion` (`type="multiple"`) per Grup Dokumen**:
  - Saat masuk ke step `Review documents`, **otomatis expand** semua grup yang masih punya item wajib kosong (jika semua lengkap, expand grup pertama).
  - Header accordion menampilkan: nama grup, status ringkas (`X required documents missing` atau `X/Y documents ready`), dan indikator kanan (checkmark hijau jika lengkap, titik merah jika ada yang kurang).
  - Isi accordion langsung merender `UploadRow` untuk setiap dokumen di grup tersebut sehingga user bisa **langsung Upload, View, atau Edit (Replace)** di tempat.
- **Ringkasan Grup Form / Non-Dokumen** (`About your business`, `Contact person`, `Business details`, `Settlement account`):
  - Tampilkan ringkasan status per grup dengan tombol shortcut **`Edit`** / **`Complete`** (`variant="outline" color="neutral" size="small"`) yang langsung melompat ke step terkait.
- **Footer Review**:
  - Jika masuk dari **Task Hub** (`!directMode`): tombol utama **`Back to Hub`** (kembali ke Hub untuk klik `Submit documents`).
  - Jika masuk dalam **Direct Mode** (DJP sudah connected): tombol utama **`Submit documents`** (disabled hingga semua item wajib lengkap, lalu langsung submit ke status *In Review*).

---

## 5. Aturan Visual & Prototype Controls

1. **Konsistensi Tombol Outlined**:
   - Semua tombol sekunder (`Skip for now`, `Cancel`, `Connect`, `Fill documents`, `Upload`, `Edit`) wajib menggunakan `variant="outline" color="neutral"` dengan warna border halus yang seragam (`--component-card-border`).
2. **Dialog Padding (`DialogPortal` Safe)**:
   - Jangan menaruh `padding` atau `width` hanya di `<style scoped>` pada class root `<DialogContent>`. Selalu gunakan `class="gap-0 overflow-hidden p-0"` + inline `style="--ach-dialog-width: ..."` pada `<DialogContent>` dan letakkan `padding` pada inner wrapper `<div>` di dalam slot.
3. **Prototype Control `Fill document` (`useDemoFill`)**:
   - Aksi `Fill document` di panel Prototype **hanya mengisi halaman/step yang sedang aktif** (bukan langsung mengisi semua grup sekaligus):
     - Di step dokumen/form aktif → isi hanya field/dokumen pada grup aktif.
     - Di `ConnectDjpDialog` → isi hanya phase yang sedang terbuka (`signin` atau 5-digit `code`).

---

## 6. Checklist Implementasi di `achilles-homepage` (KYB Payment)

- [ ] Bungkus flow KYB Payment dalam **Full-Page Focus Shell** (`× | Payment Activation` di header kiri, tanpa sidebar/topbar workspace, tanpa modal luar).
- [ ] Tambahkan routing awal berdasarkan `connected` (`useDjpConnection`): belum connected → `TaskHub`, sudah connected → langsung `directMode` ke step pertama KYB Payment.
- [ ] Pastikan `Company NPWP` tidak auto-filled saat `stage === 'default'` / sebelum DJP connected.
- [ ] Tambahkan transisi slide horizontal `forward` / `back` antar layar dan antar step KYB.
- [ ] Pastikan `Continue` selalu melangkah maju melalui semua step hingga berakhir di **`Review documents` (Accordion)**.
- [ ] Di step **`Review documents`**, auto-expand grup yang belum lengkap, sediakan inline `Upload`/`View`/`Edit` untuk dokumen, serta tombol shortcut `Complete`/`Edit` untuk grup form.
- [ ] Pastikan tombol `Fill document` pada prototype controls hanya mengisi step/phase yang sedang aktif.
- [ ] Verifikasi dengan `pnpm lint`, `pnpm lint:tokens`, `pnpm typecheck`, dan `pnpm build`.
