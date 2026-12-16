// Verdict mark: shape first, colour second. Inline SVG so no gradients are needed.
export type Verdict = 'PASS' | 'REGRESSION' | 'INCONCLUSIVE' | 'STALE';

export default function Mark({ verdict }: { verdict: Verdict }) {
  const cls = `mark ${verdict.toLowerCase()}`;
  if (verdict === 'INCONCLUSIVE') {
    return (
      <svg class={cls} viewBox="0 0 12 12" aria-hidden="true">
        <rect x="0.5" y="0.5" width="11" height="11" fill="none" stroke="currentColor" />
        <path d="M0 9 3 12M0 6 6 12M0 3 9 12M0 0 12 12M3 0 12 9M6 0 12 6M9 0 12 3" stroke="currentColor" stroke-width="1" />
      </svg>
    );
  }
  if (verdict === 'STALE') {
    return (
      <svg class={cls} viewBox="0 0 12 12" aria-hidden="true">
        <rect x="0.5" y="0.5" width="11" height="11" fill="none" stroke="currentColor" />
      </svg>
    );
  }
  return (
    <svg class={cls} viewBox="0 0 12 12" aria-hidden="true">
      <rect width="12" height="12" fill="currentColor" />
    </svg>
  );
}
