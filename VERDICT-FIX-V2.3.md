# VERDICT-FIX — Token-Radar v2.3 FIX — **GERBANG NO-GO (TERTAHAN, BUKAN CACAT)**

- **Koordinator:** fix-v2.3 (subagen Abel) · **Tanggal:** 4 Des 2026 ~09:45 WIB
- **Bounty:** token-radar-01 ($1.325, 10 tempat bayar, tutup 14 Des 2026 17:00 WIB). Garis bayar #10 = **96,3636%** (brisk-kestrel-93). v1 berdiri: **89,178%, #8.353**. Target kerja: 96,3636%.
- **Entri dinilai:** repo `~/workspace/makefun-token-radar-v2.3/`, varian C + 3 perbaikan (main.ts + render). Dossier FIX sha `54a656d37e2e3c3d0d61fffc8444338f4020dd45b1b8de4e5ab16c44eeb78bcf` (1.042.720 byte; teks 30.365 < 65.536).
- **Model TIDAK BERUBAH (satu variabel bersih: board/method) — DIVERIFIKASI:** `board.json` + `data.js` byte-identik fix-4 (cmp LOLOS); `lib/model.ts` tidak disentuh.
- **Vonis: NO-GO (TERTAHAN) — JANGAN SUBMIT atas vonis ini. Bukan karena cacat: penyebab NO v2.3 (Gemini NO) SUDAH DIPERBAIKI dan dicabut Gemini sendiri (OK). Yang menahan adalah ketersediaan model: DeepSeek TERTAHAN (3× 529) + GLM vision 529 (0 trial valid, G6 tidak dapat lolos). Keputusan submit tetap di Abel.**

## 0. Tabel gerbang

| Kaki | Hasil | Bukti |
|---|---|---|
| Perbaikan §4 (penyebab Gemini NO) | **TERTUTUP** | grep method.html/dossier "is shown winsorised" = 0; kalimat baru jujur (grep app.js disp7d/change_7d = 0) |
| Perbaikan §7 (frasa ambigu) | **TERTUTUP** | "Top-15 by implied value: 14 of 15 negative" — terverifikasi 14/15 dari data |
| Perbaikan subtitle cover | **TERTUTUP** | "is worth" 389,5px, gap 42,5px ke kartu KPI (sebelumnya menabrak 6,2px); crop header visual OK |
| Render 2× + dossier | **LOLOS** | byte-identik (CWD `/` dan `~/workspace`); dossier sha 54a656d3… |
| Angka + truncation + squint | **LOLOS** | Semua angka cocok (lihat §2); truncation 0/198; squint 300px 5/5 |
| **3 otak (Muse/Gemini/DeepSeek)** | **TIDAK LENGKAP — Muse OK, Gemini OK, DeepSeek TERTAHAN** | `BRAINS-V2.3FIX-{MUSE,GEMINI,DEEPSEEK}.md` |
| **Gerbang GLM asli (vision)** | **TIDAK MUNGKIN (vision 529)** | Probe beban-gerbang 529 1× (~09:40 WIB); 0 trial valid GLM |
| Pre-submit grader gate | **BELUM DIJALANKAN** | Langkah Abel; main.ts berubah sejak v2.3 |

## 1. Yang diperbaiki (3/3, semua terverifikasi)

### (a) WAJIB — method.html §4 (penyebab Gemini NO)

- **Sebelum (main.ts:238):** *"7-day change is shown winsorised for display at ±200% (marked †); the exact value is in the detail drawer."* — **salah untuk v2.3**: dashboard `app.js` tidak menampilkan 7-day change di mana pun (fitur `disp7d` fix-4 hilang dalam redesign; grep `disp7d|change_7d` di `dashboard/` = 0, diverifikasi independen).
- **Sesudah:** *"Largest 7-day moves on the ranked board: Shift DeFi +4448.5% (#195), Monolith Market +162.9% (#197), NUVA +160.8% (#196), Theo Network thBill +94.0% (#194). No stored change_7d is altered. The dashboard does not display 7-day change."* — keempat extreme cocok dengan data; kalimat terakhir jujur terhadap fakta dashboard.
- **Verifikasi:** grep `is shown winsorised` / `detail drawer` di `method.html` maupun `dossier.json` = **0**. Dossier baru diregenerasi dari `main.ts` (bukan tulisan tangan).

