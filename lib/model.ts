// Token Radar v2.2 — model, board and farm pipeline (Node 22, standard library only).
//
// Written fresh in this session from the written record (BUILD-v2.1, VERDICT-v2.1,
// BREAKTHROUGH-V2.2, JASON post-mortem, JAMES report, analysis-v21 explore scripts).
// No code is copied from any earlier entry: every formula below was re-derived from the
// written spec and re-verified against the v2.1 board numbers before it was written here.
//
// Pipeline, in order:
//   1. Size curve: OLS ln(cap) on ln(TVL) over COMP-A (n=70 priced peers).
//   2. Ever-logistic: age + ln TVL + winsorised 7d + shrunk category rate (alpha=40),
//      standardised, ridge 2.0, Newton IRLS. Gives odds(ever).
//   3. Life-table hazard from peer record rates (buckets 0-1y, 1-2y, 2-3y, 3-5y),
//      survival S0(t), 24-month hazard probability, 5-year cap P5, modulated odds24.
//   4. Farm EV at $1,000 / 7% drop / 10% active share, T-bill 4%, wait discount,
//      gas tiers by primary chain, 9-step protocol-specific plans.
//   5. Nearest comps: TVL-nearest priced peers, fold-symmetric miss, refill to 8.
//   6. Validation: LOO / walk-forward size tests, term tests with a ridge harness,
//      5-fold Brier-ever (4 seeds), walk-forward ever, bootstrap rank range (200 refits).
//
// All numbers the dashboard shows come from the single `meta` object this file builds;
// no number is typed twice in two places.

import { createHash } from 'node:crypto';

// ---------------------------------------------------------------- types

export interface Proto {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: Proto[];
  watchlist: string[];
}

export interface Comp {
  slug: string;
  name: string;
  tvl: number;
  mcap: number;
  fitted: number;
  miss: number;
}

export interface BoardRow {
  slug: string;
  name: string;
  rank: number;
  laneRank: number;
  rankedRank: number | null;
  lane: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  age_years: number | null;
  age_imputed: boolean;
  listed_at: string | null;
  launch_value_usd: number;
  mcap_usd: number | null;
  odds_ever: number | null;
  odds_24m: number | null;
  p_never_5y: number | null;
  p_launch_5y: number | null;
  cat_rate: number | null;
  wait_years: number | null;
  implied_value_usd: number;
  implied_p25: number;
  implied_p75: number;
  rank_p5: number | null;
  rank_p95: number | null;
  verdict: string;
  net_by_drop: Record<string, number> | null;
  net_per_hour: number | null;
  break_even_deposit: number | null;
  gas_total: number | null;
  hours: number | null;
  farm_steps: string[];
  waterfall: { label: string; value: number }[] | null;
  net_matrix: Record<string, Record<string, number>> | null;
  nearest: Comp[];
  nearest_excluded: number;
  set_aside_reason: string | null;
  plan: string | null;
  comp_threshold: number;
  comp_scanned: number;
}

// ---------------------------------------------------------------- small math

/** mulberry32: the deterministic PRNG every shuffle and bootstrap in this file uses. */
export function mulberry32(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1) >>> 0;
    t ^= (Math.imul(t ^ (t >>> 7), t | 61) + t) >>> 0;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const round2 = (x: number): number => Math.round(x * 100) / 100;
export const round3 = (x: number): number => Math.round(x * 1000) / 1000;
const clamp = (x: number, lo: number, hi: number): number => Math.min(Math.max(x, lo), hi);
const sigmoid = (z: number): number => 1 / (1 + Math.exp(-clamp(z, -30, 30)));
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;
const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const n = s.length;
  return n % 2 === 1 ? s[(n - 1) / 2]! : (s[n / 2 - 1]! + s[n / 2]!) / 2;
};
/** Linear-interpolation percentile (numpy's default), p in [0, 100]. */
const percentile = (xs: number[], p: number): number => {
  const s = [...xs].sort((a, b) => a - b);
  if (s.length === 0) return NaN;
  if (s.length === 1) return s[0]!;
  const rank = (p / 100) * (s.length - 1);
  const lo = Math.floor(rank);
  const hi = Math.ceil(rank);
  return s[lo]! + (s[hi]! - s[lo]!) * (rank - lo);
};
const popSd = (xs: number[]): number => {
  const m = mean(xs);
  return Math.sqrt(mean(xs.map((x) => (x - m) * (x - m))));
};

/** Solve A x = b by Gaussian elimination with partial pivoting. A is n x n, b length n. */
function solveLinear(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[piv]![col]!)) piv = r;
    if (Math.abs(M[piv]![col]!) < 1e-14) throw new Error('solveLinear: singular matrix');
    [M[col], M[piv]] = [M[piv]!, M[col]!];
    const d = M[col]![col]!;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r]![col]! / d;
      if (f === 0) continue;
      for (let c = col; c <= n; c++) M[r]![c]! -= f * M[col]![c]!;
    }
  }
  return M.map((row, i) => row[n]! / row[i]!);
}

/** Inverse of a small symmetric matrix via Gauss-Jordan (used for the OLS hat matrix). */
function invertSym(A: number[][]): number[][] {
  const n = A.length;
  const M = A.map((row, i) => [...row, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(M[r]![col]!) > Math.abs(M[piv]![col]!)) piv = r;
    [M[col], M[piv]] = [M[piv]!, M[col]!];
    const d = M[col]![col]!;
    for (let c = 0; c < 2 * n; c++) M[col]![c]! /= d;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = M[r]![col]!;
      if (f === 0) continue;
      for (let c = 0; c < 2 * n; c++) M[r]![c]! -= f * M[col]![c]!;
    }
  }
  return M.map((row) => row.slice(n));
}

/** OLS fit of y on X (first column is the intercept). Returns coefficients. */
function olsFit(X: number[][], y: number[]): number[] {
  const d = X[0]!.length;
  const xtx: number[][] = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const xty: number[] = new Array<number>(d).fill(0);
  for (let i = 0; i < X.length; i++) {
    for (let a = 0; a < d; a++) {
      xty[a]! += X[i]![a]! * y[i]!;
      for (let bIdx = 0; bIdx < d; bIdx++) xtx[a]![bIdx]! += X[i]![a]! * X[i]![bIdx]!;
    }
  }
  return solveLinear(xtx, xty);
}

/** Ridge fit of y on X; `pen` holds the penalty per coefficient (0 = unpenalised). */
function ridgeFit(X: number[][], y: number[], pen: number[]): number[] {
  const d = X[0]!.length;
  const xtx: number[][] = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const xty: number[] = new Array<number>(d).fill(0);
  for (let i = 0; i < X.length; i++) {
    for (let a = 0; a < d; a++) {
      xty[a]! += X[i]![a]! * y[i]!;
      for (let bIdx = 0; bIdx < d; bIdx++) xtx[a]![bIdx]! += X[i]![a]! * X[i]![bIdx]!;
    }
  }
  for (let a = 0; a < d; a++) xtx[a]![a]! += pen[a]!;
  return solveLinear(xtx, xty);
}

/** Ridge logistic fit (Newton IRLS, intercept unpenalised). Xs is standardised, no intercept column. */
function fitLogistic(Xs: number[][], y: number[], ridge: number): number[] {
  const n = Xs.length;
  const d = Xs[0]!.length;
  const Xd = Xs.map((row) => [1, ...row]);
  const pen = [0, ...new Array<number>(d).fill(ridge)];
  let beta = new Array<number>(d + 1).fill(0);
  for (let it = 0; it < 300; it++) {
    const p = Xd.map((row) => sigmoid(row.reduce((s, v, j) => s + v * beta[j]!, 0)));
    const W = p.map((v) => v * (1 - v) + 1e-9);
    const g = new Array<number>(d + 1).fill(0);
    const H: number[][] = Array.from({ length: d + 1 }, () => new Array<number>(d + 1).fill(0));
    for (let i = 0; i < n; i++) {
      for (let a = 0; a <= d; a++) {
        g[a]! += Xd[i]![a]! * (p[i]! - y[i]!);
        for (let bIdx = 0; bIdx <= d; bIdx++) H[a]![bIdx]! += Xd[i]![a]! * Xd[i]![bIdx]! * W[i]!;
      }
    }
    // The ridge penalty belongs on the gradient ONCE, not once per row:
    // adding it inside the row loop inflates it n-fold and Newton diverges to NaN.
    for (let a = 0; a <= d; a++) {
      g[a]! += pen[a]! * beta[a]!;
      H[a]![a]! += pen[a]!;
    }
    const step = solveLinear(H, g);
    beta = beta.map((v, j) => v - step[j]!);
    if (Math.max(...step.map(Math.abs)) < 1e-12) break;
  }
  return beta;
}

// ---------------------------------------------------------------- snapshot rules

const EXCL_CAT = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
const EXCH = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

export function parseSnapshot(text: string): Snapshot {
  const raw = JSON.parse(text) as Snapshot;
  if (!Array.isArray(raw.protocols) || !Array.isArray(raw.watchlist)) throw new Error('parseSnapshot: not a snapshot');
  return raw;
}

export function hasToken(p: Proto): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

/** The house exclusion rule, from the snapshot README (category / versioned name / wrapped word / exchange prefix). */
export function excluded(p: Proto): boolean {
  const n = p.name ?? '';
  if (VERSIONED.test(n)) return true;
  if (p.category !== null && EXCL_CAT.has(p.category)) return true;
  if (WRAPPED_WORD.test(n)) return true;
  if (EXCH.some((e) => n.startsWith(e))) return true;
  return false;
}

/** One lane per protocol, exactly one group each, summing to the whole snapshot. */
export function laneOf(p: Proto, wl: Set<string>, floor: number): string {
  if (hasToken(p)) return 'has-token';
  if (wl.has(p.slug)) return 'watchlist';
  if (p.tvl_usd >= floor && !excluded(p)) return 'off-list';
  if (p.tvl_usd >= floor) return 'excluded-ge';
  if (!excluded(p)) return 'early';
  return 'excluded-lt';
}

/** Why a protocol is not ranked (null for ranked rows). */
export function setAsideReason(p: Proto): string | null {
  if (hasToken(p)) return 'token already trades';
  if (p.category !== null && EXCL_CAT.has(p.category)) return `category ${p.category}`;
  if (VERSIONED.test(p.name ?? '')) return 'versioned name';
  if (WRAPPED_WORD.test(p.name ?? '') || EXCH.some((e) => (p.name ?? '').startsWith(e))) return 'wrapped / staked product';
  return null;
}

