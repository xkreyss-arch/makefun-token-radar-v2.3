# BUILD-v2.3 — Token Radar "T-Minus Value" (4 Des 2026)

Builder: Optimus (subagent sesi ini). Dokumen gebrakan: `BREAKTHROUGH-V2.3.md`
(Arah 3 Tiered tall canvas disetujui; urutan build sasis → farm rail → panel
bukti → radar-chart sebagai varian uji). Base: v2.2 fix-4, commit `098048b`,
dossier sha `b4991465175e8014120c1f4f028a5e250565083227e24c0f51788420706841f5`.
**MODEL TIDAK DIUBAH** — satu variabel bersih: board saja. Bounty token-radar-01
($1.325, 10 tempat bayar, tutup 14 Des 2026 17:00 WIB); garis bayar #10 =
96,3636% (brisk-kestrel-93); v1 berdiri 89,178% #8.353.

## 0. Repo baru (kit-init FRESH dari kit lokal — tidak unduh kit baru)

- Repo: `~/workspace/makefun-token-radar-v2.3/` — dibuat dari kit starter lokal
  `~/workspace/makefun-token-radar-v1/token-radar-01-kit/starter/` (LICENSE +
  struktur direktori), BUKAN salinan repo v2.2.
- `lib/model.ts`: dipakai APA ADANYA dari v2.2 — sha256 identik
  `4f651656372f057dc64a45598e87d9b75a4d50e4c6fc670d88702b30c3b76149`
  (1.755 baris). Satu-satunya file yang boleh identik.
- `vendor/makefun-board.ts`: dari kit starter — sha256
  `9ca51b6e5cd84fe46cb0efa61e2ea99365a1fb0e21f2b75e6007f977f0dc326e`,
  identik dengan yang dipakai v2.2.
  **KOREKSI TERHADAP BRIEF:** brief menyebut sha vendor
  `dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129` — sha itu
  TIDAK cocok dengan file vendor di kit starter maupun di repo v2.2 (keduanya
  `9ca51b6e…`). Yang dipakai adalah file kit starter apa adanya; sha brief
  dicatat sebagai tidak cocok, bukan diikuti.
- `main.ts`: ditulis FRESH di sesi ini (22.749 byte, 255 baris — struktur sama
  dengan v2.2: baca snapshot → buildRadar → boardIssue → board.json/data.js →
  salin dashboard+screenshots → method.html dari meta → buildDossier terakhir;
  kode + komentar ditulis baru, bukan salinan byte-identik). Stdlib-only,
  path dari `import.meta.url`, tidak ada rmSync/rmdir/chmod pada direktori
  output, import + memanggil `buildDossier` (dossier.json hasil buildDossier).
- `dashboard/` (index.html + app.css + app.js) ditulis fresh, tema terang,
  membaca SEMUA angka dari `data.js` (tidak ada angka diketik dua kali).
- `screenshots/` dirender deterministik dengan PIL dari data fix-4
  (`~/workspace/token-radar-work/render-v2.3.py`): metode didokumentasikan di
  header script. Bukan screenshot browser — render PIL dipilih karena
  deterministik byte-identik dan tidak butuh browser/CDP.

## 1. Temuan gate yang mengubah spesifikasi James (dicatat, bukan dilanggar diam-diam)

**Kanvas 1024×1536 yang diminta James §8.1 MELANGGAR gate scorer.**
RULES.txt (screenshot gate): tiap screenshot long side ≤ 1440 px, short side
≥ 800 px. 1536 > 1440 → entry INVALID. Maka kanvas v2.3 = **1024×1440**.
Anggaran piksel dihitung ulang dan dijumlahkan ke 1440 (GLM P0 memverifikasi
penjumlahannya): margin atas 20 + header 92 + gap 10 + chip filter 34 + gap 10
+ zona utama 684 + gap 12 + evidence band 250 + gap 12 + Tier C 270 + footer
26 + margin bawah 20 = **1440**. Konsekuensi yang didokumentasikan:
- Farm action 12px bold (bukan 13px): 13px tidak muat 9 langkah dalam 684px
  zona utama. 12px bold masih di atas floor keras 11px bold — GLM P1
  menyetujui eksplisit ("12px bold sits above it").
