# VERDICT — Token-Radar v2.3 (varian C) — **GERBANG NO-GO, JANGAN SUBMIT**

- **Koordinator:** f7e107c2 · **Tanggal:** 4 Des 2026 ~08:50 WIB
- **Bounty:** token-radar-01 ($1.325, 10 tempat bayar, tutup 14 Des 2026 17:00 WIB). Garis bayar #10 = **96,3636%** (brisk-kestrel-93). v1 berdiri: **89,178%, #8.353** (skor tetap; rank turun 18 karena tie-break bytes — screening Alice 07:49 WIB). Target kerja: 96,3636%.
- **Entri dinilai:** repo `~/workspace/makefun-token-radar-v2.3/`, varian C (board `screenshots/00-board.png` 1024×1440). Dossier sha `71ee514ad30f75ff550cfa15b37ab2749639ed76b4aea11d13547868b8afcbe1` (1.042.994 byte; teks 30.766 < 65.536).
- **Model TIDAK BERUBAH (satu variabel bersih: board) — DIVERIFIKASI 3×:** `board.json` + `data.js` v2.3 byte-identik fix-4 (sha `c2112ab7…`); `lib/model.ts` sha `4f651656…` identik v2.2.
- **LABEL JUJUR:** blind-pick di bawah ini **Muse-simulated (bukan GLM)**, non-blind — REHEARSAL, tidak pernah PASS. 0 trial valid GLM. Gerbang 3 otak: Gemini NO + DeepSeek TERTAHAN.
- **Vonis: NO-GO — JANGAN SUBMIT atas vonis ini. Keputusan submit tetap di Abel.**

## 0. Tabel gerbang

| Kaki | Hasil | Bukti |
|---|---|---|
| Briefing awal job (5 roster) | **SELESAI** | Alice/James/Jason/Optimus/Viper diluncurkan paralel 07:46 WIB dengan jobdesk masing-masing |
| Dokumen gebrakan Optimus | **SELESAI** | `BREAKTHROUGH-V2.3.md` — 4 arah, Arah 3 (Tiered tall canvas) paling menjanjikan |
| Build Optimus (varian C) | **LOLOS** | `BUILD-V2.3.md` — render 2× byte-identik; squint 300px 5/5; zero truncation 0/198; GLM-5.3 asli APPROVE P0–P4 (teks) |
| Screening Alice | **SELESAI** | `SCREENING-V2.3.md` — lapangan top-10 BEKU, identik fix-4 |
| Riset visual James | **SELESAI** | `JAMES-REPORT-V2.3.md` — spesifikasi 1024×1536; koreksi: tidak semua pemenang terang |
| Evaluasi pola Jason | **SELESAI** | `JASON-EVAL-V2.3.md` — gerbang pre-registered G1–G6 |
| Kesiapan Viper | **SELESAI** | `VIPER-READY-V2.3.md` — protokol fix-4 tercatat; pool vision 529 |
| **Viper blind-pick (Muse-simulated)** | **NO-GO rehearsal — G1 + G4 GAGAL** | `VIPER-V2.3.md` — pooled 40–24 (62,5%); G2/G3/G5 LOLOS; G6 TIDAK DAPAT LOLOS |
| **3 otak (Muse/Gemini/DeepSeek)** | **TIDAK LOLOS — Gemini NO, DeepSeek TERTAHAN** | `VERDICT-BRAINS-V2.3.md` — Muse OK; Gemini NO (§4 method kadaluwarsa); DeepSeek 3× 529 |
| **Gerbang GLM asli** | **TIDAK MUNGKIN (vision 529)** | Probe kecil 200 3×, verdict asli 529 4× + kontrol 529 |
| Pre-submit grader gate | **BELUM DIJALANKAN** | Langkah Abel; main.ts berubah sejak fix-4 |

## 1. Blind-pick Viper (Muse-simulated REHEARSAL) — pooled 40–24 (62,5%), naik dari fix-4 27–37 (42,2%)