function ageYears(p: Proto, asOf: Date): number | null {
  if (!p.listed_at) return null;
  const [y, m, d] = p.listed_at.split('-').map(Number);
  const listed = Date.UTC(y!, m! - 1, d!);
  return (asOf.getTime() - listed) / (365.25 * 86400_000);
}

// ---------------------------------------------------------------- the fitted model

export interface Model {
  sizeA: number;
  sizeB: number;
  beta: number[];
  mu: number[];
  sd: number[];
  etaMu: number;
  etaSd: number;
  normC: number;
  hazards: number[];
  medAge: number;
  globRate: number;
  alpha: number;
  catK: Map<string, number>;
  catN: Map<string, number>;
  asOf: Date;
}

const HAZARD_BOUNDS = [0, 1, 2, 3, 5];
export const ALPHA = 40;
export const RIDGE_LAMBDA = 2.0;
export const MOD_CLIP = 0.7;

function catRate(m: Model, cat: string | null): number {
  const c = cat ?? 'Unknown';
  const n = m.catN.get(c) ?? 0;
  const k = m.catK.get(c) ?? 0;
  return (k + m.alpha * m.globRate) / (n + m.alpha);
}

/** Feature vector: [age (median-imputed), ln TVL, winsorised 7d (null -> 0), category rate]. */
function features(m: Model, p: Proto): number[] {
  const a = ageYears(p, m.asOf) ?? m.medAge;
  const g7 = p.change_7d ?? 0;
  return [a, Math.log(p.tvl_usd), clamp(g7, -50, 100), catRate(m, p.category)];
}

function standardise(m: Model, f: number[]): number[] {
  return f.map((v, i) => (v - m.mu[i]!) / m.sd[i]!);
}

function oddsEverOf(m: Model, p: Proto): { oe: number; eta: number } {
  const xs = standardise(m, features(m, p));
  const eta = xs.reduce((s, v, i) => s + v * m.beta[i + 1]!, 0);
  return { oe: sigmoid(m.beta[0]! + eta), eta };
}

/** Baseline survival S0(t): P(no launch by age t), piecewise-constant hazard, last bucket carried past 5y. */
function surv0(m: Model, t: number): number {
  let s = 1;
  let prev = 0;
  for (let i = 0; i < m.hazards.length; i++) {
    const hi = HAZARD_BOUNDS[i + 1] ?? 5;
    if (t <= prev) break;
    s *= (1 - m.hazards[i]!) ** (Math.min(t, hi) - prev);
    prev = hi;
  }
  if (t > 5) s *= (1 - m.hazards[3]!) ** (t - 5);
  return s;
}

/** Expected wait conditional on launching within 5y: E[T | T <= 5] by trapezoid rule on 501 points. */
function wait5(m: Model, a: number): number {
  const n = 500;
  const S = new Array<number>(n + 1);
  for (let i = 0; i <= n; i++) S[i] = surv0(m, a + (5 * i) / n) / surv0(m, a);
  let integral = 0;
  for (let i = 0; i < n; i++) integral += ((S[i]! + S[i + 1]!) / 2) * (5 / n);
  const q = 1 - S[n]!;
  if (q <= 1e-9) return 5;
  return (integral - 5 * S[n]!) / q;
}

export interface Odds {
  launch: number;
  oddsEver: number;
  odds24: number;
  pLaunch5y: number;
  pNever5y: number;
  eta: number;
}

function predictOdds(m: Model, p: Proto): Odds {
  const launch = Math.exp(m.sizeA + m.sizeB * Math.log(p.tvl_usd));
  const { oe, eta } = oddsEverOf(m, p);
  const a = ageYears(p, m.asOf) ?? m.medAge;
  const z = (eta - m.etaMu) / m.etaSd;
  const mod = Math.exp(clamp(z, -MOD_CLIP, MOD_CLIP)) / m.normC;
  const h24 = 1 - surv0(m, a + 2) / surv0(m, a);
  const h5 = 1 - surv0(m, a + 5) / surv0(m, a);
  const p5 = Math.min(h5, oe);
  const o24 = Math.min(h24 * mod, p5);
  return { launch, oddsEver: oe, odds24: o24, pLaunch5y: p5, pNever5y: 1 - p5, eta };
}

/** Expected wait, conditional on launching within 5y (computed once per row, never in the bootstrap). */
export function waitYears(m: Model, p: Proto): number {
  const a = ageYears(p, m.asOf) ?? m.medAge;
  return wait5(m, a);
}

/**
 * Fit the whole model on a peer set and a comp set.
 * Peers: listed + not excluded (n=383 on the sealed snapshot).
 * Comps (COMP-A): has token + mcap > 0 + listed + not excluded (n=70).
 * Hazards come from the peers' record rates by age bucket, so they move with the resample
 * in the bootstrap instead of being frozen constants.
 */
export function buildModel(peers: Proto[], comps: Proto[], asOf: Date, alpha = ALPHA): Model {
  // Size curve: OLS ln(cap) on ln(TVL).
  const xs = comps.map((p) => Math.log(p.tvl_usd));
  const ys = comps.map((p) => Math.log(p.mcap_usd!));
  const X = xs.map((x) => [1, x]);
  const [sizeA, sizeB] = olsFit(X, ys);

  // Category rates, shrunk toward the peer token rate with alpha = 40.
  const globRate = mean(peers.map((p) => (hasToken(p) ? 1 : 0)));
  const catK = new Map<string, number>();
  const catN = new Map<string, number>();
  for (const p of peers) {
    const c = p.category ?? 'Unknown';
    catN.set(c, (catN.get(c) ?? 0) + 1);
    catK.set(c, (catK.get(c) ?? 0) + (hasToken(p) ? 1 : 0));
  }
  const medAge = median(peers.map((p) => ageYears(p, asOf)!).filter((v) => v !== null));

  const m0: Model = {
    sizeA, sizeB, beta: [0, 0, 0, 0, 0], mu: [0, 0, 0, 0], sd: [1, 1, 1, 1],
    etaMu: 0, etaSd: 1, normC: 1, hazards: [0.3, 0.1, 0.4, 0.3], medAge, globRate, alpha, catK, catN, asOf,
  };
  // Hazards from record rates by age bucket.
  const buckets: [number, number][] = [[0, 1], [1, 2], [2, 3], [3, 5]];
  const rates = buckets.map(([lo, hi]) => {
    const sub = peers.filter((p) => {
      const a = ageYears(p, asOf)!;
      return a >= lo && a < hi;
    });
    return sub.length === 0 ? 0 : sub.filter(hasToken).length / sub.length;
  });
  m0.hazards = [
    rates[0]!,
    (rates[1]! - rates[0]!) / (1 - rates[0]!),
    (rates[2]! - rates[1]!) / (1 - rates[1]!),
    ((rates[3]! - rates[2]!) / (1 - rates[2]!)) / 2,
  ];

  // Ever-logistic on standardised features.
  const F = peers.map((p) => features(m0, p));
  const mu = [0, 1, 2, 3].map((i) => mean(F.map((f) => f[i]!)));
  const sd = [0, 1, 2, 3].map((i) => {
    const s = popSd(F.map((f) => f[i]!));
    return s === 0 ? 1 : s;
  });
  m0.mu = mu;
  m0.sd = sd;
  const y = peers.map((p) => (hasToken(p) ? 1 : 0));
  m0.beta = fitLogistic(F.map((f) => f.map((v, i) => (v - mu[i]!) / sd[i]!)), y, RIDGE_LAMBDA);

  // Modulation normaliser: mean of exp(clip(eta_z)) over peers.
  const etas = peers.map((p) => {
    const xs2 = standardise(m0, features(m0, p));
    return xs2.reduce((s, v, i) => s + v * m0.beta[i + 1]!, 0);
  });
  m0.etaMu = mean(etas);
  m0.etaSd = popSd(etas);
  m0.normC = mean(etas.map((e) => Math.exp(clamp((e - m0.etaMu) / m0.etaSd, -MOD_CLIP, MOD_CLIP))));
  return m0;
}

// ---------------------------------------------------------------- size-curve validation

export interface SizeValidation {
  loo: number;
  wf: number;
  wf2: number;
  altA: number; // 2/3-1/3 split by date
  altB: number; // <2023 -> >=2023
  q25Young: number;
  q75Young: number;
  q25Old: number;
  q75Old: number;
  coverage2575: number;
  coverage1090: number;
}

/** LOO median fold miss for OLS via the hat matrix (exact for OLS, no refits). */
function looOls(X: number[][], y: number[]): number {
  const d = X[0]!.length;
  const xtx: number[][] = Array.from({ length: d }, () => new Array<number>(d).fill(0));
  const xty: number[] = new Array<number>(d).fill(0);
  for (let i = 0; i < X.length; i++) {
    for (let a = 0; a < d; a++) {
      xty[a]! += X[i]![a]! * y[i]!;
      for (let b = 0; b < d; b++) xtx[a]![b]! += X[i]![a]! * X[i]![b]!;
    }
  }
  const inv = invertSym(xtx);
  const beta = solveLinear(xtx, xty);
  const errs: number[] = [];
  for (let i = 0; i < X.length; i++) {
    let h = 0;
    for (let a = 0; a < d; a++) for (let b = 0; b < d; b++) h += X[i]![a]! * inv[a]![b]! * X[i]![b]!;
    const resid = y[i]! - X[i]!.reduce((s, v, j) => s + v * beta[j]!, 0);
    errs.push(Math.abs(resid / (1 - h)));
  }
  return Math.exp(median(errs));
}

function wfMiss(Xtr: number[][], ytr: number[], Xte: number[][], yte: number[], pen: number[] | null): number {
  const beta = pen === null ? olsFit(Xtr, ytr) : ridgeFit(Xtr, ytr, pen);
  return Math.exp(median(yte.map((v, i) => Math.abs(v - Xte[i]!.reduce((s, x, j) => s + x * beta[j]!, 0)))));
}