- Scatter hero TIDAK ada di cover: tidak ada slot 300×180 tanpa memotong
  P0–P3 dalam 1440px. Scatter (log-log implied-vs-TVL asli, Top 50, Katana
  merah) ada di 01-detail panel 304×330 + disebut di footer cover
  ("Scatter (implied vs TVL) → 01-detail"). GLM P4 menyetujui trade ini.
- Tier C tetap 5 kolom × 31 baris (bukan 3 kolom) agar pitch 8px muat 270px.

## 2. Apa yang dibangun (P0–P4, urutan gebrakan)

### P0 — Sasis + light re-skin
Kanvas 1024×1440; page `#F3F6FA`, kartu `#FFFFFF`, border `#DCE4EC`, tinta
`#0F172A`, sekunder `#64748B`, aksen tunggal `#2563EB` (skala sequential
`#DBEAFE → #1D4ED8`, tanpa rainbow); hijau `#18794E` / merah `#DC2626` /
amber `#B7791F` hanya untuk pill verdict; radius 8px; satu shadow halus
(blur 4px, hitam 8%). Floor type: tidak ada teks bermakna < 11px bold /
< 13px regular, kecuali Tier C 8px di panel ber-border sendiri. 5 ukuran
font: hero 40px, judul 28px, header seksi 18px, body 13px, label/chip 11px
bold. Whitespace via gap (tanpa garis grid di dalam tabel); tint zona:
evidence band `#EFF6FF`, zebra `#F5F8FB`. Header: judul + subtitle 2 baris
+ 3 KPI (198 ranked · $760.4M total implied · 35 FARM).

### P1 — Farm rail 304px (Katana DEX, proof case, ranked #45)
9 langkah dari `farm_steps` ASLI Katana (diparse programatik
`Day N: aksi — $X gas, N min, N tx`; assert tiap langkah terparse). Tiap
baris: header `STEP n · DAY d` 11px bold muted + `$cost · N min` 11px bold
navy kanan (`$0.00` dimuted atas saran GLM P1, agar 4 biaya gas yang
menonjol); aksi 12px bold wrap; footer `TOTAL $1.25 gas · 145 min (2.42 h)`
(dengan `$1.25` bold saja). Verifikasi: Σ biaya = $1.25 = `gas_total`,
Σ menit = 145 = 2.42 h, net/h $173.37. Header rail: `$1.25 gas total` 24px
+ `9 steps · 145 min (2.42 h) · net/h $173.37`.

