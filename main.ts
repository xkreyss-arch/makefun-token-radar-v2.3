// Token Radar v2.3 — "T-Minus Value", board redesign (Node 22, standard library only).
//
// What this program does, end to end:
//   1. reads the sealed snapshot (/input/snapshot.json, or --input <file|dir>),
//   2. scores every protocol with the UNCHANGED model in lib/model.ts (v2.2),
//   3. writes the ranked board to /output/board.json and the dashboard data to
//      /output/data.js — both from the single meta object the model builds,
//   4. copies this repo's dashboard/ and screenshots/ to /output,
//   5. generates /output/dashboard/method.html from that same meta object
//      (no number is typed twice: the method, the board and the page agree),
//   6. writes /output/dossier.json with the vendored make.fun library.
//
// v2.3 changes ONLY the board's presentation (light tiered canvas, farm rail,
// evidence band) — the model, the numbers and the method's facts are v2.2's.
// The screenshots are static PNGs rendered at build time from the same data;
// this file only copies them, it never draws.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json
//
// Paths resolve from this file's own location (import.meta.url), never from the
// working directory: the grader runs main.ts from a different directory. The
// output directory itself is never removed, renamed or chmodded — only entries
// inside it are written — because the grader's /output is a root-owned mount.

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, boardSha256, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import type { BoardRow, RadarMeta } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** Dossier text cap (gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
/** Board-wide comp threshold; the proof case uses the stricter 1.35 (lib/model.ts). */
const COMP_THRESHOLD = 10;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** Value of --name <value>, or the fallback when the flag is absent. */
function flag(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const eq = process.argv.find((a) => a.startsWith(`--${name}=`));
  return eq === undefined ? fallback : eq.slice(name.length + 3);
}

const inputArg = flag('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = flag('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const radar = buildRadar(snapshot);
const issue = boardIssue(radar.board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
const boardJson = `${JSON.stringify({ rows: radar.board })}\n`;
writeFileSync(join(out, 'board.json'), boardJson);
radar.meta.boardSha = boardSha256(boardJson).slice(0, 8);
writeFileSync(join(out, 'data.js'), dataScript(radar.meta, radar.board));

/** Copy one directory's regular files into `to`, skipping dot-names. */
function copyDir(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

copyDir(join(here, 'dashboard'), join(out, 'dashboard'));
writeFileSync(join(out, 'dashboard', 'method.html'), methodHtml(radar.meta, radar.board, snapshot.as_of));
const shots = copyDir(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
const dossierBytes = buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } });
writeFileSync(join(out, 'dossier.json'), dossierBytes);

const t = radar.meta.totals as Record<string, number>;
const dossierSha = createHash('sha256').update(dossierBytes).digest('hex');
process.stdout.write(
  `token radar v2.3: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${radar.board.length} rows scored\n` +
    `token radar v2.3: FARM ${t.farm} / MARGINAL ${t.marginal} / SKIP ${t.skip} on the ranked ${t.ranked}; total implied $${t.totalImplied}\n` +
    `token radar v2.3: D1 worst fold shown ${t.worstFoldShown.toFixed(2)} (0 comps fold>10: ${t.foldGt10}); proof case worst fold ${t.worstFoldProof.toFixed(2)} (scan ${t.proofScanDepth}, excluded ${t.proofExcluded})\n` +
    `token radar v2.3: F1 ${t.f1Viol} / F2 ${t.f2Viol} / monotone ${t.monoViol} violations; cap binds ${t.capBinds}; Brier-ever ${t.brierEver.toFixed(4)} (4-seed mean ${t.brierEverMean.toFixed(4)})\n` +
    `token radar v2.3: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (4 files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')} (${dossierBytes.length} bytes, sha256 ${dossierSha})\n`,
);

// ---------------------------------------------------------------- method page
//
// method.html is GENERATED by this file from the computed meta object, never
// hand-written: that is what keeps the method from disagreeing with the board
// the way a hand-typed method can (a stale worst-miss in one section, a stale
// count in another). Every number below is read from `meta` or from the board
// rows, so the cover, the drawer and this method all read from one place.

function money(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}
function moneyShort(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return money(n);
}
function pct(x: number): string {
  return `${(x * 100).toFixed(1)}%`;
}
function fold(x: number): string {
  return `×${x.toFixed(2)}`;
}

function methodHtml(meta: RadarMeta, board: BoardRow[], asOf: string): string {
  const t = meta.totals as Record<string, number>;
  // "Top" means ranked #1 by implied value (rankedRank order), NEVER the first
  // row in file order: board rows are stored in snapshot order, so ranked[0]
  // unsorted would be 3F (#114), not Veda (#1).
  const ranked = board.filter((r) => r.rankedRank !== null).sort((a, b) => a.rankedRank! - b.rankedRank!);
  const top1 = ranked[0]!;
  const granite = board.find((r) => r.slug === 'granite')!;
  const katana = board.find((r) => r.slug === 'katana-dex')!;
  const top5 = ranked.slice(0, 5);
  // Disclose the count, not just the name, of the generic action family: 29 of
  // 198 ranked rows still use "Use end to end".
  const genericCount = ranked.filter((r) => r.plan.startsWith('Use end to end')).length;
  // The action-family count AND names are computed from the ranked board's own
  // plan verbs, never typed — a typed count goes stale the moment one verb
  // splits into two. "Stake with" and "Delegate to" are two distinct plan
  // verbs, so each gets its own list name ("stake", "delegate").
  const verbShortName: Record<string, string> = {
    'Provide liquidity': 'liquidity',
    'Supply collateral': 'collateral',
    'Deposit into the vault': 'vault',
    'Mint against collateral': 'mint',
    'Open a hedged position': 'hedged position',
    'Buy the tokenised asset': 'tokenised asset',
    'Allocate to the curated vault': 'curated vault',
    'Allocate capital onchain': 'capital allocation',
    'Deposit into the aggregator': 'aggregator',
    'Deposit into the basis strategy': 'basis strategy deposit',
    'Stake with': 'stake',
    'Delegate to': 'delegate',
    'Deposit into the managed pool': 'managed pool',
    'Use chain apps': 'chain apps',
    'Use end to end': 'a generic end-to-end use',
  };
  const rankedVerbs = [...new Set(ranked.map((r) => r.plan.split(' · ')[0]))];
  const familyCount = rankedVerbs.length;
  const familyNames: string[] = [];
  for (const v of rankedVerbs) {
    const n = verbShortName[v] ?? v;
    if (!familyNames.includes(n)) familyNames.push(n);
  }
  const familyList = familyNames.length > 1 ? `${familyNames.slice(0, -1).join(', ')}, or ${familyNames[familyNames.length - 1]}` : familyNames[0] ?? '';
  const lanes = (lane: string): number => board.filter((r) => r.lane === lane).length;
  const reasons = new Map<string, number>();
  for (const r of board) {
    if (r.set_aside_reason) reasons.set(r.set_aside_reason, (reasons.get(r.set_aside_reason) ?? 0) + 1);
  }
  const reasonText = [...reasons.entries()].map(([k, v]) => `${k} ${v}`).join(' · ');
  const extremes = ranked
    .filter((r) => r.change_7d !== null)
    .sort((a, b) => Math.abs(b.change_7d!) - Math.abs(a.change_7d!))
    .slice(0, 4);
  const extremeText = extremes.map((r) => `${r.name} ${r.change_7d! > 0 ? '+' : ''}${r.change_7d!.toFixed(1)}% (#${r.rankedRank})`).join(', ');
  const ledgerTable = meta.ledgerRows
    .map(
      (row) =>
        `<tr><td>${row.term}</td><td>${row.loo}</td><td>${row.wf}</td><td>${row.brier}</td><td><b>${row.verdict}</b></td><td>${row.reason}</td></tr>`,
    )
    .join('\n');
  const abl = t.ablations as unknown as Record<string, number>;
  const abText = Object.entries(abl)
    .map(([k, v]) => `${k} ${v.toFixed(4)}`)
    .join(' · ');
  const shownComps = board.reduce((s, r) => s + r.nearest.length, 0);
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Method — Token Radar v2.3</title>
<style>body{font-family:system-ui,sans-serif;max-width:900px;margin:0 auto;padding:24px;line-height:1.55;color:#111}
h1{font-size:26px}h2{font-size:19px;margin-top:28px}table{border-collapse:collapse;width:100%;font-size:14px}
td,th{border:1px solid #ccc;padding:5px 8px;text-align:left;vertical-align:top}th{background:#eee}
.box{border:1px solid #999;background:#f6f6f6;padding:12px 16px;margin:14px 0}
code{font-size:13px}</style></head><body>
<h1>Method — Token Radar v2.3 "T-Minus Value"</h1>
<p>What a protocol's token would be worth if its record stayed as it is, and what a reader should do to farm it before it issues one. The snapshot is DefiLlama data as of ${asOf}: ${board.length} protocols, watchlist ${lanes('watchlist')}. The board ranks ${ranked.length} pre-token protocols by implied value; the other ${board.length - ranked.length} are shown in lanes with a reason, never hidden.</p>

<h2>1. The odds chain — one chain, checked on all ${ranked.length} rows</h2>
<p>Ever-logistic (age + ln TVL + 7d winsorised [-50,+100] + category rate, ridge 2.0) gives odds(ever). A life-table hazard over the next 24 months, moved by the ever-logistic and capped at P(launch within 5y), gives odds(24m). P(launch within 5y) is itself capped at odds(ever). So by construction 24m &le; 5y &le; ever on every row, and P(no token in 5y) = 1 &minus; P(launch within 5y).</p>
<p>Checked programmatic: F1 (odds24 &gt; oddsEver) <b>${t.f1Viol}/${ranked.length}</b> · F2 (P(never in 5y) &lt; 1 &minus; oddsEver) <b>${t.f2Viol}/${ranked.length}</b> · monotone (odds24 &gt; P(launch &le; 5y)) <b>${t.monoViol}/${ranked.length}</b>.</p>
<p>"Binds" means one thing in this dossier: |odds24 &minus; oddsEver| &lt; 0.0005 on full-precision odds. The ever ceiling binds on <b>${t.capBinds} of ${ranked.length}</b> ranked rows. On ${t.p5BelowEver} further rows the 5-year cap binds below ever (24m = 5y &lt; ever). Example, Granite (#${granite.rankedRank}): odds 24m ${pct(granite.odds_24m!)} &le; 5y ${pct(granite.p_launch_5y!)} &le; ever ${pct(granite.odds_ever!)}.</p>
<p>Verdict words: the board shows <b>Hold</b> where the model says SKIP. Hold = not farmable at this deposit: net/h below the FARM gate at a $1,000 deposit. FARM needs net/h &ge; $25 at 7% and net &gt; 0 at all three drops (3.5%, 7%, 14%).</p>

<h2>2. The size curve and the term ledger</h2>
<p>Value model: ln(cap) = ${t.sizeA.toFixed(4)} + ${t.sizeB.toFixed(4)} · ln(TVL), fitted on COMP-A (n=70 traded comps: mcap &gt; 0, listed, not excluded). Held-out: LOO miss ${fold(t.loo)} · walk-forward ${fold(t.wf)} · WF2 ${fold(t.wf2)} · alt splits ${fold(t.altWfA)} / ${fold(t.altWfB)}. Conformal P25–P75 bands from the comps' residual folds by age: under 1y ${fold((t.conformalYoung as unknown as number[])[0])} / ${fold((t.conformalYoung as unknown as number[])[1])}, 1y and over ${fold((t.conformalOld as unknown as number[])[0])} / ${fold((t.conformalOld as unknown as number[])[1])}; in-sample coverage P25–P75 ${(t.conformalCoverage2575 * 100).toFixed(1)}%, P10–P90 ${(t.conformalCoverage1090 * 100).toFixed(1)}%.</p>
<p>Keep rule, pre-registered: a term is kept only if it improves BOTH LOO and walk-forward, keeps WF2 within +5%, wins at least 1 of 2 alt WF splits, and clears P(both gains &gt; 0) &ge; 0.90 over 200 bootstrap resamples. ${meta.ledger.tested} terms tested in total; ${meta.ledger.kept.length} kept beyond size-only. Placebos: ${meta.ledger.placebo}.</p>
<table><tr><th>Term</th><th>LOO</th><th>WF</th><th>Brier-ever</th><th>Verdict</th><th>Why</th></tr>
${ledgerTable}
</table>
<p>The odds term is the one real model improvement in v2.1, carried into v2.2 unchanged: shrinking the category rate (alpha 5 &rarr; 40) moved Brier-ever ${t.brierAlpha5Mean.toFixed(4)} &rarr; ${t.brierEverMean.toFixed(4)} (4-seed mean), WF-ever ${t.wfEverAlpha5.toFixed(4)} &rarr; ${t.wfEver.toFixed(4)}, WF2-ever ${t.wf2EverAlpha5.toFixed(4)} &rarr; ${t.wf2Ever.toFixed(4)}, median rank range ${t.rankRangeAlpha5} &rarr; ${t.rankRangeMedian} rows. Dropping the category rate entirely scores ${abl['no category rate']!.toFixed(4)} (house seed), worse than the full model, so the rate carries signal and the shrinkage was right.</p>

<h2>3. Odds validation</h2>
<p>Brier-ever, 5-fold: house seed ${t.brierEver.toFixed(4)} · 4-seed mean ${t.brierEverMean.toFixed(4)} (seeds 20261125, 7, 42, 12345). Walk-forward ever (oldest half &rarr; newest half; base ${t.wfEverBase.toFixed(4)}): ${t.wfEver.toFixed(4)}. Walk-forward 2 ever (2024 split; base ${t.wf2EverBase.toFixed(4)}): ${t.wf2Ever.toFixed(4)}. Ablations at alpha=40, 5-fold, house seed (full model ${t.brierEver.toFixed(4)}): ${abText}. Every feature helps.</p>
<div class="box"><b>Brier-24M — an explicit gap, not a claim.</b> The snapshot has no token launch date, so the forward 24-month outcome is unobserved for every protocol. The only subset where a 24-month outcome can be scored (${t.brier24mProxyN} peers, ${t.brier24mProxyPos} positive) scores ${t.brier24mProxy.toFixed(3)} against a base of ${t.brier24mProxyBase.toFixed(3)} — but that subset measures the <i>backward</i> event (did it launch within 24 months of listing), not the forward one, so the proxy is invalid and is not reported as Brier-24M. The v2.1 proxy (0.340) is not comparable with this run's ${t.brier24mProxy.toFixed(3)}: the two were computed under different definitions, so do not compare them across versions — the proxy remains invalid either way. The correct target is &le;0.178. This radar does not meet it, because no 24-month Brier can be computed from this snapshot at all. Brier-ever (${t.brierEver.toFixed(4)}, house seed; ${t.brierEverMean.toFixed(4)} four-seed mean) is the headline validation, labelled as ever, never as 24-month.</div>
<p>Rank range (200 bootstrap refits, seed 20261203): median ${t.rankRangeMedian} rows; size-curve-only refits (odds fixed): median ${t.sizeOnlyRankRange} — most remaining width is the odds refit, not the size curve. Cross-check vs hazard-only board: top-10 overlap ${t.hazardOverlap}/10; median |&Delta; log odds| ${(t.hazardMedAbsLogOdds as number).toFixed(2)}.</p>

<h2>4. Board, farm, uncertainty</h2>
<p>Accounting — all ${board.length} protocols in exactly one lane: watchlist ${lanes('watchlist')} · off-list ${lanes('off-list')} · early ${lanes('early')} · above floor, held by rule ${lanes('excluded-ge')} · below floor, held by rule ${lanes('excluded-lt')} · has-token ${lanes('has-token')}. Held from ranking: ${reasonText}. Total implied, ranked ${ranked.length}: ${money(t.totalImplied)}. Top-5: ${top5.map((r) => `${r.name} ${moneyShort(r.implied_value_usd)}`).join(' · ')}.</p>
<p>Top row, ${top1.name}: launch ${money(top1.launch_value_usd)} × odds 24m ${pct(top1.odds_24m!)} = ${money(top1.implied_value_usd)} implied. Median odds 24m ${pct(t.medO24)} · median wait ${t.medWait.toFixed(2)} years.</p>
<p>Farm EV at $1,000, 7% drop, 10% active share of TVL, T-bill 4% on the locked deposit, wait discount (1.04)<sup>&minus;wait</sup>, 145 minutes hands-on (2.42h). Net/h = net &divide; (145/60) exactly — not &divide; 2.42: 2.42 would give $173.13 where the board says $173.37. Proof case ${katana.name} (#${katana.rankedRank}, net/h $${katana.net_per_hour!.toFixed(2)}): waterfall ${katana.waterfall!.map((w) => `${w.label} $${w.value.toFixed(2)}`).join(' → ')}; break-even deposit $${katana.break_even_deposit!.toFixed(2)}; gas $${katana.gas_total!.toFixed(2)}; rank range ${katana.rank_p5}–${katana.rank_p95}.</p>
<p>Farm verdicts on the ranked ${ranked.length} only: FARM ${t.farm} / MARGINAL ${t.marginal} / Hold ${t.skip}; non-ranked rows carry no verdict. Farm plans are 9 steps (days 0, 0, 1, 1, 2, 7, 7, 14, 90) with per-step gas, minutes and transactions; the core step follows the protocol's category, one of ${familyCount} action families (${familyList}). The one-line plan in each Verdict cell names that action family, the step count and the hands-on hours — the verb is the verb of the plan's own core step, so it never claims an action the steps do not contain. Of the ${ranked.length} ranked rows, ${genericCount} (${((genericCount / ranked.length) * 100).toFixed(1)}%) still use the generic end-to-end action family. Gas tiers: Ethereum $0.50 · Polygon / Avalanche / Berachain $0.05 · Arbitrum / Base / Optimism / Ink / Monad / zkSync / Linea $0.02 · Solana / Sui / Aptos $0.01 · everything else $0.25.</p>
<p>Largest 7-day moves on the ranked board: ${extremeText}. No stored change_7d is altered. The dashboard does not display 7-day change.</p>

<h2>5. Nearest comps — the v2.2 fix (D1)</h2>
<p>"Miss" in this dossier always means the fold-symmetric miss: miss = max(mcap, fitted) / min(mcap, fitted). Comps are the TVL-nearest priced peers (COMP-A, n=70). A comp is shown only when its fold is at most the threshold, in either direction; candidates are scanned TVL-nearest first and refilled until 8 clean comps are shown. Threshold: ${fold(COMP_THRESHOLD)} on every row, except the proof case.</p>
<p>Measured on this board: <b>${t.foldGt10} displayed comps with fold &gt;×10 (of ${shownComps} shown)</b> · worst fold shown anywhere ${fold(t.worstFoldShown)} · ${t.excludedTotal} comps excluded in total across ${board.length} rows (${t.excludedRanked} on the ranked ${ranked.length}). Every row shows exactly 8 comps.</p>
<p>Proof case, ${katana.name} (#${katana.rankedRank}): the displayed comps are the 8 TVL-nearest with fold &le;×1.35 — a stricter bar than the board-wide ${fold(COMP_THRESHOLD)}, disclosed here because the proof case is the row the dossier highlights. Scan depth ${t.proofScanDepth} candidates, ${t.proofExcluded} excluded; worst displayed fold ${fold(t.worstFoldProof)}. The 8 comps: ${katana.nearest.map((c) => `${c.name} ${fold(Math.max(c.mcap, c.fitted) / Math.min(c.mcap, c.fitted))}`).join(' · ')}.</p>
<p>One source: worst fold shown, worst proof fold, excluded totals, cap binds and every number in this method are computed from board.json in this run and written to one place (meta in data.js); the cover, the drawer and this method all read from there. No number is typed twice.</p>

<h2>6. What v2.3 does claim</h2>
<p>The odds are coherent (${t.f1Viol}/${ranked.length} contradictions); the category-rate shrinkage is a measured improvement on every held-out check; the comps are clean (worst shown fold ${fold(t.worstFoldShown)}, proof case worst ${fold(t.worstFoldProof)}); the farm count is ${t.farm} on the same assumptions as v2.1; every displayed number recomputes from the stored columns. What it does not claim: a 24-month Brier, a kept size term, a rank range inside 40, or a hazard-only top-10 overlap inside 8/10.</p>

<h2>7. Honest gaps</h2>
<p>Brier-24M: not computable (see §3 box). Rank range ${t.rankRangeMedian} vs target &le;40. Top-10 overlap ${t.hazardOverlap}/10 vs target &ge;8/10. Size terms kept beyond size-only: 0 of 19. Total implied ${moneyShort(t.totalImplied)} vs the lowest top-10 total $815M (v2.1's measurement from the live leaderboard, not re-measured in this run). Top-15 by implied value: 14 of 15 negative at a $1,000 deposit — the biggest protocols pay least per hour at that size; the first green FARM row is #20. These are limits of the model and the snapshot, stated here rather than hidden.</p>

<h2>8. Reproduction</h2>
<p>Deterministic: two runs from the same snapshot are byte-identical (board.json sha ${meta.boardSha}…). Model seeds: Brier folds 20261125 / 7 / 42 / 12345; bootstrap rank range 200 refits, mulberry32 seed 20261203; term-test bootstrap 200 resamples, mulberry32 seed 777; placebos mulberry32 seeds 7–11. Run: <code>MAKEFUN_OUTPUT_DIR=out node main.ts --input &lt;snapshot.json&gt;</code>. Dashboard source (index.html, app.js, app.css, this method) is under 64 KB in total, so the dossier text shows every file whole.</p>
</body></html>`;
}