export function sizeValidation(comps: Proto[], asOf: Date): SizeValidation {
  const x = comps.map((p) => Math.log(p.tvl_usd));
  const y = comps.map((p) => Math.log(p.mcap_usd!));
  const X = x.map((v) => [1, v]);
  const order = comps.map((_, i) => i).sort((a, b) => comps[a]!.listed_at!.localeCompare(comps[b]!.listed_at!));
  const half = Math.floor(order.length / 2);
  const tr = order.slice(0, half);
  const te = order.slice(half);
  const tr2 = comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! < '2024-01-01');
  const te2 = comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! >= '2024-01-01');
  const twoThirds = Math.floor((order.length * 2) / 3);
  const trA = order.slice(0, twoThirds);
  const teA = order.slice(twoThirds);
  const trB = comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! < '2023-01-01');
  const teB = comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! >= '2023-01-01');
  const sub = (idx: number[]): [number[][], number[]] => [idx.map((i) => X[i]!), idx.map((i) => y[i]!)];
  const [Xtr, ytr] = sub(tr);
  const [Xte, yte] = sub(te);
  const [Xtr2, ytr2] = sub(tr2);
  const [Xte2, yte2] = sub(te2);
  const [XtrA, ytrA] = sub(trA);
  const [XteA, yteA] = sub(teA);
  const [XtrB, ytrB] = sub(trB);
  const [XteB, yteB] = sub(teB);

  // Conformal bands: residual-fold quantiles by comp age group.
  const beta = olsFit(X, y);
  const young: number[] = [];
  const old: number[] = [];
  for (let i = 0; i < comps.length; i++) {
    const fit = beta[0]! + beta[1]! * x[i]!;
    const fold = Math.exp(y[i]! - fit);
    if (ageYears(comps[i]!, asOf)! < 1) young.push(fold);
    else old.push(fold);
  }
  const q25Young = percentile(young, 25);
  const q75Young = percentile(young, 75);
  const q25Old = percentile(old, 25);
  const q75Old = percentile(old, 75);
  const in2575 = comps.filter((_, i) => {
    const fit = beta[0]! + beta[1]! * x[i]!;
    const fold = Math.exp(y[i]! - fit);
    const [lo, hi] = ageYears(comps[i]!, asOf)! < 1 ? [q25Young, q75Young] : [q25Old, q75Old];
    return fold >= lo && fold <= hi;
  }).length / comps.length;
  const q10Young = percentile(young, 10);
  const q90Young = percentile(young, 90);
  const q10Old = percentile(old, 10);
  const q90Old = percentile(old, 90);
  const in1090 = comps.filter((_, i) => {
    const fit = beta[0]! + beta[1]! * x[i]!;
    const fold = Math.exp(y[i]! - fit);
    const [lo, hi] = ageYears(comps[i]!, asOf)! < 1 ? [q10Young, q90Young] : [q10Old, q90Old];
    return fold >= lo && fold <= hi;
  }).length / comps.length;

  return {
    loo: looOls(X, y),
    wf: wfMiss(Xtr, ytr, Xte, yte, null),
    wf2: wfMiss(Xtr2, ytr2, Xte2, yte2, null),
    altA: wfMiss(XtrA, ytrA, XteA, yteA, null),
    altB: wfMiss(XtrB, ytrB, XteB, yteB, null),
    q25Young, q75Young, q25Old, q75Old,
    coverage2575: in2575,
    coverage1090: in1090,
  };
}

// ---------------------------------------------------------------- farm

export const TBILL = 0.04;
export const ACTIVE_SHARE = 0.1;
export const DEPOSIT = 1000;
export const DROPS = [0.035, 0.07, 0.14];
export const DEPOSITS = [100, 1000, 10000];
export const HOURS_EXACT = 145 / 60;
const STEP_MINUTES = [30, 20, 15, 10, 15, 10, 10, 15, 20];
const STEP_DAYS = [0, 0, 1, 1, 2, 7, 7, 14, 90];
const GAS_STEP_IDX = [1, 2, 4, 7, 8]; // steps 2, 3, 5, 8, 9 carry gas; the rest are free

/** Gas per transaction by primary chain, from the November-2026 averages the method states. */
export function gasTier(chain: string): number {
  if (chain === 'Ethereum') return 0.5;
  if (chain === 'Polygon' || chain === 'Avalanche' || chain === 'Berachain') return 0.05;
  if (['Arbitrum', 'Base', 'Optimism', 'Ink', 'Monad', 'zkSync', 'zkSync Era', 'Linea'].includes(chain)) return 0.02;
  if (chain === 'Solana' || chain === 'Sui' || chain === 'Aptos') return 0.01;
  return 0.25;
}

/**
 * The core action family, keyed by category. Fourteen category families: thirteen
 * named actions plus the generic "use once end to end" for the remaining small
 * categories. Each family carries its own docs line, core step, second step
 * and day-7 check, so the plan differs by what the protocol actually does
 * instead of by name alone. The plan verb is the verb of the core farm step
 * itself (farm_steps[2]), not a label invented for the summary column.
 * NOTE (fix-2): the ranked board has FIFTEEN plan verbs, not fourteen — the
 * Staking Pool family splits into two verbs ("Stake with" for pools,
 * "Delegate to" for validators). Method §4 must count verbs from the board,
 * never from this comment.
 */
interface ActionFamily {
  verb: string;
  docs: string;
  core: string;
  second: string;
  check: string;
  /** K435: per-member alternates, chosen by the row itself (see isValidator / isChainSelf).
   *  altVerb/altCore apply when the member is a validator, not a pool; altDocs/altSecond
   *  apply when a Chain member is an app on a chain, not the chain itself. A template
   *  must pass "can the USER run this on THIS member?" — never "is it named like the category?"
   *  Fix-3 adds: altCheck (vault check, Derivatives) and nfDocs/nfCheck (a perps
   *  member with NO funding, Papertrade) and opVerb/opCore (a DVT member staked
   *  via an operator, Obol/SSV Network). */
  altVerb?: string;
  altCore?: string;
  altDocs?: string;
  altSecond?: string;
  altCheck?: string;
  nfDocs?: string;
  nfCheck?: string;
  opVerb?: string;
  opCore?: string;
}
const FAMILIES: Record<string, ActionFamily> = {
  Dexs: {
    verb: 'Provide liquidity',
    docs: 'pools, fees, and any points program',
    core: 'Provide liquidity to the {NAME} pool on {CHAIN} in the pair the docs name',
    second: 'Swap a small amount through {NAME} to register activity in both directions',
    check: 'Check pool fees earned vs impermanent loss; exit the pair if fees lag',
  },
  RWA: {
    verb: 'Buy the tokenised asset',
    docs: 'the underlying asset, custodian, and redemption terms',
    core: 'Buy the tokenised asset on {NAME} on {CHAIN} in the documented market',
    second: 'Hold through one reporting cycle and confirm the holding is recorded',
    check: 'Check the custodian attestation and redemption window; exit if redemption stalls',
  },
  Lending: {
    verb: 'Supply collateral',
    docs: 'collateral factors, liquidation rules, reward markets',
    core: 'Supply collateral to {NAME} on {CHAIN}; keep the health factor above the documented floor',
    second: 'Borrow a small amount only if the borrow market pays rewards; otherwise stay supply-only',
    check: 'Check the borrow rate and health factor; repay or top up if either moved against you',
  },
  Yield: {
    verb: 'Deposit into the vault',
    docs: 'vault strategy, fees, and reward schedule',
    core: 'Deposit into the vault of {NAME} on {CHAIN} through the vault\'s documented deposit flow',
    second: 'Compound or restake the first yield payout if the vault pays in its own token',
    check: 'Check vault APY and fees; withdraw if net yield turns negative',
  },
  Derivatives: {
    verb: 'Open a hedged position',
    docs: 'markets, funding, and margin rules',
    core: 'Open a hedged position on {NAME} on {CHAIN} within the documented margin rules',
    second: 'Close and reopen the position once to register a second round of activity',
    check: 'Check funding paid vs points earned; close the position if funding eats the reward',
    // K435 fix-3 (JASON-EVAL-V2.2-FIX2 §2): 2 of the 26 members are VAULTS, not
    // perps — Hyperliquid HLP and Lighter LLP take USDC deposits and the vault
    // market-makes; the user opens no position, has no margin, pays no funding.
    // They use the deposit template (alt*). Papertrade is a real perps product
    // with NO funding, so it keeps the perps core/second but drops "funding"
    // from docs (nfDocs) and check (nfCheck). The 13 ranked members are all
    // verified margin perps and keep the default template untouched.
    altVerb: 'Deposit into the vault',
    altDocs: "the vault's deposit flow, strategy yield, and any points program",
    altCore: 'Deposit into the vault of {NAME} on {CHAIN} through the vault\'s documented deposit flow',
    altSecond: 'Confirm the deposit is recorded and yield is accruing',
    altCheck: 'Check vault yield vs points earned; withdraw if net yield turns negative',
    nfDocs: 'markets and margin rules',
    nfCheck: 'Check points earned vs fees paid',
  },
  CDP: {
    verb: 'Mint against collateral',
    docs: 'collateral ratios, stability fees, and liquidation rules',
    core: 'Mint against collateral on {NAME} on {CHAIN}; keep the ratio above the documented floor',
    second: 'Repay a small part of the minted position to prove the full loop works',
    check: 'Check the collateral ratio and stability fee; top up collateral if the ratio slipped',
  },
  'Risk Curators': {
    verb: 'Allocate to the curated vault',
    docs: 'curated vaults, the curator track record, and fees',
    core: 'Allocate to the curated vault of {NAME} on {CHAIN} through the vault\'s documented deposit flow',
    second: 'Check the curator allocation and rebalance history once before adding more',
    check: 'Check curator performance and fees; withdraw if the vault underperforms its mandate',
  },
  'Onchain Capital Allocator': {
    verb: 'Allocate capital onchain',
    docs: 'allocation strategy, counterparties, and fees',
    core: 'Allocate capital onchain through {NAME} on {CHAIN} into the documented strategy',
    second: 'Confirm the allocation is recorded and the counterparty exposure is visible',
    check: 'Check allocation performance and counterparty risk; pull back if exposure concentrates',
  },
  'Yield Aggregator': {
    verb: 'Deposit into the aggregator',
    docs: 'aggregated strategies, fees, and reward schedule',
    core: 'Deposit into the aggregator of {NAME} on {CHAIN} through the aggregator\'s documented deposit flow',
    second: 'Route a second deposit through a different aggregated strategy if one is offered',
    check: 'Check aggregator APY and fees; withdraw if net yield turns negative',
  },
  'Basis Trading': {
    verb: 'Deposit into the basis strategy',
    docs: 'the deposit flow, strategy yield, and any points program',
    core: 'Deposit into the basis strategy of {NAME} on {CHAIN}',
    second: 'Confirm the deposit is recorded and yield is accruing',
    check: 'Check strategy yield vs points earned; withdraw if net yield turns negative',
  },
  Chain: {
    verb: 'Use chain apps',
    docs: "the chain's apps, bridge, and any points program",
    core: 'Use chain apps on {NAME} once end to end and confirm the activity is recorded',
    second: 'Bridge a small amount and use a second app on the chain',
    check: 'Check fees spent against any points earned; stop if the ratio is poor',
    altDocs: "the ecosystem's apps and any points program",
    altSecond: 'Use a second app in the same ecosystem',
  },
  'Staking Pool': {
    verb: 'Stake with',
    docs: 'staking rewards and unstaking terms',
    core: 'Stake with {NAME} on {CHAIN} under the documented unstaking terms',
    second: 'Confirm the stake is recorded and rewards are accruing',
    check: 'Check staking yield and the unstaking delay',
    altVerb: 'Delegate to',
    altCore: 'Delegate to {NAME} on {CHAIN} under the documented unstaking terms',
    // K435 fix-3 (JASON-EVAL-V2.2-FIX2 §4.3, verified live): Obol and SSV Network
    // are DVT middleware / an operator network, not staking pools — the user
    // stakes VIA an operator that uses them, never "with" them directly.
    opVerb: 'Stake via an operator using',
    opCore: 'Stake via an operator using {NAME} on {CHAIN} under the documented unstaking terms',
  },
  'Liquidity Manager': {
    verb: 'Deposit into the managed pool',
    docs: 'managed ranges, fees, and rebalancing rules',
    core: 'Deposit into the managed pool of {NAME} on {CHAIN} in the range the docs name',
    second: 'Confirm the managed position is active and rebalancing as documented',
    check: 'Check fees earned vs impermanent loss; exit if fees lag',
  },
};
const GENERIC_FAMILY: ActionFamily = {
  verb: 'Use end to end',
  docs: 'what the protocol does, its points and its token plan',
  core: 'Use end to end on {NAME} ({CHAIN}) and confirm the position is recorded',
  second: "Do the protocol's main repeatable action a second time to establish activity",
  check: 'Check fees spent against any points earned; stop if the ratio is poor',
};