Juri: Muse membaca kedua gambar langsung (non-blind), prompt juri verbatim kriteria 1–5 + format VERDICT/MARGIN, protokol SAMA PERSIS fix-4 (16 trial/lawan; brisk 32 trial untuk G1). Kriteria JCP-1..JCP-14 penuh. Gambar: board v2.3 (resize LANCZOS 512×720 / 300×421) vs cover lawan (unduhan 3 Des 18:56 WIB; lapangan beku).

| Lawan | Pooled | 512px | 300px | Margin kita/lawan |
|---|---|---|---|---|
| kiencx #1 (96,6767%) | **11–5** | 5–3 | 6–2 | 1,91 / 1,60 |
| beni-1997 #2 (96,6767%) | **14–2** | 7–1 | 7–1 | 1,71 / 1,00 |
| tzuhao-hung #8 (96,3636%) | **7–9** | 2–6 | 5–3 | 1,57 / 1,78 |
| brisk-kestrel-93 #10 (garis bayar) | **16–16** (32 trial) | 8–8 | 8–8 | 1,50 / 1,38 |
| **POOLED (64 trial)** | **40–24 (62,5%)** | 18–14 | 22–10 | 1,70 / 1,54 |

300px 22–10 (68,8%) vs 512px 18–14 — tidak ada defisit 300px. Misreading (JCP-10): 0 di 80 trial. JCP-8 valid (label A max 11/16 per pasangan, < 13/16).

### Gerbang pre-registered G1–G6 (Jason — diterapkan semua, tidak diubah setelah melihat hasil)

| # | Gerbang | Bar PASS | Hasil rehearsal | Vonis |
|---|---|---|---|---|
| G1 | Garis bayar (decisive) — vs brisk, 32 trial | ≥20–12 (62,5%) DAN margin kita ≥1,5 DAN margin lawan ≤2,5; STRONG ≥22–10 | **16–16 (50,0%)**; margin kita 1,50 (lolos tepat); margin lawan 1,38 (lolos) | **GAGAL** (tally) |
| G2 | Pooled + lantai lawan — 64 trial | ≥36–28 (56,25%) DAN tidak ada lawan < 6–10 DAN beni ≥ 12–4 | **40–24 (62,5%)**; terendah tzuhao 7–9; beni 14–2 | **LOLOS** |
| G3 | Swap rule — perbaikan vs fix-4 | pooled v2.3 − 42,2% ≥ 1 × SE_cluster run v2.3 | +20,3 pp vs SE_cluster **9,88 pp** (SD antar-lawan 42,5 → 19,76 pp) | **LOLOS** |
| G4 | Tanpa bias posisi/ukuran | \|A−B\| ≤ 2 DAN \|512−300\| ≤ 2 DAN win-rate @300px ≥ 50% | \|22−18\| = **4**; \|18−22\| = **4**; @300px 68,8% (lolos) | **GAGAL** (kedua split selisih 4) |
| G5 | Kriteria (terstruktur) | C3/C4 bukan penentu-kalah di >25% kekalahan vs brisk+tzuhao; C5 tercatat 100% trial | C3 penentu-kalah **0/25 (0%)**; C4 penentu-kalah **6/25 (24%)**; C5 tercatat **80/80 (100%)** | **LOLOS (tipis — selisih 1 trial dari bar)** |
| G6 | Tiga otak + Viper asli | 3 otak OK + Viper GLM asli PASS | **0 trial valid GLM** — rehearsal Muse-simulated | **TIDAK DAPAT LOLOS** |

### Catatan atas gerbang

