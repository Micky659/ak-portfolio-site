// A line-by-line port of calibragate 0.2.0 `stats.py` (raw and PPI++ estimators, and `decide`), so the
// homepage can re-run the gate on a visitor's own labels. It is checked against the Python package on every
// label prefix of the real runs and on random relabellings: same verdicts, reasons, and numbers to 1e-9.

export const Z = 1.959963984540054; // NormalDist().inv_cdf(0.975)

export interface Arm {
  case: number[];
  f: number[];
  xi: number[];
  pi: number[];
  y: number[];
}

export interface Estimate {
  estimate: number;
  lo: number;
  hi: number;
  se: number;
  shareLabels?: number;
}

export interface GateConfig {
  margin: number;
  floor: number | null;
  min_labels: number;
}

export interface GateResult {
  method: 'ppi' | 'raw';
  verdict: 'PASS' | 'REGRESSION' | 'INCONCLUSIVE';
  reason: string;
  base: number;
  cand: number;
  cand_lo: number;
  cand_hi: number;
  delta: number;
  lo: number;
  hi: number;
  needed_cases: number | null;
}

const clip01 = (x: number) => Math.min(1, Math.max(0, x));
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const mean = (xs: number[]) => sum(xs) / xs.length;

function variance(xs: number[]): number {
  if (xs.length < 2) return 0;
  const m = mean(xs);
  return sum(xs.map((x) => (x - m) ** 2)) / (xs.length - 1);
}

function covariance(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  return sum(a.map((x, i) => (x - ma) * (b[i] - mb))) / (a.length - 1);
}

const std = (xs: number[]) => Math.sqrt(variance(xs));

export function clusterMeans(cases: number[], values: number[], n: number): number[] {
  const sums = new Array(n).fill(0);
  const counts = new Array(n).fill(0);
  cases.forEach((c, i) => {
    sums[c] += values[i];
    counts[c] += 1;
  });
  return sums.map((s, i) => s / Math.max(counts[i], 1));
}

function components(arm: Arm, n: number): [number[], number[]] {
  const w = arm.xi.map((x, i) => (x > 0 ? 1 / Math.max(arm.pi[i], 1e-9) : 0));
  const a = arm.f.map((f, i) => f * (1 - w[i]));
  const b = arm.xi.map((x, i) => (x > 0 ? arm.y[i] * w[i] : 0));
  return [clusterMeans(arm.case, a, n), clusterMeans(arm.case, b, n)];
}

function lambda(a: number[], b: number[]): number {
  const varA = a.length > 1 ? variance(a) : 0;
  if (varA <= 1e-12) return 1;
  return Math.min(1, Math.max(0, -covariance(a, b) / varA));
}

export function ppiArm(arm: Arm, n: number): Estimate {
  const [a, b] = components(arm, n);
  const lam = lambda(a, b);
  const psi = a.map((x, i) => lam * x + b[i]);
  const est = mean(psi);
  const se = n > 1 ? std(psi) / Math.sqrt(n) : NaN;
  return { estimate: clip01(est), lo: clip01(est - Z * se), hi: clip01(est + Z * se), se };
}

export function ppiDelta(base: Arm, cand: Arm, n: number): Estimate {
  const [ab, bb] = components(base, n);
  const [ac, bc] = components(cand, n);
  const lb = lambda(ab, bb);
  const lc = lambda(ac, bc);
  const d = ac.map((x, i) => lc * x + bc[i] - (lb * ab[i] + bb[i]));
  const est = mean(d);
  const se = n > 1 ? std(d) / Math.sqrt(n) : NaN;
  const judgeOnly = clusterMeans(cand.case, cand.f, n).map((x, i) => x - clusterMeans(base.case, base.f, n)[i]);
  const vJ = n > 1 ? variance(judgeOnly) : 0;
  const vT = n > 1 ? variance(d) : 0;
  return {
    estimate: est,
    lo: Math.max(-1, est - Z * se),
    hi: Math.min(1, est + Z * se),
    se,
    shareLabels: vT > 0 ? clip01(1 - vJ / vT) : 0,
  };
}

export function rawArm(caseMeans: number[]): Estimate {
  const n = caseMeans.length;
  const est = n ? mean(caseMeans) : NaN;
  const se = n > 1 ? std(caseMeans) / Math.sqrt(n) : NaN;
  return { estimate: est, lo: clip01(est - Z * se), hi: clip01(est + Z * se), se };
}