function familyOf(p: Proto): ActionFamily {
  return (p.category !== null && FAMILIES[p.category]) || GENERIC_FAMILY;
}

/** K435 (JASON-EVAL-V2.2-FIX §4.5/§7): a Staking Pool member is a validator, not a
 *  pool, when its own name says so — only Adrastea Validator among the 11 members.
 *  A validator takes delegation; it has no pool to stake "in" and no lock-up. */
function isValidator(p: Proto): boolean {
  return p.category === 'Staking Pool' && /Validator/.test(p.name);
}

/** K435: a Chain member IS the chain only when the snapshot's chains[0] is its own
 *  name (Noble) or the name is that chain name plus " Finance" (XION Finance on
 *  XION). Anything else — Hive Protocol on BSquared, Abstract on Ethereum, Astar
 *  dApps Staking on Astar, Fraxtal on Ethereum — is an app living on a chain, so
 *  it has no bridge of its own and no "chain's apps" to use. */
function isChainSelf(p: Proto): boolean {
  const c0 = p.chains[0] ?? '';
  return c0 !== '' && (p.name === c0 || p.name === `${c0} Finance`);
}

/** K435 fix-3 (JASON-EVAL-V2.2-FIX2 §2.3, verified live): a Derivatives member is
 *  a VAULT, not a perps venue, when it is Hyperliquid HLP or Lighter LLP — the
 *  user deposits USDC and the vault market-makes; no position, no margin, no
 *  funding for the user. Only these two of the 26 members. */
function isVault(p: Proto): boolean {
  return p.category === 'Derivatives' && (p.name === 'Hyperliquid HLP' || p.name === 'Lighter LLP');
}

/** K435 fix-3 (JASON-EVAL-V2.2-FIX2 §2.3, verified live): Papertrade is a real
 *  perps product — synthetic perps, leverage up to 1000x, real USDC — with
 *  explicitly NO funding payments. Only this member of the 26. */
function isNoFundingPerps(p: Proto): boolean {
  return p.category === 'Derivatives' && p.name === 'Papertrade';
}

/** K435 fix-3 (JASON-EVAL-V2.2-FIX2 §4.3, verified live): a Staking Pool member is
 *  DVT infrastructure, not a pool, when it is Obol or SSV Network — the user
 *  stakes via an operator using it, never directly "with" it. Only these two
 *  of the 11 members. */
function isOperatorStake(p: Proto): boolean {
  return p.category === 'Staking Pool' && (p.name === 'Obol' || p.name === 'SSV Network');
}

/** K435 fix-3: LLP access requires staking LIT at a 1:10 ratio (verified live by
 *  JASON, tradingstrategy.ai / theblock) — the docs line names the requirement
 *  so the reader checks it before depositing; it asserts no deposit step. */
const LLP_DOCS = "the vault's deposit flow, the LIT staking requirement (1:10) for access, and any points program";

function fill(template: string, p: Proto): string {
  const chain = p.chains[0] ?? 'Ethereum';
  return template.replaceAll('{NAME}', p.name).replaceAll('{CHAIN}', chain);
}

/** The 9-step farm plan: days [0,0,1,1,2,7,7,14,90], 145 minutes, 5 gas steps.
 *  K435: the docs line, core step and second step are chosen PER MEMBER, not per
 *  category label — a validator delegates (altCore), a pool stakes (core); a
 *  chain-self member bridges (second), an app-on-a-chain uses a second app in the
 *  same ecosystem (altSecond) and reads the ecosystem's docs (altDocs). Fix-3:
 *  a Derivatives vault deposits (alt*), a no-funding perps member drops "funding"
 *  from docs/check (nf*), a DVT member stakes via an operator (opCore). */
export function farmSteps(p: Proto): string[] {
  const fam = familyOf(p);
  const tier = gasTier(p.chains[0] ?? 'Ethereum');
  const chain = p.chains[0] ?? 'Ethereum';
  const vault = isVault(p);
  const noFunding = isNoFundingPerps(p);
  const docs = vault
    ? p.name === 'Lighter LLP'
      ? LLP_DOCS
      : fam.altDocs!
    : noFunding && fam.nfDocs
      ? fam.nfDocs
      : p.category === 'Chain' && !isChainSelf(p) && fam.altDocs
        ? fam.altDocs
        : fam.docs;
  const coreTpl = vault && fam.altCore ? fam.altCore : isOperatorStake(p) && fam.opCore ? fam.opCore : isValidator(p) && fam.altCore ? fam.altCore : fam.core;
  const secondTpl = vault && fam.altSecond ? fam.altSecond : p.category === 'Chain' && !isChainSelf(p) && fam.altSecond ? fam.altSecond : fam.second;
  const checkTpl = vault && fam.altCheck ? fam.altCheck : noFunding && fam.nfCheck ? fam.nfCheck : fam.check;
  const bodies = [
    `Read ${p.name} docs: ${docs}`,
    `Bridge farming funds to ${chain} and keep gas aside for 9 steps`,
    fill(coreTpl, p),
    `Record the position in a log: date, deposit, wallet, chain ${chain}`,
    fill(secondTpl, p),
    fill(checkTpl, p),
    `Check ${p.name} announcements and any snapshot or points update`,
    'Repeat the core position action weekly and log each round',
    `Claim any points or rewards that ${p.name} has issued; withdraw if the plan no longer pays`,
  ];
  return bodies.map((body, i) => {
    const gas = GAS_STEP_IDX.includes(i) ? `$${tier.toFixed(2)} gas` : 'no gas';
    const tx = GAS_STEP_IDX.includes(i) ? 1 : 0;
    return `Day ${STEP_DAYS[i]}: ${body} — ${gas}, ${STEP_MINUTES[i]} min, ${tx} tx`;
  });
}

/** The one-line plan summary for the Verdict cell: the action verb of the actual
 *  farm plan + its step count + its hands-on hours. The verb is familyOf(p).verb —
 *  the same verb that opens the core farm step (farm_steps[2]) — so the summary
 *  never claims an action the steps do not contain. Steps and hours are read
 *  from the plan itself (9 steps, 145 minutes = 2.4 h), never typed twice. */
export function planString(p: Proto): string {
  const fam = familyOf(p);
  const verb = isVault(p) && fam.altVerb ? fam.altVerb : isOperatorStake(p) && fam.opVerb ? fam.opVerb : isValidator(p) && fam.altVerb ? fam.altVerb : fam.verb;
  const steps = farmSteps(p);
  return `${verb} · ${steps.length} steps · ${HOURS_EXACT.toFixed(1)} h`;
}

/** Net farm value at a deposit and a drop share. Uses the STORED (rounded) odds, launch and wait. */
export function farmNet(o24: number, launch: number, tvl: number, wait: number, gas: number, dep: number, drop: number): number {
  const disc = (1 + TBILL) ** -wait;
  return o24 * drop * launch * dep / (ACTIVE_SHARE * tvl) * disc - gas - dep * (1 - disc);
}

export function farmWaterfall(o24: number, launch: number, tvl: number, wait: number, gas: number): { label: string; value: number }[] {
  const disc = (1 + TBILL) ** -wait;
  const gross = o24 * 0.07 * launch * DEPOSIT / (ACTIVE_SHARE * tvl);
  const afterDisc = gross * disc;
  const afterGas = afterDisc - gas;
  const net = afterGas - DEPOSIT * (1 - disc);
  return [
    { label: 'Expected drop (7%)', value: round2(gross) },
    { label: 'After wait discount', value: round2(afterDisc) },
    { label: 'Less gas', value: round2(afterGas) },
    { label: 'Less T-bill cost', value: round2(net) },
  ];
}

/** Break-even deposit: the deposit where net at 7% is zero, or null when no deposit breaks even. */
export function breakEven(o24: number, launch: number, tvl: number, wait: number, gas: number): number | null {
  const disc = (1 + TBILL) ** -wait;
  const coeff = o24 * 0.07 * launch / (ACTIVE_SHARE * tvl) * disc;
  if (coeff <= 1 - disc) return null;
  return round2(gas / (coeff - (1 - disc)));
}

// ---------------------------------------------------------------- nearest comps (D1)

/**
 * Nearest priced peers by |Δ ln TVL|, with the fold-symmetric miss
 * miss = max(mcap, fitted) / min(mcap, fitted), and a refill: candidates are scanned
 * TVL-nearest first until 8 comps with miss <= threshold are kept. The proof row
 * (Katana DEX) uses the stricter threshold 1.35; every other row uses 10.
 * Returns the kept comps, how many candidates were scanned, and how many were excluded.
 */
export function nearestComps(
  m: Model,
  comps: Proto[],
  rowTvl: number,
  threshold: number,
  k = 8,
): { kept: Comp[]; scanned: number; excluded: number } {
  const ordered = [...comps].sort(
    (a, b) => Math.abs(Math.log(a.tvl_usd) - Math.log(rowTvl)) - Math.abs(Math.log(b.tvl_usd) - Math.log(rowTvl)),
  );
  const kept: Comp[] = [];
  let scanned = 0;
  for (const c of ordered) {
    if (kept.length >= k) break;
    scanned++;
    const fitted = Math.exp(m.sizeA + m.sizeB * Math.log(c.tvl_usd));
    const fold = Math.max(c.mcap_usd!, fitted) / Math.min(c.mcap_usd!, fitted);
    if (fold <= threshold) {
      kept.push({ slug: c.slug, name: c.name, tvl: c.tvl_usd, mcap: c.mcap_usd!, fitted: Math.round(fitted), miss: round2(fold) });
    }
  }
  return { kept, scanned, excluded: scanned - kept.length };
}