### (b) DISARANKAN — method.html §7 (frasa ambigu)

- **Sebelum:** *"Top-15 net/h: 14 of 15 negative"* — ambigu: top-15 by net/h akan 0 negatif.
- **Sesudah:** *"Top-15 by implied value: 14 of 15 negative at a $1,000 deposit"* — **benar:** top-15 by implied value = 14/15 net/h negatif (dihitung dari board; hanya #10 Lofty +$4,02 positif). First green FARM row #20 juga benar.

### (c) DISARANKAN — subtitle cover (tabrakan KPI ~6px)

- **Sebelum:** *"T-Minus Value — what a pre-token protocol's token would be worth,"* — 438,2px, berakhir x=470,2, **menabrak kartu KPI (mulai x=464) 6,2px**.
- **Sesudah:** *"T-Minus Value — what a pre-token protocol's token is worth,"* — 389,5px (font asli DejaVu Sans 13), berakhir x=421,5, **gap 42,5px**. Crop header terverifikasi visual: koma setelah "worth" utuh, tidak ada tabrakan.
- **Dampak render:** hanya `00-board.png` berubah (sha 33ed9d1c→283acbd8, 297.683→297.518 byte); `01-detail`, `02-filtered`, `03-farm` **byte-identik**. Catatan: "is worth" sedikit mengurangi nuansa kondisional di tagline — method §1 tetap presisi ("would be worth if its record stayed as it is"). Bukan cacat.

## 2. Render + dossier + angka (semua LOLOS)

- **main.ts 2× byte-identik** (CWD `/` dan `~/workspace`, input snapshot sealed `token-radar-01-kit/input/snapshot.json`): dossier sha `54a656d3…` (1.042.720 byte) di kedua run. `main.ts` import + memanggil `buildDossier`; dossier.json hasil `buildDossier`; path dari `import.meta.url`; tanpa rmSync/rmdir/chmod output dir.
- **Model tidak berubah:** `board.json` + `data.js` cmp byte-identik fix-4.
- **Angka (dihitung ulang programatik dari output):** Brier 0,1930 (house 0,1930039) / 0,1965 (4-seed mean 0,1965181); total implied $760.378.376; FARM 35 / MARGINAL 52 / SKIP 111 (ranked 198); worst fold shown ×9,0086; proof worst ×1,3493; proof scan 22 / excluded 14; cap binds 83/198; F1/F2/monotone 0/0/0; net/h Katana $173,37 (= 418,98/(145/60)); 145 menit (Σ 9 langkah); 15 verb (stake/delegate terpisah); gas $1,25; waterfall [518,15 → 484,73 → 483,48 → 418,98]; rank range median 47; hazard overlap 4/10; excluded total 1.519 (383 ranked); 6.064 comps tampil, 0 baris ≠ 8 comps; ledger 19 terms tested, placebo 0/5 passed; generic end-to-end 29/198 (14,6%).
- **Truncation 0/198** (render report + assert font asli). **Squint 300px 5/5** (judul, KPI, bar Tier A, farm rail, Brier 0,1930 semua terbaca/terbedakan di preview 300px). Kanvas tetap 1024×1440.

## 3. Re-gate 3 otak — TIDAK LENGKAP (2 OK, 1 TERTAHAN)

| Otak | Model dipakai | Vonis | Alasan |
|---|---|---|---|
| Muse | langsung + verifikasi programatik | **OK** | Semua angka/farm/ledger/WF/board terverifikasi dari data; ketiga perbaikan tertutup (lihat §1–§2); 2 temuan non-fatal di bawah ambang NO |
| Gemini | gemini-4-hydrogen (default, percobaan pertama langsung berhasil — tanpa fallback, tanpa retry) | **OK** | **NO v2.3 DICABUT oleh Gemini sendiri.** Model menghitung ulang semua angka dan cocok; verifikasi inti fix: kalimat §4 lama sudah tidak ada, kalimat baru jujur, frasa §7 benar, klaim $815M jujur (atribusi + "not re-measured" eksplisit), semua hardcoded literal cocok. Tidak ada keberatan/syarat tambahan. |
| DeepSeek | Runcrate DeepSeek-V4.1-Flash, max-tokens 16000 | **TERTAHAN** | Pool free penuh **3× 529** (~08:37, ~08:39, ~08:42 WIB; jeda 90 dtk + 150 dtk). Overload kapasitas gratis, bukan 429 kuota dan bukan 401 — key valid. **Tidak ada vonis ditulis** (tidak disimulasikan dengan Muse). |

**Satu NO membatalkan submit; TERTAHAN bukan persetujuan.** Gerbang 3 otak belum lengkap (2/3 OK). DeepSeek harus di-re-gate saat pool Runcrate pulih (prompt retry durable di `prompt-deepseek-v23fix.txt`).

## 4. Gerbang GLM asli (vision) — TIDAK MUNGKIN (pool 529)

- **Probe beban-gerbang** (~09:40 WIB): satu panggilan verdict asli (2 gambar — board FIX 00-board.png @512 + kiencx @512 — prompt verbatim, max_tokens 10000) → **HTTP 529** `overloaded_error` ("Free capacity is full right now"). Pool pulih hanya untuk probe kecil, bukan beban gerbang (pola yang sama seperti v2.3).
- **0 trial valid GLM.** Runner resume-safe `~/workspace/token-radar-work/viper-v23-glm/blind_run_v23.py` TIDAK dijalankan (akan membakar jam tidur 300 dtk per retry 529). **G6 (Viper GLM asli PASS) tidak dapat lolos.**
- **Persiapan rerun sudah dilakukan:** file rehearsal Muse-simulated `blind-{kiencx,beni-1997,tzuhao-hung,brisk-kestrel-93}.jsonl` (80 baris, judge muse-simulated) di-rename ke `blind-*-muse-simulated.jsonl` — bila tidak, runner akan mengira ke-80 trial sudah selesai dan melewati semuanya. Saat pool pulih, runner menulis `blind-*.jsonl` baru dari board FIX, lalu G1–G5 dihitung ulang dari JSONL GLM. **Angka rehearsal v2.3 (pooled 40–24, G1/G4 gagal) adalah rehearsal atas board LAMA (subtitle menabrak) dan BUKAN vonis gerbang — jangan dipakai sebagai pengganti.**
- RunPass berbayar ($49/bln) TIDAK dipakai.

## 5. Vonis gerbang: NO-GO (TERTAHAN)

1. **DeepSeek TERTAHAN** (3× 529) — gerbang 3 otak belum lengkap (2/3 OK).
2. **G6 TIDAK DAPAT LOLOS** — 0 trial valid GLM (vision 529).

**Yang TIDAK menjadi alasan vonis:** penyebab NO v2.3 sudah diperbaiki dan dicabut (Gemini NO → OK, diverifikasi Muse + Gemini); board terverifikasi bersih (render byte-identik, semua angka cocok, truncation 0/198, squint 5/5); model tidak berubah. **Vonis ini = NO-GO karena gerbang belum lengkap, BUKAN karena cacat entri.**

## 6. Jalur lanjut (sebelum submit apa pun)

1. **Retry DeepSeek** saat pool Runcrate pulih (prompt `prompt-deepseek-v23fix.txt`; max 3×, jeda) — kaki ini wajib OK sebelum submit.
2. **Rerun GLM asli** saat pool vision pulih dengan `viper-v23-glm/blind_run_v23.py` (resume-safe; 32 trial vs brisk + 16/lawan; G1–G5 dihitung ulang dari JSONL GLM — angka rehearsal TIDAK BOLEH dipakai sebagai pengganti).
3. **Pre-submit grader gate (Abel)** setelah gerbang lengkap + sebelum submit apa pun: fresh extract, read-only, uid 65534, CWD berbeda, argv grader, out dir root-owned 0777 — exit 0 + byte-identik.
4. **Arah build ronde berikut (bila G1 GLM juga gagal):** C2-di-cover (scatter implied-vs-TVL di cover, bukan hanya 01-detail) + C4 (detail view / kontrol sort-filter yang terlihat di cover). **JANGAN ablasi C3 rail atau palet terang** — keduanya terbukti bekerja (C3 penentu-kalah 0/25; 300px 68,8%).

## 7. Staging

**BELUM DI-STAGING.** Repo `~/workspace/makefun-token-radar-v2.3/`, belum di-commit (tanpa perintah Abel). **JANGAN submit, JANGAN bundle, JANGAN push atas vonis ini.** Keputusan submit tetap di Abel.

## 8. Jejak audit

- Perbaikan: `main.ts` (:238 §4, :250 §7), `~/workspace/token-radar-work/render-v2.3.py` (:168 subtitle); output verifikasi di `/tmp/trfix-out1/` + `/tmp/trfix-out2/` (byte-identik, dossier sha 54a656d3…); preview `/tmp/trfix_board_{300,512}.png`, `/tmp/trfix_header.png`
- 3 otak: `~/workspace/token-radar-work/BRAINS-V2.3FIX-{MUSE,GEMINI,DEEPSEEK}.md`, `prompt-{gemini,deepseek}-v23fix.txt`
- GLM: probe `/tmp/trfix_glm_probe.py` (529); runner `viper-v23-glm/blind_run_v23.py`; rehearsal lama di `blind-*-muse-simulated.jsonl`
- Vonis v2.3 yang diperbaiki: `VERDICT.md` (NO-GO: Gemini NO + DeepSeek TERTAHAN + G1/G4 rehearsal GAGAL + G6 tidak dapat lolos)
- Larangan dipatuhi: `~/MEMORY.md` tidak pernah ditulis oleh koordinator maupun ketiga kaki; tidak ada submit/bundle/push/commit; tidak ada unduh kit baru; tidak ada RunPass berbayar; tidak ada vonis GLM yang ditulis (0 trial valid); tidak ada simulasi Muse atas kaki DeepSeek/GLM.

## 9. Observasi untuk Abel (di luar vonis)

Selama ronde fix ini, file watcher melaporkan perubahan `~/MEMORY.md` dari luar percakapan ini — hook memory-watch memulihkan entri loss lama #22–#42, #32–#36, dan **LOSS #51** (08:12–08:31 WIB, 28 entri §Informasi dihapus job kurasi). Koreksi 08:40 WIB atas entri LOSS #51: hook TERNYATA mendeteksi (baseline hook sudah 587 sejak poll 08:01 WIB, bukan 557; hook mendeteksi penurunan dan membangunkan worker 08:31:20 WIB) — Abel memulihkan lebih dulu secara paralel, worker hook hanya memverifikasi (satu pemulih saja, pelajaran LOSS #17). Verifikasi akhir: 593 entri, 0 duplikat, 0 baris snapshot hilang. Bukan dari agen mana pun di job ini. Koordinator TIDAK memeriksa/memperbaiki MEMORY.md (larangan tulis) — mohon Abel periksa apakah pemulihan LOSS #51 sudah lengkap.

*— Koordinator fix-v2.3, 4 Des 2026 ~09:45 WIB. Vonis: NO-GO (TERTAHAN — DeepSeek 3× 529 + GLM vision 529; penyebab NO v2.3 sudah diperbaiki, Gemini NO → OK).*