### P2 — Panel bukti (evidence band 250px, 3 kartu)
1. **Term ledger** (6 baris `ledgerRows` asli): KEPT 2 (size curve base;
   category-rate shrinkage α 5→40 odds) ✓ hijau / NOT KEPT 4 (+growth ridge
   λ=32; +age shrunk λ=32; +chain count shrunk λ=32; placebo seed 7) ✕ merah,
   11px, fill selang-seling `#F8FAFC` (saran GLM P0#3). Subtitle: 19 terms
   tested · placebos 0/5 passed. **Bukan 19 baris** — "19" hanya hitungan
   di subtitle (koreksi atas misreading GLM P2 awal, dikonfirmasi GLM).
2. **Brier-ever**: `0.1930` 40px + `house seed, 5-fold · 4-seed mean 0.1965`
   + `lower is better · walk-forward tested` + bullet chart 0–0.40 dengan
   marker merah di baseline. **Perbaikan GLM P2 (CHANGES → diperbaiki):**
   baseline awal `0.3523` dibandingkan lintas-regime (5-fold vs WF) dan klaim
   "45%" dihapus total (board + dashboard). Sekarang: marker berlabel
   `WF base-rate 0.3523 (other split)` + caption `Marker is the walk-forward
   base rate — a different split, shown for scale only, not same-regime.`
3. **Walk-forward**: bar chart 6 angka ASLI (bukan seri fold — tidak ada
   seri per-fold di data, jadi TIDAK dibuat-buat): 5-fold 0.1930, 4-seed mean
   0.1965, WF 0.2138, WF base 0.3523 (abu-abu), WF2 0.4093, WF2 base 0.4420
   (abu-abu); label nilai 11px bold; label sumbu 10px
   (`5-fold, 4-seed, WF, WF base, WF2, WF2 base`); subtitle menyatakan
   `Groups are different splits (5-fold | WF | WF2), not like-for-like.`

### P3 — Radar tiered 10/36/152 (= 198)
- **Tier A rank 1–10** (10 baris × 30px): rank 36px + **nama lengkap**
  (bukan ticker — protokol pre-token TIDAK PUNYA ticker di data; membuat
  ticker = fabrikasi; GLM P3 menyetujui) + bar implied 180px + nilai kanan +
  pill verdict. Nama terpanjang 27 karakter (`Defi Saver Asset Management`,
  221px @13px bold) muat di kolom 250px.
- **Tier B rank 11–46** (2 kolom × 18 baris × 15px): nama 11px bold
  (terpanjang 22 karakter, muat 190px) + nilai kanan biru.
- **Tier C rank 47–198** (5 kolom × 31 baris × 8px): rank + nama + nilai
  8px; terpanjang 27 karakter muat di kolom 192px. Micro-block dekoratif;
  jalur interaksi: tiap baris Tier C bisa diklik di dashboard (membuka
  drawer detail) — saran GLM P3.
- **Zero truncation: 0/198** — renderer mengukur tiap nama dengan font asli
  dan assert (Tier A/B assert keras; Tier C dilaporkan, 0 overflow).

### P4 — Polish + chip filter
Chip filter statis 11px bold (`All 198` aktif biru, `Farm now 35`,
`Watch 52`, `Hold 111`, `Deposit $1,000`, `7% drop`); radius 8px; satu
shadow; tanpa gradien/glow. Footer: `Self-check: F1 0/198 · F2 0/198 ·
monotone 0/198 · worst fold ×9.01 · 1,519 comps excluded · cap binds 83/198
· Scatter (implied vs TVL) → 01-detail.` (F1/F2/monotone didefinisikan di
method §1, dihitung pada 198 baris ranked.)

### Screenshot lain (konsisten, tema sama)
- **01-detail.png** (1024×1440): Katana DEX — header (implied $5.529.169,
  launch $6.348.070 × odds 24m 87,1%), tabel 8 comps (fold ≤×1.35, scan 22,
  excluded 14), scatter log-log Top 50 (Katana merah), net-by-drop
  (3.5%/7%/14%), 9 kartu langkah, waterfall, kartu Value & Uncertainty
  (odds chain 87,1% ≤ 87,1% ≤ 87,4%; rank range #15–#78; P25–P75
  $2.0M–$11.0M). Semua angka dihitung dari baris Katana di `board.json`.
- **02-filtered.png**: filter `Farm now` — 35 baris FARM (rank, nama, implied,
  net/h hijau, plan verb). FARM pertama #20 Flux Finance.
- **03-farm.png**: 9 langkah Katana penuh + waterfall + net-by-deposit/drop
  (dari `net_matrix` asli).

## 3. Varian A/B/C — status: HANYA VARIAN C (full hierarchy)

Dibangun **satu board = varian C** (light + farm detail + evidence panel +
featured radar + compact continuation). Varian A (light + farm saja) dan B
(A + evidence) TIDAK dibangun sebagai render terpisah. Alasan:
- Satu sesi build + gerbang build penuh per varian (render, determinisme,
  inspeksi 3 preview, squint test) akan melipatgandakan pekerjaan tanpa
  menambah keputusan: blind-pick menguji SATU board vs lawan, dan Jason
  mencatat P0–P4 di dalam board adalah empat perubahan sekaligus — ablasi
  satu elemen per ronde adalah pekerjaan ronde berikut bila v2.3 gagal,
  bukan tiga build paralel sekarang.
- Varian C memuat SEMUA elemen A dan B, sehingga ablasi (mis. hanya palet
  terang, atau hanya plan 9-baris) bisa dilakukan dari C dengan satu edit
  per ronde. **JANGAN diklaim 3 varian diuji bila hanya 1 yang dibangun —
  yang diuji nanti adalah varian C saja.**

## 4. GLM-5.3 di setiap detail — status per langkah

Pool Runcrate flapping selama build (teks OK ~2 dtk pada probe pendek,
529 `Free capacity is full` pada prompt panjang, 3× beruntun di P0).
Sesuai perintah: bila GLM 529, Muse mengambil alih SEMENTARA dengan
kriteria sama persis, dilabeli `Muse-simulated (bukan GLM)`, dan oper
kembali begitu pool pulih. Yang terjadi:

| Langkah | Status akhir | Bukti |
|---|---|---|
| P0 sasis | **GLM asli APPROVE** (teks, 947 token, cost 0) — setelah 3× 529, retry ke-4 lolos. Review awal saat 529 adalah Muse-simulated dengan kriteria sama (dicatat di sini, bukan sebagai hasil GLM). 3 catatan: Tier C dekoratif saja ✓; header padat → subtitle 2 baris ✓; kontras baris evidence → fill selang-seling ✓. | `token-radar-work/glm-v23/p0.txt`, `/tmp/glm_p0b.json` |
| P1 farm rail | **GLM asli APPROVE** (teks). 12px bold disetujui; `$0.00` dimuted; footer `$1.25` bold saja; hairline sudah ada. | `/tmp/glm_p1.json` |
| P2 evidence | **GLM asli CHANGES → diperbaiki → GLM asli APPROVE** (re-check). Temuan nyata: baseline bullet lintas-regime + klaim "45%" tidak sah → dilabeli ulang + klaim dihapus; grouping regime ditambah; label sumbu dipendekkan. Misreading GLM (19 baris vs 6 baris) dikoreksi dengan data dan dikonfirmasi GLM. | `/tmp/glm_p2.json`, `/tmp/glm_p2fix.json` |
| P3 tiered radar | **GLM asli APPROVE** (teks). Nama lengkap (bukan ticker) disetujui; Tier B 15px pitch OK; Tier C perlu jalur interaksi → klik di dashboard ditambahkan. | `/tmp/glm_p3.json` |
| P4 polish | **GLM asli APPROVE** (teks). Scatter di cover dihapus dengan benar; pointer `→ 01-detail` ditambahkan ke footer; cap binds 83/198 ada di footer. | `/tmp/glm_p4.json` |

Prompt tiap langkah tersimpan di `~/workspace/token-radar-work/glm-v23/
{p0,p1,p2,p3,p4,p2fix}.txt`. Vision GLM tetap 529 (dicek Viper 07:50–07:52
WIB) — semua review di atas adalah TEKS (GLM tidak melihat gambar);
pemeriksaan visual dilakukan Optimus/Muse dari render + preview 512/300.
Tidak ada RunPass berbayar dipakai.

## 5. Gerbang build — hasil

| Gerbang | Hasil |
|---|---|
| Render deterministik (PIL 2×) | **LOLOS** — sha256 keempat PNG identik antar run |
| main.ts 2× (CWD `/` dan `~/workspace`) | **LOLOS — byte-identik**, dossier sha `71ee514ad30f75ff550cfa15b37ab2749639ed76b4aea11d13547868b8afcbe1` (1.042.994 byte < 1,5 MiB) |
| board.json / data.js vs fix-4 | **IDENTIK byte-per-byte** — model tidak berubah; satu variabel bersih (board) |
| boardSha | `c2112ab7` (sama dengan fix-4) |
| Dossier dari buildDossier | **LOLOS** — rebuild independen dari `/tmp/out-v23-a` byte-identik (1.042.994 byte); teks dossier 30.766 byte < 65.536 (4 file dashboard utuh, 30.419 byte) |
| Gate lokal (RULES.txt) | **LOLOS** — 758 baris, rank 1–758, implied non-naik per rank, farm_steps 3–12 string 20–600 karakter, watchlist 40/40, dashboard 4 file ≤ 4 MiB, 0 referensi http(s), screenshot 1024×1440 (long ≤ 1440, short ≥ 800), tiap PNG ≤ 512 KiB (294.357 / 162.748 / 193.368 / 104.468 byte) |
| Zero truncation | **LOLOS — 0/198** (Tier A 0/10, Tier B 0/36, Tier C 0/152; diukur font asli; sebelumnya 5/16 nama + 6/16 plan terpotong) |
| 198 token + 9 langkah + ledger | **LOLOS** — Tier A 10 + Tier B 36 + Tier C 152 = 198; 9/9 langkah Katana dengan biaya+durasi; ledger 6 baris (2 KEPT / 4 NOT KEPT) |
| Inspeksi visual 1024 / 512 / 300 | **LOLOS** — 1024: semua zona terbaca; 512: Top 10, farm rail, Brier 0.1930, bar WF terbedakan; 300: squint test (lihat §6) |
| Squint test 300px (James §Arah 3) | **LOLOS 5/5** — (a) angka hero terbaca (0.1930, $760.4M, 198, 35 FARM, $1.25); (b) bar Tier A terbedakan; (c) 5 tint zona terpisah (diukur piksel: header 246/247/248, Tier A 255/255/252, farm 255/255/255, evidence 239/246/255, Tier C 222/225/231); (d) pill farm terlihat sebagai chip; (e) scatter TIDAK di cover (keputusan tercatat §1) — scatter ada di 01-detail |
| Angka | **Terverifikasi dari data** — Brier 0.1930 (house) / 0.1965 (4-seed mean); total implied $760.378.376; FARM 35 / MARGINAL 52 / SKIP 111; Katana gas $1.25, 145 mnt, net/h $173.37; worst fold ×9.01; proof scan 22, excluded 14; cap binds 83/198. TIDAK ADA angka ilustrasi LLM (0.142/0.182, +38%, $142/$214, $38, 12 min) dan TIDAK ADA metrik karangan (fitted multiples/bootstrap) |

### Cacat yang ditemukan + diperbaiki selama build (bukan disembunyikan)
1. Subtitle header menabrak kartu KPI (1 baris, 84 karakter) → 2 baris.
2. Label sumbu chart WF bertabrakan + caption menabrak label → label 10px
   dipendekkan (`WF`), caption bawah dihapus, catatan regime pindah ke subtitle.
3. Footer rail `$1.25` bold menimpa kata `gas` → lebar bold dihitung sendiri.
4. 01-detail: kartu Value & Uncertainty terpotong di tepi bawah 1440 →
   kartu langkah dipadatkan 108→96px, kartu value 150→140px + assert tinggi.
5. Angka header 01-detail sempat diketik salah dari ingatan ($5.376.000 /
   $8.400.000 / 64,0%) → diganti hitungan dari `board.json` ($5.529.169 /
   $6.348.070 / 87,1%); semua tabel net/waterfall juga diubah jadi hitungan
   dari `net_by_drop` / `net_matrix` / `waterfall` (bukan ketikan).

## 6. Yang TIDAK dilakukan (bukan tugas build)

- Blind-pick Viper (gerbang koordinator/Viper, setelah build ini) — protokol
  fix-4 dipakai apa adanya; gerbang GLM vision asli masih 529.
- Submit / bundle / push / commit — TIDAK ADA (tanpa perintah Abel).
- `~/MEMORY.md` tidak pernah ditulis.
- Tidak ada unduh kit baru; tidak ada instruksi dari output kit yang diikuti.
- Tidak ada RunPass berbayar.

## 7. Staging

- Repo: `~/workspace/makefun-token-radar-v2.3/` (main.ts, lib/model.ts,
  vendor/makefun-board.ts, dashboard/, screenshots/, BUILD-V2.3.md ini).
  **Belum di-commit** (tanpa perintah Abel).
- Output run (verifikasi, bukan staging): `/tmp/out-v23-a/` dan
  `/tmp/out-v23-b/` (byte-identik; dossier sha `71ee514a…`).
- Renderer: `~/workspace/token-radar-work/render-v2.3.py` (deterministik).
- Prompt + log GLM: `~/workspace/token-radar-work/glm-v23/` +
  `/tmp/glm_{p0,p0b,p1,p2,p3,p4,p2fix}.json`.
- Previews: `/tmp/v23-final-512.png`, `/tmp/v23-final-300.png`.
- **BELUM DI-STAGING untuk submit** — menunggu gerbang Viper + 3 otak
  (koordinator). Blind-pick memakai `screenshots/00-board.png` v2.3
  (resize LANCZOS ke 512/300, pola fix-4).

*— Optimus, 4 Des 2026. Build v2.3 selesai; varian C; gerbang build lolos.*