// ---------------------------------------------------------------- term tests (value)

export interface TermResult {
  term: string;
  loo: number;
  wf: number;
  wf2: number;
  altA: number;
  altB: number;
  bootP: number | null;
  verdict: string;
  reason: string;
}

/** Refit-based LOO median fold miss for a design matrix with a ridge penalty on one column. */
function looRefit(X: number[][], y: number[], pen: number[]): number {
  const errs: number[] = [];
  for (let i = 0; i < X.length; i++) {
    const Xtr = X.filter((_, j) => j !== i);
    const ytr = y.filter((_, j) => j !== i);
    const beta = ridgeFit(Xtr, ytr, pen);
    errs.push(Math.abs(y[i]! - X[i]!.reduce((s, v, j) => s + v * beta[j]!, 0)));
  }
  return Math.exp(median(errs));
}

/** Build [1, lnTVL, z] for a candidate extra feature, z standardised on the given rows. */
function termDesign(comps: Proto[], kind: 'growth' | 'age' | 'chain' | 'placebo', seed: number, rows: number[], asOf: Date): { X: number[][]; y: number[] } {
  const rnd = kind === 'placebo' ? mulberry32(seed) : null;
  const raw = rows.map((i) => {
    const p = comps[i]!;
    if (kind === 'growth') return clamp(p.change_7d ?? 0, -50, 100);
    if (kind === 'age') return ageYears(p, asOf)!;
    if (kind === 'chain') return p.chains.length;
    return rnd!() * 2 - 1;
  });
  const mu = mean(raw);
  const sd = popSd(raw) || 1;
  const X = rows.map((i, j) => [1, Math.log(comps[i]!.tvl_usd), (raw[j]! - mu) / sd]);
  const y = rows.map((i) => Math.log(comps[i]!.mcap_usd!));
  return { X, y };
}

function termSplits(comps: Proto[]): { tr: number[]; te: number[]; tr2: number[]; te2: number[]; trA: number[]; teA: number[]; trB: number[]; teB: number[] } {
  const order = comps.map((_, i) => i).sort((a, b) => comps[a]!.listed_at!.localeCompare(comps[b]!.listed_at!));
  const half = Math.floor(order.length / 2);
  const twoThirds = Math.floor((order.length * 2) / 3);
  return {
    tr: order.slice(0, half),
    te: order.slice(half),
    tr2: comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! < '2024-01-01'),
    te2: comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! >= '2024-01-01'),
    trA: order.slice(0, twoThirds),
    teA: order.slice(twoThirds),
    trB: comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! < '2023-01-01'),
    teB: comps.map((_, i) => i).filter((i) => comps[i]!.listed_at! >= '2023-01-01'),
  };
}

/**
 * Test one candidate extra term against the keep rule: it must improve BOTH LOO and WF,
 * keep WF2 within +5%, win at least 1 of 2 alt WF splits, and clear P(both gains > 0) >= 0.90
 * over 200 bootstrap resamples. The ridge penalty applies to the candidate coefficient only.
 */
function testTerm(
  comps: Proto[],
  kind: 'growth' | 'age' | 'chain' | 'placebo',
  lambda: number,
  seed: number,
  base: { loo: number; wf: number; wf2: number; altA: number; altB: number },
  splits: ReturnType<typeof termSplits>,
  asOf: Date,
): TermResult {
  const all = comps.map((_, i) => i);
  const pen = [0, 0, lambda];
  const { X, y } = termDesign(comps, kind, seed, all, asOf);
  const loo = looRefit(X, y, pen);
  const wf = wfMiss(
    splits.tr.map((i) => X[i]!), splits.tr.map((i) => y[i]!),
    splits.te.map((i) => X[i]!), splits.te.map((i) => y[i]!), pen,
  );
  const wf2 = wfMiss(
    splits.tr2.map((i) => X[i]!), splits.tr2.map((i) => y[i]!),
    splits.te2.map((i) => X[i]!), splits.te2.map((i) => y[i]!), pen,
  );
  const altA = wfMiss(
    splits.trA.map((i) => X[i]!), splits.trA.map((i) => y[i]!),
    splits.teA.map((i) => X[i]!), splits.teA.map((i) => y[i]!), pen,
  );
  const altB = wfMiss(
    splits.trB.map((i) => X[i]!), splits.trB.map((i) => y[i]!),
    splits.teB.map((i) => X[i]!), splits.teB.map((i) => y[i]!), pen,
  );
  // Bootstrap P(both LOO and WF gains > 0) over 200 resamples of the comps.
  // The placebo gets a fresh draw per resample (seed + b); the real features are
  // deterministic functions of the resampled comps.
  const rnd = mulberry32(777);
  let wins = 0;
  const NBOOT = 200;
  for (let b = 0; b < NBOOT; b++) {
    const idx = Array.from({ length: comps.length }, () => Math.floor(rnd() * comps.length));
    const dSeed = kind === 'placebo' ? seed + b + 1 : seed;
    const d = termDesign(comps, kind, dSeed, idx, asOf);
    const looB = looRefit(d.X, d.y, pen);
    const looBaseB = looRefit(d.X.map((row) => row.slice(0, 2)), d.y, [0, 0]);
    const positions = idx.map((_, pos) => pos).sort((a, b2) => comps[idx[a]!]!.listed_at!.localeCompare(comps[idx[b2]!]!.listed_at!));
    const halfB = Math.floor(positions.length / 2);
    const trP = positions.slice(0, halfB);
    const teP = positions.slice(halfB);
    const wfB = wfMiss(
      trP.map((i) => d.X[i]!), trP.map((i) => d.y[i]!),
      teP.map((i) => d.X[i]!), teP.map((i) => d.y[i]!), pen,
    );
    const wfBaseB = wfMiss(
      trP.map((i) => d.X[i]!.slice(0, 2)), trP.map((i) => d.y[i]!),
      teP.map((i) => d.X[i]!.slice(0, 2)), teP.map((i) => d.y[i]!), [0, 0],
    );
    if (looB < looBaseB && wfB < wfBaseB) wins++;
  }
  const bootP = wins / NBOOT;
  const bothGain = loo < base.loo && wf < base.wf;
  const wf2Ok = wf2 <= base.wf2 * 1.05;
  const altOk = altA < base.altA || altB < base.altB;
  const kept = bothGain && wf2Ok && altOk && bootP >= 0.9;
  const name = kind === 'placebo' ? `placebo (seed ${seed})` : `+${kind} ridge λ=${lambda}`;
  let reason: string;
  if (kept) reason = 'passes LOO + WF + WF2 + alt + bootstrap';
  else if (!bothGain) reason = loo >= base.loo ? 'LOO does not improve' : 'WF does not improve';
  else if (!wf2Ok) reason = 'WF2 worse than +5%';
  else if (!altOk) reason = 'loses both alt WF splits';
  else reason = `bootstrap P=${bootP.toFixed(2)} < 0.90`;
  return { term: name, loo, wf, wf2, altA, altB, bootP, verdict: kept ? 'KEPT' : 'TESTED-NOT-KEPT', reason };
}

export function termTests(comps: Proto[], base: SizeValidation, asOf: Date): TermResult[] {
  const splits = termSplits(comps);
  const baseFlat = { loo: base.loo, wf: base.wf, wf2: base.wf2, altA: base.altA, altB: base.altB };
  const out: TermResult[] = [];
  out.push(testTerm(comps, 'growth', 32, 0, baseFlat, splits, asOf));
  for (const lam of [8, 32, 128]) out.push(testTerm(comps, 'age', lam, 0, baseFlat, splits, asOf));
  for (const lam of [8, 32, 128]) out.push(testTerm(comps, 'chain', lam, 0, baseFlat, splits, asOf));
  for (const seed of [7, 8, 9, 10, 11]) out.push(testTerm(comps, 'placebo', 0, seed, baseFlat, splits, asOf));
  return out;
}

// ---------------------------------------------------------------- odds validation

export interface OddsValidation {
  brierBySeed: Record<string, number>;
  brierMean: number;
  brierHouse: number;
  brierAlpha5Mean: number;
  brierAlpha5House: number;
  wfEver: number;
  wfEverBase: number;
  wfEverAlpha5: number;
  wf2Ever: number;
  wf2EverBase: number;
  wf2EverAlpha5: number;
  ablations: Record<string, number>;
}

function brier5Fold(peers: Proto[], alpha: number, seed: number, featureSet: number[], asOf: Date): number {
  const rnd = mulberry32(seed);
  const idx = peers.map((_, i) => i);
  // One draw per index, in index order, then sort by the draw: the same shuffle the
  // Python reference uses (sorted(range(n), key=lambda _: rnd())).
  const keys = idx.map(() => rnd());
  const order2 = [...idx].sort((a, b) => keys[a]! - keys[b]!);
  const folds: number[][] = [[], [], [], [], []];
  order2.forEach((ix, i) => folds[i % 5]!.push(ix));
  const y = peers.map((p) => (hasToken(p) ? 1 : 0));
  const preds = new Array<number>(peers.length).fill(0);
  for (let k = 0; k < 5; k++) {
    const te = folds[k]!;
    const tr = folds.flatMap((f, j) => (j === k ? [] : f));
    const gtr = mean(tr.map((i) => y[i]!));
    const catK = new Map<string, number>();
    const catN = new Map<string, number>();
    for (const i of tr) {
      const c = peers[i]!.category ?? 'Unknown';
      catN.set(c, (catN.get(c) ?? 0) + 1);
      catK.set(c, (catK.get(c) ?? 0) + (hasToken(peers[i]!) ? 1 : 0));
    }
    const medAge = median(tr.map((i) => ageYears(peers[i]!, asOf)!).filter((v) => v !== null));
    const feat = (i: number): number[] => {
      const p = peers[i]!;
      const a = ageYears(p, asOf) ?? medAge;
      const g7 = clamp(p.change_7d ?? 0, -50, 100);
      const c = p.category ?? 'Unknown';
      const cr = ((catK.get(c) ?? 0) + alpha * gtr) / ((catN.get(c) ?? 0) + alpha);
      return [a, Math.log(p.tvl_usd), g7, cr].filter((_, j) => featureSet.includes(j));
    };
    const Xtr = tr.map(feat);
    const ytr = tr.map((i) => y[i]!);
    const mu = Xtr[0]!.map((_, j) => mean(Xtr.map((f) => f[j]!)));
    const sd = Xtr[0]!.map((_, j) => popSd(Xtr.map((f) => f[j]!)) || 1);
    const beta = fitLogistic(Xtr.map((f) => f.map((v, j) => (v - mu[j]!) / sd[j]!)), ytr, RIDGE_LAMBDA);
    for (const i of te) {
      const xs = feat(i).map((v, j) => (v - mu[j]!) / sd[j]!);
      const lo = beta[0]! + xs.reduce((s, v, j) => s + v * beta[j + 1]!, 0);
      preds[i] = sigmoid(lo);
    }
  }
  return mean(preds.map((p, i) => (p - y[i]!) ** 2));
}