export function rawDelta(baseMeans: number[], candMeans: number[]): Estimate {
  const d = candMeans.map((x, i) => x - baseMeans[i]);
  const n = d.length;
  const se = n > 1 ? std(d) / Math.sqrt(n) : NaN;
  const est = mean(d);
  return { estimate: est, lo: Math.max(-1, est - Z * se), hi: Math.min(1, est + Z * se), se };
}

const pts = (x: number) => `${x >= 0 ? '+' : '−'}${Math.abs(100 * x).toFixed(1)}`;
const pct = (x: number) => `${(100 * x).toFixed(1)}%`;

export function decide(delta: Estimate, margin: number, n: number, floor: number | null, cand: Estimate, labels: number | null) {
  const { lo, hi, estimate: est } = delta;
  const m = (100 * margin).toFixed(0);
  let verdict: GateResult['verdict'];
  let reason: string;
  if (Number.isNaN(est)) return { verdict: 'INCONCLUSIVE' as const, reason: 'the difference could not be estimated', needed_cases: null };
  if (lo >= -margin) {
    verdict = 'PASS';
    reason = hi < 0
      ? `a small drop is detectable (${pts(est)} pts), but it stays within the ${m}-point non-inferiority margin`
      : `non-inferior: the lower bound ${pts(lo)} pts is above the −${m}-point margin`;
  } else if (hi < 0) {
    verdict = 'REGRESSION';
    reason = `the pass rate dropped: the whole 95% interval [${pts(lo)}, ${pts(hi)}] pts lies below zero`;
  } else {
    verdict = 'INCONCLUSIVE';
    reason = `the interval [${pts(lo)}, ${pts(hi)}] pts spans both the −${m}-point margin and zero; the evidence cannot yet separate a regression from noise`;
  }
  if (floor !== null && !Number.isNaN(cand.estimate)) {
    if (cand.hi < floor) {
      const msg = `candidate pass rate ${pct(cand.estimate)} (CI up to ${pct(cand.hi)}) is below the floor ${(100 * floor).toFixed(0)}%`;
      if (verdict === 'PASS') [verdict, reason] = ['REGRESSION', msg];
    } else if (cand.lo < floor) {
      const msg = `the floor ${(100 * floor).toFixed(0)}% lies inside the candidate interval [${pct(cand.lo)}, ${pct(cand.hi)}]`;
      if (verdict === 'PASS') [verdict, reason] = ['INCONCLUSIVE', msg];
    }
  }
  let needed: number | null = null;
  if (verdict === 'INCONCLUSIVE' && !Number.isNaN(delta.se) && delta.se > 0) {
    const half = (hi - lo) / 2;
    const targets: number[] = [];
    if (est > -margin) targets.push(est + margin);
    if (est < 0) targets.push(-est);
    const target = targets.length ? Math.max(...targets) : 0;
    if (target > 1e-4 && half > 0) needed = Math.max(0, Math.ceil(n * (half / target) ** 2) - n);
  }
  void labels;
  return { verdict, reason, needed_cases: needed };
}

/** What `calibragate eval --method ppi` decides for these arms (raw judge below min_labels). */
export function evaluateGate(base: Arm, cand: Arm, n: number, gate: GateConfig): GateResult {
  const mb = sum(base.xi);
  const mc = sum(cand.xi);
  let d: Estimate, b: Estimate, c: Estimate, method: GateResult['method'];
  if (mb >= gate.min_labels && mc >= gate.min_labels) {
    method = 'ppi';
    d = ppiDelta(base, cand, n);
    b = ppiArm(base, n);
    c = ppiArm(cand, n);
  } else {
    method = 'raw';
    const bm = clusterMeans(base.case, base.f, n);
    const cm = clusterMeans(cand.case, cand.f, n);
    d = rawDelta(bm, cm);
    b = rawArm(bm);
    c = rawArm(cm);
  }
  const dec = decide(d, gate.margin, n, gate.floor, c, mb + mc || null);
  return {
    method, verdict: dec.verdict, reason: dec.reason, base: b.estimate, cand: c.estimate, cand_lo: c.lo,
    cand_hi: c.hi, delta: d.estimate, lo: d.lo, hi: d.hi, needed_cases: dec.needed_cases,
  };
}

/** The candidate arm with human labels on the given rows. */
export function withLabels(cand: Arm, labels: Map<number, number>): Arm {
  const xi = cand.xi.map(() => 0);
  const y = cand.y.map(() => 0);
  labels.forEach((v, row) => {
    xi[row] = 1;
    y[row] = v;
  });
  return { ...cand, xi, y };
}
