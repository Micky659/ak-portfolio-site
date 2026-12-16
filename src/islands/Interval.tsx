import type { Verdict } from './Mark';

const fmt = (n: number) => n.toFixed(1).replace('-', '−');

/** The gate's 95% interval for the change in true pass rate (points), against the margin and zero. */
export default function Interval({ lo, hi, est, verdict, margin, domain }: {
  lo: number; hi: number; est: number; verdict: Verdict; margin: number; domain: [number, number];
}) {
  const [d0, d1] = domain;
  const W = 600;
  const clamp = (v: number) => Math.min(d1, Math.max(d0, v));
  const x = (v: number) => ((clamp(v) - d0) / (d1 - d0)) * W;
  const fill = verdict === 'REGRESSION' ? 'var(--signal)' : verdict === 'PASS' ? 'var(--ink)' : 'url(#hatch)';
  return (
    <svg class="interval" viewBox={`0 0 ${W} 66`} role="img"
      aria-label={`Change in true pass rate ${fmt(est)} points, 95% interval ${fmt(lo)} to ${fmt(hi)}`}>
      <defs>
        <pattern id="hatch" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="4" height="4" fill="var(--paper-2)" />
          <line x1="0" y1="0" x2="0" y2="4" stroke="var(--ink-3)" stroke-width="1.5" />
        </pattern>
      </defs>
      <line x1="0" x2={W} y1="30" y2="30" stroke="var(--rule)" />
      <line x1={x(-margin)} x2={x(-margin)} y1="12" y2="48" stroke="var(--ink-3)" stroke-dasharray="2 3" />
      <text x={x(-margin)} y="8" class="ax" text-anchor="end">{`−${margin} margin`}</text>
      <line x1={x(0)} x2={x(0)} y1="12" y2="48" stroke="var(--ink)" />
      <text x={x(0)} y="8" class="ax" text-anchor="start" dx="4">0</text>
      <rect class="interval-bar" x={x(lo)} y="22" width={Math.max(2, x(hi) - x(lo))} height="16" fill={fill}
        stroke={verdict === 'INCONCLUSIVE' ? 'var(--ink-3)' : 'none'} />
      <line x1={x(est)} x2={x(est)} y1="16" y2="44" stroke="var(--paper-2)" stroke-width="2" />
      <text x={x(lo)} y="62" class="ax" text-anchor={x(lo) < 40 ? 'start' : 'middle'}>{fmt(lo)}</text>
      <text x={x(hi)} y="62" class="ax" text-anchor={x(hi) > W - 40 ? 'end' : 'middle'}>{fmt(hi)}</text>
    </svg>
  );
}