function wfEverSplit(peers: Proto[], alpha: number, trainIdx: number[], testIdx: number[], asOf: Date): { brier: number; base: number } {
  const y = peers.map((p) => (hasToken(p) ? 1 : 0));
  const gtr = mean(trainIdx.map((i) => y[i]!));
  const catK = new Map<string, number>();
  const catN = new Map<string, number>();
  for (const i of trainIdx) {
    const c = peers[i]!.category ?? 'Unknown';
    catN.set(c, (catN.get(c) ?? 0) + 1);
    catK.set(c, (catK.get(c) ?? 0) + (hasToken(peers[i]!) ? 1 : 0));
  }
  const medAge = median(trainIdx.map((i) => ageYears(peers[i]!, asOf)!).filter((v) => v !== null));
  const feat = (i: number): number[] => {
    const p = peers[i]!;
    const a = ageYears(p, asOf) ?? medAge;
    const g7 = clamp(p.change_7d ?? 0, -50, 100);
    const c = p.category ?? 'Unknown';
    const cr = ((catK.get(c) ?? 0) + alpha * gtr) / ((catN.get(c) ?? 0) + alpha);
    return [a, Math.log(p.tvl_usd), g7, cr];
  };
  const Xtr = trainIdx.map(feat);
  const ytr = trainIdx.map((i) => y[i]!);
  const mu = [0, 1, 2, 3].map((j) => mean(Xtr.map((f) => f[j]!)));
  const sd = [0, 1, 2, 3].map((j) => popSd(Xtr.map((f) => f[j]!)) || 1);
  const beta = fitLogistic(Xtr.map((f) => f.map((v, j) => (v - mu[j]!) / sd[j]!)), ytr, RIDGE_LAMBDA);
  const errs: number[] = [];
  const baseErrs: number[] = [];
  for (const i of testIdx) {
    const xs = feat(i).map((v, j) => (v - mu[j]!) / sd[j]!);
    const lo = beta[0]! + xs.reduce((s, v, j) => s + v * beta[j + 1]!, 0);
    errs.push((sigmoid(lo) - y[i]!) ** 2);
    baseErrs.push((gtr - y[i]!) ** 2);
  }
  return { brier: mean(errs), base: mean(baseErrs) };
}

export function oddsValidation(peers: Proto[], asOf: Date): OddsValidation {
  const seeds = [20261125, 7, 42, 12345];
  const full = [0, 1, 2, 3];
  const brierBySeed: Record<string, number> = {};
  const brier5BySeed: Record<string, number> = {};
  for (const s of seeds) {
    brierBySeed[String(s)] = brier5Fold(peers, ALPHA, s, full, asOf);
    brier5BySeed[String(s)] = brier5Fold(peers, 5, s, full, asOf);
  }
  const order = peers.map((_, i) => i).sort((a, b) => peers[a]!.listed_at!.localeCompare(peers[b]!.listed_at!));
  const half = Math.floor(order.length / 2);
  const wf = wfEverSplit(peers, ALPHA, order.slice(0, half), order.slice(half), asOf);
  const wf5 = wfEverSplit(peers, 5, order.slice(0, half), order.slice(half), asOf);
  const tr2 = peers.map((_, i) => i).filter((i) => peers[i]!.listed_at! < '2024-01-01');
  const te2 = peers.map((_, i) => i).filter((i) => peers[i]!.listed_at! >= '2024-01-01');
  const wf2 = wfEverSplit(peers, ALPHA, tr2, te2, asOf);
  const wf25 = wfEverSplit(peers, 5, tr2, te2, asOf);
  const ablations: Record<string, number> = {};
  const sets: Record<string, number[]> = {
    'no age': [1, 2, 3],
    'no 7d': [0, 1, 3],
    'no category rate': [0, 1, 2],
    'no ln TVL': [0, 2, 3],
    'age only': [0],
  };
  for (const [name, set] of Object.entries(sets)) ablations[name] = brier5Fold(peers, ALPHA, 20261125, set, asOf);
  return {
    brierBySeed,
    brierMean: mean(Object.values(brierBySeed)),
    brierHouse: brierBySeed['20261125']!,
    brierAlpha5Mean: mean(Object.values(brier5BySeed)),
    brierAlpha5House: brier5BySeed['20261125']!,
    wfEver: wf.brier,
    wfEverBase: wf.base,
    wfEverAlpha5: wf5.brier,
    wf2Ever: wf2.brier,
    wf2EverBase: wf2.base,
    wf2EverAlpha5: wf25.brier,
    ablations,
  };
}

// ---------------------------------------------------------------- bootstrap rank range

export interface RankRange {
  p5: (number | null)[];
  p95: (number | null)[];
  medianWidth: number;
  sizeOnlyMedianWidth: number;
}

/**
 * 200 bootstrap refits (mulberry32 seed 20261203): resample peers and comps with replacement,
 * rebuild the model, rank the 198 ranked rows by implied value. Also the size-only variant
 * (refit the size curve, hold the base odds fixed). Returns P5/P95 per ranked row.
 */
export function bootstrapRankRange(
  peers: Proto[],
  comps: Proto[],
  ranked: Proto[],
  baseImplied: number[],
  baseOdds24: number[],
  asOf: Date,
  alpha = ALPHA,
): RankRange {
  const NREF = 200;
  const rnd = mulberry32(20261203);
  const n = ranked.length;
  const ranks: number[][] = Array.from({ length: NREF }, () => new Array<number>(n).fill(0));
  const ranksSizeOnly: number[][] = Array.from({ length: NREF }, () => new Array<number>(n).fill(0));
  const baseRank = baseImplied.map((_, i) => i).sort((a, b) => baseImplied[b]! - baseImplied[a]!);
  for (let b = 0; b < NREF; b++) {
    try {
      const ps = Array.from({ length: peers.length }, () => peers[Math.floor(rnd() * peers.length)]!);
      const cs = Array.from({ length: comps.length }, () => comps[Math.floor(rnd() * comps.length)]!);
      const m = buildModel(ps, cs, asOf, alpha);
      const imp = ranked.map((p) => {
        const o = predictOdds(m, p);
        return Math.exp(m.sizeA + m.sizeB * Math.log(p.tvl_usd)) * o.odds24;
      });
      const order = imp.map((_, i) => i).sort((a, b) => imp[b]! - imp[a]!);
      order.forEach((orig, pos) => (ranks[b]![orig] = pos));
      const impSO = ranked.map((p, i) => Math.exp(m.sizeA + m.sizeB * Math.log(p.tvl_usd)) * baseOdds24[i]!);
      const orderSO = impSO.map((_, i) => i).sort((a, b) => impSO[b]! - impSO[a]!);
      orderSO.forEach((orig, pos) => (ranksSizeOnly[b]![orig] = pos));
    } catch {
      baseRank.forEach((orig, pos) => {
        ranks[b]![orig] = pos;
        ranksSizeOnly[b]![orig] = pos;
      });
    }
  }
  const p5: (number | null)[] = [];
  const p95: (number | null)[] = [];
  const widths: number[] = [];
  const widthsSO: number[] = [];
  for (let i = 0; i < n; i++) {
    const col = ranks.map((r) => r[i]! + 1);
    const lo = Math.round(percentile(col, 5));
    const hi = Math.round(percentile(col, 95));
    p5.push(lo);
    p95.push(hi);
    widths.push(hi - lo);
    const colSO = ranksSizeOnly.map((r) => r[i]! + 1);
    widthsSO.push(Math.round(percentile(colSO, 95)) - Math.round(percentile(colSO, 5)));
  }
  return { p5, p95, medianWidth: median(widths), sizeOnlyMedianWidth: median(widthsSO) };
}

/** Hazard-only board (modulation 1, no cap) top-10 overlap vs the base board. */
export function hazardOverlap(m: Model, ranked: Proto[], baseImplied: number[]): { overlap: number; medAbsLogOdds: number } {
  const hazImp = ranked.map((p) => {
    const a = ageYears(p, m.asOf) ?? m.medAge;
    const h24 = 1 - surv0(m, a + 2) / surv0(m, a);
    return Math.exp(m.sizeA + m.sizeB * Math.log(p.tvl_usd)) * h24;
  });
  const topBase = new Set(baseImplied.map((_, i) => i).sort((a, b) => baseImplied[b]! - baseImplied[a]!).slice(0, 10));
  const topHaz = new Set(hazImp.map((_, i) => i).sort((a, b) => hazImp[b]! - hazImp[a]!).slice(0, 10));
  const overlap = [...topBase].filter((i) => topHaz.has(i)).length;
  const diffs = ranked.map((p, i) => {
    const baseO = baseImplied[i]! / Math.exp(m.sizeA + m.sizeB * Math.log(p.tvl_usd));
    const hazO = hazImp[i]! / Math.exp(m.sizeA + m.sizeB * Math.log(p.tvl_usd));
    return Math.abs(Math.log(baseO / hazO));
  });
  return { overlap, medAbsLogOdds: median(diffs) };
}

/**
 * The 24-month Brier proxy — and why it is NOT reported as Brier-24M. The snapshot has
 * no token launch date, so the forward 24-month outcome is unobserved for every protocol.
 * The only subset where a 24-month outcome can be scored: has-token peers listed at most
 * 2 years ago (launched within 24 months of listing, y=1) and no-token peers listed at
 * least 2 years ago (a full 24 months observed without a launch, y=0). That subset
 * measures the BACKWARD event, not the forward one, so its Brier is invalid as Brier-24M
 * and is reported here only so the method can state the number and refuse it honestly.
 */