- **G1 GAGAL — tapi ini perbaikan nyata atas fix-4.** Brisk 4–12 (25%, margin 1,00 vs 2,92) → 16–16 (50%, margin 1,50 vs 1,38): asimetri margin TERBALIK dan tertutup. Yang menahan: **C2** — scatter implied-vs-TVL di cover lawan adalah satu-satunya visual model yang tidak kita punya (penentu-kalah di 14/16 kekalahan vs brisk). Scatter HANYA ada di 01-detail, bukan cover.
- **G4 GAGAL — dengan caveat kejujuran.** Penyumbang terbesar: kiencx ours=A 7–1 vs ours=B 4–4. Caveat: dalam rehearsal, Viper membaca gambar ours SELALU pertama di tiap pasangan (urutan baca tool), jadi asimetri posisi ini BISA sebagian mencerminkan urutan baca, bukan sifat board — juri GLM blind (urutan A/B diacak runner) tidak punya bias ini. G4 harus dihitung ulang dari rerun GLM sebelum dijadikan alasan mengubah build. JCP-8 (≥13/16) sendiri tetap lolos.
- **G5 LOLOS (tipis) — dengan peringatan.** Hitungan ketat: C3 0/25, C4 6/25 = 24% ≤ 25%. TAPI hitungan longgar (C4=opp di trial kalah): 20/25 = 80%. C4 (dashboard sebagai halaman — detail view in-board + kontrol sort/filter + scatter) MASIH kalah skor di 80% trial yang kalah vs brisk+tzuhao, meski jarang menjadi penentu pertama karena C2 mendahuluinya.
- **G6 TIDAK DAPAT LOLOS.** Bukan karena board — karena juri bukan GLM. **Vonis rehearsal ini = NO-GO rehearsal (G1 + G4 gagal), dan BUKAN vonis gerbang.**

### Pola penentu (apa yang berubah vs fix-4)

1. **C3 (farm plan) — dari penentu-kalah jadi keunggulan.** Rail 9 langkah Katana ($1.25 gas · 145 min) menang/seri C3 di 15/16 vs kiencx, 14/16 vs beni, 13/16 vs tzuhao, seri vs brisk. C3 penentu-kalah 0/25.
2. **C5 + 300px — palet terang bekerja.** 300px 22–10 (68,8%) vs 512px 18–14. Board gelap kiencx/tzuhao runtuh di 300px; board ours bertahan.
3. **C2 (value model) — kini penentu-kalah utama.** Scatter lawan (brisk, tzuhao) + panel evidence besar (kiencx, beni) memutuskan 14/16 kekalahan vs brisk dan 5/9 vs tzuhao. Bukti model kita (ledger + Brier + WF bars) kuat tapi tanpa visual scatter di cover.
4. **C4 (dashboard) — celah struktural yang tersisa.** Tidak ada detail view di cover (hanya pointer footer "→ 01-detail"), tidak ada search/sort terlihat, chip filter statis. Lawan menunjukkan detail view in-board (tzuhao Nado Spot), search + sort + CSV (beni, kiencx), toolbar filter lebih hidup (brisk).

## 2. Kritik 3 otak — TIDAK LOLOS (Gemini NO, DeepSeek TERTAHAN)

| Otak | Model dipakai | Vonis | Alasan |
|---|---|---|---|
| Muse | langsung + verifikasi programatik | **OK** | Semua angka/farm/ledger/WF/board terverifikasi dari data; 2 temuan minor di bawah ambang NO |
| Gemini | gemini-3.5-flash-lite (fallback; hydrogen 503 lalu 429) | **NO** | method.html §4 mengklaim ada tampilan 7-day change di detail drawer, padahal fitur itu telah dihapus dari app.js v2.3 |
| DeepSeek | Runcrate DeepSeek-V4.1-Flash | **TERTAHAN** | Pool free penuh 3× ("Free capacity is full right now", overloaded_error, 08:12–08:15 WIB) |

Satu NO membatalkan submit. DeepSeek TERTAHAN (≠ OK) memperkuat status ini: gerbang belum lengkap 3/3.

### Yang terverifikasi LOLOS (disepakati Muse + Gemini, dihitung ulang dari data fix-4)

Brier 0,1930/0,1965; total implied $760.378.376 persis; FARM 35 / MARGINAL 52 / SKIP 111; worst fold ×9,01 (max 9,0086 dari 6.064 comps); proof scan 22/excluded 14; cap binds 83/198; net/h Katana $173,37 (= 418,98/(145/60)); 145 menit; 15 verb. Farm plan 9/9 langkah cocok (Σ gas $1,25; Σ menit 145). Ledger 6 baris (2 KEPT/4 NOT KEPT) + 6 angka WF cocok; tidak ada metrik karangan (bootstrap 200 refits seed 20261203 + term-test seed 777 ada di model.ts). Board: 198 token lengkap, zero truncation **0/198 diukur ulang independen dengan PIL**, kanvas 1024×1440, Tier A nama lengkap, scatter hero di 01-detail (bukan cover, sesuai desain). Model byte-identik fix-4.

### Penyebab NO (Gemini, dikonfirmasi independen oleh Muse)

`method.html` §4: *"7-day change is shown winsorised for display at ±200% (marked †); the exact value is in the detail drawer."* — **salah untuk v2.3**: dashboard `app.js` v2.3 tidak menampilkan 7-day change di mana pun (fitur `disp7d` fix-4 hilang dalam redesign, kalimat method terbawa). Angka extremes di kalimat yang sama benar (change_7d disimpan dalam satuan persen — dibuktikan `clamp(change_7d, -50, 100)` di model).

### Temuan minor tambahan (Muse)

- Subtitle cover baris 1 selebar 438px (x=32→470) menabrak kartu KPI (mulai x=464) ~6px — koma setelah "worth" tertutup kartu; klaim build "sudah diperbaiki" tidak sepenuhnya benar.
- Frasa method §7 "Top-15 net/h: 14 of 15 negative" ambigu (benar untuk top-15 by implied value, bukan by net/h).

## 3. Status pool Runcrate (gerbang GLM asli)

- **Teks GLM-5.3-Flash OK** (~2 dtk, cost 0, berkali-kali 07:50–08:50 WIB) — review build P0–P4 GLM asli APPROVE (teks).
- **Vision GLM 529 untuk beban gerbang:** probe kecil (1 gambar + 1 kalimat, max_tokens 60) HTTP 200 3× (3,1–3,7 dtk); panggilan verdict sesungguhnya (2 gambar + prompt verbatim, max_tokens 10000) **HTTP 529 4× beruntun** + tes kontrol max_tokens 2000 juga 529. Pool pulih hanya untuk probe kecil, bukan beban kerja gerbang.
- **DeepSeek 529:** 4× (07:34–07:38 WIB) + 3× (08:12–08:15 WIB).
- Runner GLM asli tersimpan siap rerun: `~/workspace/token-radar-work/viper-v23-glm/blind_run_v23.py` (resume-safe). **0 trial valid GLM — tidak ada vonis GLM yang ditulis.** RunPass berbayar ($49/bln) TIDAK dipakai.

## 4. Build v2.3 — yang dibangun (varian C)

Repo `~/workspace/makefun-token-radar-v2.3/` dari kit starter lokal (tidak unduh kit baru). `lib/model.ts` dipakai apa adanya dari v2.2 (sha identik `4f651656…`); `main.ts` ditulis fresh (255 baris, stdlib-only, path dari `import.meta.url`, memanggil `buildDossier`, tanpa rmSync/rmdir/chmod output); dashboard fresh (tema terang, semua angka dari `data.js`); 4 screenshot dirender deterministik dengan PIL (`~/workspace/token-radar-work/render-v2.3.py`).

- **P0** sasis terang 1024×1440 · **P1** farm rail Katana 9 langkah (biaya+durasi per langkah, total $1,25 / 145 mnt / 2,42 h, net/h $173,37) · **P2** evidence band (ledger 2 KEPT/4 NOT KEPT, Brier 0,1930 @40px + bullet, chart WF 6 angka asli) · **P3** radar tiered 10/36/152 = 198 · **P4** chip filter, radius 8px, tanpa gradien.
- **Zero truncation 0/198** (dulu 5/16 nama + 6/16 plan terpotong), diukur font asli + assert. Squint test 300px **lolos 5/5**.
- **GLM-5.3 di setiap detail (teks, cost 0):** pool sempat 529 3× di P0 → review awal Muse-simulated (dilabeli), lalu pool pulih dan **semua langkah direview GLM asli**: P0 APPROVE, P1 APPROVE, **P2 CHANGES → diperbaiki → re-check GLM APPROVE**, P3 APPROVE, P4 APPROVE. Temuan nyata GLM yang diperbaiki: baseline bullet Brier lintas-regime + klaim "45%" **dihapus total** (board + dashboard), grouping regime di chart WF, label sumbu dipendekkan. Prompt tersimpan di `~/workspace/token-radar-work/glm-v23/`.