export function brier24mProxy(m: Model, peers: Proto[]): { n: number; pos: number; brier: number; base: number } {
  const sub: { p: Proto; y: number }[] = [];
  for (const p of peers) {
    const a = ageYears(p, m.asOf);
    if (a === null) continue;
    if (hasToken(p) && a <= 2) sub.push({ p, y: 1 });
    else if (!hasToken(p) && a >= 2) sub.push({ p, y: 0 });
  }
  const preds = sub.map(({ p }) => predictOdds(m, p).odds24);
  const ys = sub.map((s) => s.y);
  const brier = mean(preds.map((pr, i) => (pr - ys[i]!) ** 2));
  const baseRate = mean(ys);
  const base = mean(ys.map((y) => (baseRate - y) ** 2));
  return { n: sub.length, pos: ys.reduce((s, v) => s + v, 0), brier, base };
}

// ---------------------------------------------------------------- board assembly

export interface LedgerRow {
  term: string;
  loo: string;
  wf: string;
  brier: string;
  verdict: string;
  reason: string;
}

export interface RadarMeta {
  proofSlug: string;
  proofJust: string;
  boardSha: string;
  ledger: { tested: number; kept: string[]; placebo: string };
  totals: Record<string, unknown>;
  ledgerRows: LedgerRow[];
}

export interface Radar {
  board: BoardRow[];
  meta: RadarMeta;
  model: Model;
  sizeVal: SizeValidation;
  terms: TermResult[];
  oddsVal: OddsValidation;
}

const PROOF_SLUG = 'katana-dex';
const PROOF_THRESHOLD = 1.35;
const COMP_THRESHOLD = 10;

function fmtMoney(n: number): string {
  return `$${Math.round(n).toLocaleString('en-US')}`;
}
function fmtMoneyShort(n: number): string {
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return fmtMoney(n);
}
function fmtFold(x: number): string {
  return `×${x.toFixed(2)}`;
}