### Penyimpangan dari spesifikasi — tercatat jujur

1. **Kanvas 1024×1440, bukan 1024×1536 (James).** 1536 MELANGGAR gate (screenshot long side ≤1440) → anggaran dijumlahkan ke 1440. Akibatnya: aksi farm 12px bold (bukan 13px; masih di atas floor 11px bold) dan **scatter hero tidak ada di cover** (ada di 01-detail 304×330 + pointer di footer). — Kekurangan ini yang kini menjadi penentu-kalah C2 vs brisk (lihat §1).
2. **Sha vendor di brief koordinator SALAH (koreksi):** brief menyebut `dc671875…`, tapi file vendor di kit starter DAN v2.2 sama-sama `9ca51b6e…`. Dipakai file kit starter apa adanya. (Koreksi atas ringkasan warisan yang menyebut dc671875… sebagai "CORRECTED sha" — yang benar dari file adalah 9ca51b6e….)
3. **Hanya varian C (bukan A/B/C):** satu sesi build + gerbang penuh per varian tidak sebanding; C memuat semua elemen A+B sehingga ablasi bisa dilakukan dari C satu elemen per ronde bila v2.3 gagal. **Jangan diklaim 3 varian diuji.**
4. **Tier A menampilkan nama lengkap, bukan ticker** — protokol pre-token tidak punya ticker di data; membuat ticker = fabrikasi.

## 5. Vonis gerbang: NO-GO

1. **Gemini NO** (method.html §4 kadaluwarsa) — satu NO membatalkan submit.
2. **DeepSeek TERTAHAN** (3× 529) — gerbang 3 otak belum lengkap.
3. **G1 GAGAL dalam rehearsal** (brisk 16–16 vs bar 20–12) + **G4 GAGAL** (split posisi/ukuran 4 > 2).
4. **G6 TIDAK DAPAT LOLOS** — 0 trial valid GLM; blind-pick ini rehearsal, bukan vonis gerbang.

**Yang TIDAK menjadi alasan vonis:** varians antar-lawan (beni 14–2 vs tzuhao 7–9) — heterogenitas mengecil (SD 42,5 → 19,76 pp) dan G3 LOLOS; misreading juri (JCP-10) — 0 di 80 trial; inkonsistensi antar-trial (JCP-14) — noise, bukan sinyal.

**Sinyal positif yang TETAP BERDIRI (bukan vonis lolos):** pooled rehearsal 40–24 (62,5%), +20,3 pp vs fix-4; G2 + G3 LOLOS; C3 dari penentu-kalah jadi keunggulan (0/25); 300px 22–10 (68,8%) — palet terang bekerja; model tidak berubah (satu variabel bersih); semua angka terverifikasi dari data; GLM-5.3 asli APPROVE semua langkah build (teks).

## 6. Jalur perbaikan (sebelum submit apa pun)

1. **WAJIB (penyebab Gemini NO):** perbaiki `main.ts:238` — hapus/ubah kalimat method §4 tentang 7-day change (atau kembalikan kolom 7d ke dashboard). Lalu regenerasi method.html + dossier (sha berubah). Jalankan ulang gerbang atas build perbaikan: kaki Gemini (wajib — NO harus dicabut Gemini sendiri atas teks baru) + kaki DeepSeek (wajib — masih TERTAHAN; prompt retry durable di `prompt-deepseek-v23.txt`) + kaki Muse (verifikasi ulang dossier sha baru + render ulang).
2. **DISARANKAN (temuan Muse):** pendekkan subtitle cover ~6px (`render-v2.3.py`); ubah frasa method §7 "Top-15 net/h" → "Top-15 by implied value". **PERHATIAN:** bila subtitle diperbaiki, 00-board.png berubah → beri tahu Viper; perbaikan board HARUS selesai SEBELUM rerun GLM (rerun menilai board final, bukan board lama).
3. **Rerun GLM asli saat pool vision pulih** dengan `viper-v23-glm/blind_run_v23.py` (resume-safe; 32 trial vs brisk + 16/lawan; G1–G5 dihitung ulang dari JSONL GLM — angka rehearsal ini TIDAK BOLEH dipakai sebagai pengganti).
4. **Arah build ronde berikut (bila G1 GLM juga gagal):** C2-di-cover (scatter implied-vs-TVL di cover, bukan hanya 01-detail) + C4 (detail view / kontrol sort-filter yang terlihat di cover). **JANGAN ablasi C3 rail atau palet terang** — keduanya terbukti bekerja di rehearsal ini.
5. **Pre-submit grader gate (Abel)** setelah perbaikan + sebelum submit apa pun: fresh extract, read-only, uid 65534, CWD berbeda, argv grader, out dir root-owned 0777 — exit 0 + byte-identik.

## 7. Staging

**BELUM DI-STAGING** (NO-GO). Repo `~/workspace/makefun-token-radar-v2.3/`, belum di-commit (file untracked, tanpa perintah Abel). **JANGAN submit, JANGAN bundle, JANGAN push atas vonis ini.** Keputusan submit tetap di Abel.

## 8. Jejak audit

- Briefing + laporan fase 1: `~/workspace/token-radar-work/SCREENING-V2.3.md`, `JAMES-REPORT-V2.3.md`, `JASON-EVAL-V2.3.md`, `BREAKTHROUGH-V2.3.md`, `VIPER-READY-V2.3.md`
- Build: `~/workspace/makefun-token-radar-v2.3/` — `BUILD-V2.3.md`, `main.ts`, `lib/model.ts`, `dashboard/`, `screenshots/`, `vendor/`; render script `~/workspace/token-radar-work/render-v2.3.py`; GLM prompts `~/workspace/token-radar-work/glm-v23/`
- Blind-pick: `~/workspace/token-radar-work/VIPER-V2.3.md`, `VIPER-V2.3-{kiencx,beni-1997,tzuhao-hung,brisk-kestrel-93}.md`, `blind-{kiencx,beni-1997,tzuhao-hung,brisk-kestrel-93}.jsonl` (16+16+16+32 = 80 baris; C1–C5 di 100% trial), gambar resize `{ours,kiencx,beni-1997,tzuhao-hung,brisk-kestrel-93}-{512,300}.png`, runner `viper-v23-glm/blind_run_v23.py` + `blind-v23-run.log`
- 3 otak: `~/workspace/token-radar-work/BRAINS-V2.3-{MUSE,GEMINI,DEEPSEEK}.md`, `VERDICT-BRAINS-V2.3.md`, `prompt-{gemini,deepseek}-v23.txt`
- Larangan dipatuhi: `~/MEMORY.md` tidak pernah ditulis oleh koordinator maupun kedelapan agen; tidak ada submit/bundle/push/commit; tidak ada unduh kit baru; tidak ada RunPass berbayar; tidak ada vonis GLM yang ditulis (0 trial valid).

## 9. Observasi untuk Abel (di luar vonis)

Selama gerbang Viper berjalan, file watcher melaporkan perubahan `~/MEMORY.md` dari luar percakapan ini (entri ditambah + sejumlah baris terhapus — pola insiden loss lama #14–#50). Bukan dari agen mana pun di job ini. Koordinator TIDAK memeriksa/memperbaiki MEMORY.md (larangan tulis) — mohon Abel periksa apakah ini loss baru yang butuh pemulihan hook.

*— Koordinator f7e107c2, 4 Des 2026 ~08:50 WIB. Vonis: NO-GO (Gemini NO + DeepSeek TERTAHAN + G1/G4 rehearsal GAGAL + G6 tidak dapat lolos). Perintah Naufal yang dipatuhi: "gas" 07:46 WIB; GLM-5.3 dilibatkan di tiap detail (teks); Muse-simulated SEMENTARA bila 529 dengan kriteria sama persis dan dilabeli; model tidak diubah.*