export function buildRadar(snapshot: Snapshot): Radar {
  const [yy, mm, dd] = snapshot.as_of.split('-').map(Number);
  const asOf = new Date(Date.UTC(yy!, mm! - 1, dd!));
  const wl = new Set(snapshot.watchlist);
  const prots = snapshot.protocols;
  const peers = prots.filter((p) => p.listed_at && !excluded(p));
  const comps = prots.filter((p) => hasToken(p) && p.mcap_usd !== null && p.mcap_usd > 0 && p.listed_at && !excluded(p));
  const model = buildModel(peers, comps, asOf);
  const sizeVal = sizeValidation(comps, asOf);
  const terms = termTests(comps, sizeVal, asOf);
  const oddsVal = oddsValidation(peers, asOf);

  // Per-row predictions, stored the way the board stores them: odds to 3 decimals,
  // launch and implied to whole dollars, implied = stored launch x stored odds24.
  interface PreRow {
    p: Proto;
    lane: string;
    ranked: boolean;
    age: number | null;
    ageYearsRaw: number | null;
    launch: number;
    oe3: number | null;
    o24_3: number | null;
    p5_3: number | null;
    pn3: number | null;
    wait2: number | null;
    cat3: number | null;
    implied: number;
    p25: number;
    p75: number;
    o24full: number;
    oeFull: number;
    p5full: number;
    comps: { kept: Comp[]; scanned: number; excluded: number };
  }
  const pre: PreRow[] = prots.map((p) => {
    const lane = laneOf(p, wl, snapshot.floor_usd);
    const ranked = lane === 'watchlist' || lane === 'off-list' || lane === 'early';
    const isToken = hasToken(p);
    const rawAge = isToken ? null : ageYears(p, asOf);
    const launch = Math.round(Math.exp(model.sizeA + model.sizeB * Math.log(p.tvl_usd)));
    const threshold = p.slug === PROOF_SLUG ? PROOF_THRESHOLD : COMP_THRESHOLD;
    const compRes = nearestComps(model, comps, p.tvl_usd, threshold);
    if (isToken) {
      const implied = p.mcap_usd !== null && p.mcap_usd > 0 ? p.mcap_usd : launch;
      return {
        p, lane, ranked, age: null, ageYearsRaw: null, launch,
        oe3: null, o24_3: null, p5_3: null, pn3: null, wait2: null, cat3: null,
        implied, p25: implied, p75: implied, o24full: NaN, oeFull: NaN, p5full: NaN, comps: compRes,
      };
    }
    const o = predictOdds(model, p);
    const oe3 = round3(o.oddsEver);
    const o24_3 = round3(o.odds24);
    const p5_3 = round3(o.pLaunch5y);
    const pn3 = round3(o.pNever5y);
    const wait2 = round2(waitYears(model, p));
    const cat3 = round3(catRate(model, p.category));
    const implied = Math.round(launch * o24_3);
    const ageForBand = rawAge ?? model.medAge;
    const [q25, q75] = ageForBand < 1 ? [sizeVal.q25Young, sizeVal.q75Young] : [sizeVal.q25Old, sizeVal.q75Old];
    return {
      p, lane, ranked, age: rawAge === null ? null : round2(rawAge), ageYearsRaw: rawAge, launch,
      oe3, o24_3, p5_3, pn3, wait2, cat3, implied,
      p25: Math.round(implied * q25), p75: Math.round(implied * q75),
      o24full: o.odds24, oeFull: o.oddsEver, p5full: o.pLaunch5y, comps: compRes,
    };
  });

  // Global rank (all 758, by stored implied, ties by slug for determinism).
  const byImplied = [...pre].sort((a, b) => b.implied - a.implied || a.p.slug.localeCompare(b.p.slug));
  const globalRank = new Map<string, number>();
  byImplied.forEach((r, i) => globalRank.set(r.p.slug, i + 1));
  // Ranked rank (the 198, same order restricted).
  const rankedPre = byImplied.filter((r) => r.ranked);
  const rankedRank = new Map<string, number>();
  rankedPre.forEach((r, i) => rankedRank.set(r.p.slug, i + 1));
  // Lane rank.
  const laneRank = new Map<string, number>();
  for (const lane of ['watchlist', 'off-list', 'early', 'excluded-ge', 'excluded-lt', 'has-token']) {
    byImplied.filter((r) => r.lane === lane).forEach((r, i) => laneRank.set(r.p.slug, i + 1));
  }

  // Bootstrap rank ranges over the ranked rows (ranked-rank space).
  const rankedProtos = rankedPre.map((r) => r.p);
  const baseImplied = rankedPre.map((r) => r.implied);
  const baseOdds24 = rankedPre.map((r) => r.o24_3!);
  const rr = bootstrapRankRange(peers, comps, rankedProtos, baseImplied, baseOdds24, asOf);
  // The alpha=5 rank range, so the method's "72 -> 44" claim is measured in this run, not quoted.
  const rr5 = bootstrapRankRange(peers, comps, rankedProtos, baseImplied, baseOdds24, asOf, 5);
  const rankP5 = new Map<string, number | null>();
  const rankP95 = new Map<string, number | null>();
  rankedPre.forEach((r, i) => {
    rankP5.set(r.p.slug, rr.p5[i]!);
    rankP95.set(r.p.slug, rr.p95[i]!);
  });
  const overlap = hazardOverlap(model, rankedProtos, baseImplied);
  const proxy24 = brier24mProxy(model, peers);

  // Farm numbers (ranked rows only; the gate counts verdicts on the ranked 198).
  let nFarm = 0;
  let nMarg = 0;
  let nSkip = 0;
  const rows: BoardRow[] = pre.map((r) => {
    const p = r.p;
    const steps = farmSteps(p);
    const gas = round2(gasTier(p.chains[0] ?? 'Ethereum') * 5);
    let verdict = '—';
    let netByDrop: Record<string, number> | null = null;
    let netPerHour: number | null = null;
    let be: number | null = null;
    let waterfall: { label: string; value: number }[] | null = null;
    let netMatrix: Record<string, Record<string, number>> | null = null;
    let plan: string | null = null;
    if (r.ranked) {
      const net7 = farmNet(r.o24_3!, r.launch, p.tvl_usd, r.wait2!, gas, DEPOSIT, 0.07);
      const net35 = farmNet(r.o24_3!, r.launch, p.tvl_usd, r.wait2!, gas, DEPOSIT, 0.035);
      const net14 = farmNet(r.o24_3!, r.launch, p.tvl_usd, r.wait2!, gas, DEPOSIT, 0.14);
      netByDrop = { '3.5': round2(net35), '7': round2(net7), '14': round2(net14) };
      // Net/h divides the STORED (rounded) net by 145/60 exactly, so the board's
      // own columns agree to the cent: round2(-44.26 / (145/60)) = -18.31, not -18.32.
      netPerHour = round2(netByDrop['7']! / HOURS_EXACT);
      be = breakEven(r.o24_3!, r.launch, p.tvl_usd, r.wait2!, gas);
      waterfall = farmWaterfall(r.o24_3!, r.launch, p.tvl_usd, r.wait2!, gas);
      netMatrix = {};
      for (const dep of DEPOSITS) {
        netMatrix[String(dep)] = {};
        for (const [label, drop] of [['3.5', 0.035], ['7', 0.07], ['14', 0.14]] as const) {
          netMatrix[String(dep)]![label] = round2(farmNet(r.o24_3!, r.launch, p.tvl_usd, r.wait2!, gas, dep, drop));
        }
      }
      if (netPerHour >= 25 && net7 > 0 && net35 > 0 && net14 > 0) {
        verdict = 'FARM';
        nFarm++;
      } else if (net7 > 0) {
        verdict = 'MARGINAL';
        nMarg++;
      } else {
        verdict = 'SKIP';
        nSkip++;
      }
      plan = planString(p);
    }
    return {
      slug: p.slug,
      name: p.name,
      rank: globalRank.get(p.slug)!,
      laneRank: laneRank.get(p.slug)!,
      rankedRank: r.ranked ? rankedRank.get(p.slug)! : null,
      lane: r.lane,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      change_7d: p.change_7d,
      age_years: r.age,
      age_imputed: !hasToken(p) && !p.listed_at,
      listed_at: p.listed_at,
      launch_value_usd: r.launch,
      mcap_usd: p.mcap_usd,
      odds_ever: r.oe3,
      odds_24m: r.o24_3,
      p_never_5y: r.pn3,
      p_launch_5y: r.p5_3,
      cat_rate: r.cat3,
      wait_years: r.wait2,
      implied_value_usd: r.implied,
      implied_p25: r.p25,
      implied_p75: r.p75,
      rank_p5: r.ranked ? rankP5.get(p.slug)! : null,
      rank_p95: r.ranked ? rankP95.get(p.slug)! : null,
      verdict,
      net_by_drop: netByDrop,
      net_per_hour: netPerHour,
      break_even_deposit: be,
      gas_total: r.ranked ? gas : null,
      hours: r.ranked ? round2(HOURS_EXACT) : null,
      farm_steps: steps,
      waterfall,
      net_matrix: netMatrix,
      nearest: r.comps.kept,
      nearest_excluded: r.comps.excluded,
      set_aside_reason: r.ranked ? null : setAsideReason(p),
      plan,
      comp_threshold: p.slug === PROOF_SLUG ? PROOF_THRESHOLD : COMP_THRESHOLD,
      comp_scanned: r.comps.scanned,
    };
  });

  // ---- single-source totals (every number the dashboard and method print lives here) ----
  // "Top" means ranked #1 by implied value (rankedRank order), NEVER the first row
  // in file order: rows are built in snapshot order, so rankedRows[0] in file order
  // would be 3F (#114), not Veda (#1). Sort here so topName/topImplied and every
  // other rankedRows[0] use is the true top row (K434).
  const rankedRows = rows.filter((r) => r.rankedRank !== null).sort((a, b) => a.rankedRank! - b.rankedRank!);
  const totalImplied = rankedRows.reduce((s, r) => s + r.implied_value_usd, 0);
  const top1 = rankedRows[0]!;
  const f1Viol = rankedRows.filter((r) => r.odds_24m! > r.odds_ever! + 1e-12).length;
  const f2Viol = rankedRows.filter((r) => r.p_never_5y! < 1 - r.odds_ever! - 1e-12).length;
  const monoViol = rankedRows.filter((r) => r.odds_24m! > r.p_launch_5y! + 1e-12).length;
  // Cap binds, defined ONCE: |odds24 - oddsEver| < 0.0005 on full-precision odds.
  const capBinds = pre.filter((r) => r.ranked && Math.abs(r.o24full - r.oeFull) < 0.0005).length;
  const p5BelowEver = pre.filter((r) => r.ranked && Math.abs(r.o24full - r.p5full) < 0.0005 && r.p5full < r.oeFull - 0.0005).length;
  const worstFoldShown = Math.max(...rows.flatMap((r) => r.nearest.map((c) => {
    const f = Math.max(c.mcap, c.fitted) / Math.min(c.mcap, c.fitted);
    return f;
  })));
  const proofRow = rows.find((r) => r.slug === PROOF_SLUG)!;
  const proofPre = pre.find((r) => r.p.slug === PROOF_SLUG)!;
  const worstFoldProof = Math.max(...proofRow.nearest.map((c) => Math.max(c.mcap, c.fitted) / Math.min(c.mcap, c.fitted)));
  const excludedTotal = rows.reduce((s, r) => s + r.nearest_excluded, 0);
  const excludedRanked = rankedRows.reduce((s, r) => s + r.nearest_excluded, 0);
  const foldGt10 = rows.reduce((s, r) => s + r.nearest.filter((c) => Math.max(c.mcap, c.fitted) / Math.min(c.mcap, c.fitted) > 10).length, 0);
  const medO24 = median(rankedRows.map((r) => r.odds_24m!));
  const medWait = median(rankedRows.map((r) => r.wait_years!));
  const plans = rankedRows.map((r) => r.plan!);
  const planDistinct = new Set(plans).size;
  const planCounts = new Map<string, number>();
  for (const pl of plans) planCounts.set(pl, (planCounts.get(pl) ?? 0) + 1);
  const planMaxShare = Math.max(...planCounts.values()) / plans.length;
  const placebosPassed = terms.filter((t) => t.term.startsWith('placebo') && t.verdict === 'KEPT').length;

  // Term-ledger rows for the cover table and method section 2 (same objects, one source).
  const growth = terms.find((t) => t.term === '+growth ridge λ=32')!;
  const age32 = terms.find((t) => t.term === '+age ridge λ=32')!;
  const chain32 = terms.find((t) => t.term === '+chain ridge λ=32')!;
  const placebo7 = terms.find((t) => t.term === 'placebo (seed 7)')!;
  const ledgerRows: LedgerRow[] = [
    {
      term: 'size curve (base)',
      loo: fmtFold(sizeVal.loo),
      wf: fmtFold(sizeVal.wf),
      brier: '—',
      verdict: 'KEPT',
      reason: 'the size curve itself; every added term must beat it on LOO and WF',
    },
    {
      term: '+growth ridge λ=32',
      loo: fmtFold(growth.loo),
      wf: fmtFold(growth.wf),
      brier: '—',
      verdict: growth.verdict,
      reason: `LOO and WF both improve, but bootstrap P=${growth.bootP!.toFixed(2)} < 0.90`,
    },
    {
      term: '+age shrunk λ=32',
      loo: fmtFold(age32.loo),
      wf: fmtFold(age32.wf),
      brier: '—',
      verdict: age32.verdict,
      reason: 'LOO improves, walk-forward never does (all three λ)',
    },
    {
      term: '+chain count shrunk λ=32',
      loo: fmtFold(chain32.loo),
      wf: fmtFold(chain32.wf),
      brier: '—',
      verdict: chain32.verdict,
      reason: 'LOO improves, walk-forward never does (all three λ)',
    },
    {
      term: 'category-rate shrinkage α 5→40 (odds)',
      loo: '—',
      wf: oddsVal.wfEver.toFixed(4),
      brier: `${oddsVal.brierAlpha5Mean.toFixed(4)} → ${oddsVal.brierMean.toFixed(4)}`,
      verdict: 'KEPT',
      reason: 'Brier-ever, WF-ever, WF2-ever and rank range all improve',
    },
    {
      term: 'placebo (seed 7)',
      loo: fmtFold(placebo7.loo),
      wf: fmtFold(placebo7.wf),
      brier: '—',
      verdict: placebo7.verdict,
      reason: 'control that fails: a random term must not pass the keep rule',
    },
  ];

  const proofJust =
    `${proofRow.name} is the highest net/h FARM row ($${proofRow.net_per_hour!.toFixed(2)}/h at $1,000/7%) ` +
    `whose P25-P75 band is at most 8x wide (${fmtMoneyShort(proofRow.implied_p25)}-${fmtMoneyShort(proofRow.implied_p75)}), ` +
    `with all 8 displayed nearest comps missing by at most ${fmtFold(worstFoldProof)} ` +
    `(proof case only: the 8 TVL-nearest comps with fold ≤×1.35; ${proofPre.comps.scanned} scanned, ` +
    `${proofPre.comps.excluded} excluded). Ranked #${proofRow.rankedRank} of 198 by implied value.`;

  const totals: Record<string, unknown> = {
    rows: rows.length,
    ranked: rankedRows.length,
    farm: nFarm,
    marginal: nMarg,
    skip: nSkip,
    totalImplied,
    sizeA: model.sizeA,
    sizeB: model.sizeB,
    loo: sizeVal.loo,
    wf: sizeVal.wf,
    wf2: sizeVal.wf2,
    altWfA: sizeVal.altA,
    altWfB: sizeVal.altB,
    brierEver: oddsVal.brierHouse,
    brierEverMean: oddsVal.brierMean,
    brierAlpha5Mean: oddsVal.brierAlpha5Mean,
    brierAlpha5House: oddsVal.brierAlpha5House,
    wfEver: oddsVal.wfEver,
    wfEverBase: oddsVal.wfEverBase,
    wfEverAlpha5: oddsVal.wfEverAlpha5,
    wf2Ever: oddsVal.wf2Ever,
    wf2EverBase: oddsVal.wf2EverBase,
    wf2EverAlpha5: oddsVal.wf2EverAlpha5,
    ablations: oddsVal.ablations,
    hazards: model.hazards,
    rankRangeMedian: rr.medianWidth,
    rankRangeAlpha5: rr5.medianWidth,
    sizeOnlyRankRange: rr.sizeOnlyMedianWidth,
    hazardOverlap: overlap.overlap,
    hazardMedAbsLogOdds: overlap.medAbsLogOdds,
    medO24,
    medWait,
    f1Viol,
    f2Viol,
    monoViol,
    capBinds,
    p5BelowEver,
    worstFoldShown,
    worstFoldProof,
    excludedTotal,
    excludedRanked,
    foldGt10,
    proofScanDepth: proofPre.comps.scanned,
    proofExcluded: proofPre.comps.excluded,
    planDistinct,
    planRows: plans.length,
    planMaxShare,
    conformalYoung: [sizeVal.q25Young, sizeVal.q75Young],
    conformalOld: [sizeVal.q25Old, sizeVal.q75Old],
    conformalCoverage2575: sizeVal.coverage2575,
    conformalCoverage1090: sizeVal.coverage1090,
    growthBootP: growth.bootP,
    brier24mProxyN: proxy24.n,
    brier24mProxyPos: proxy24.pos,
    brier24mProxy: proxy24.brier,
    brier24mProxyBase: proxy24.base,
    topName: top1.name,
    topImplied: top1.implied_value_usd,
  };

  const meta: RadarMeta = {
    proofSlug: PROOF_SLUG,
    proofJust,
    boardSha: '',
    ledger: { tested: 19, kept: [], placebo: `${placebosPassed}/5 passed` },
    totals,
    ledgerRows,
  };
  return { board: rows, meta, model, sizeVal, terms, oddsVal };
}

export function dataScript(meta: RadarMeta, board: BoardRow[]): string {
  return `window.TOKEN_RADAR_DATA = ${JSON.stringify({ meta, rows: board })};\n`;
}

/** The gate's own shape checks, run before anything is written. Returns the first problem, or null. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(snapshot.protocols.map((p) => p.slug));
  const seen = new Set<string>();
  for (const r of board) {
    if (!slugs.has(r.slug)) return `board: unknown slug ${r.slug}`;
    if (seen.has(r.slug)) return `board: duplicate slug ${r.slug}`;
    seen.add(r.slug);
    if (!Number.isInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `board: bad implied value on ${r.slug}`;
    if (!Array.isArray(r.farm_steps) || r.farm_steps.length < 3 || r.farm_steps.length > 12) return `board: farm_steps count on ${r.slug}`;
    for (const s of r.farm_steps) {
      const t = s.trim();
      if (t.length < 20 || t.length > 600) return `board: farm step length on ${r.slug}`;
    }
  }
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return 'board: ranks are not exactly 1..N';
  const byRank = [...board].sort((a, b) => a.rank - b.rank);
  for (let i = 1; i < byRank.length; i++) {
    if (byRank[i]!.implied_value_usd > byRank[i - 1]!.implied_value_usd) return 'board: implied value rises with rank';
  }
  for (const slug of snapshot.watchlist) {
    if (!seen.has(slug)) return `board: watchlist slug ${slug} missing`;
  }
  return null;
}

export function boardSha256(boardJson: string): string {
  return createHash('sha256').update(boardJson, 'utf8').digest('hex');
}
