import { useMemo, useState } from 'preact/hooks';
import game from '../data/game.json';
import { evaluateGate, withLabels, type Arm, type GateConfig, type GateResult } from '../lib/gate';
import Mark, { type Verdict } from './Mark';
import Interval from './Interval';

// "Would you merge this?" Four real pull requests of a claims agent, in the order that teaches the most.
// Every number comes from src/data/game.json (calibragate 0.2.0 on the recorded runs) or from the
// TypeScript port of its estimator, re-run on the visitor's own labels.

type Run = { row: number; case: string; judge: number; human: number; input: string; expected: string; output: string };
// The stale PR (#4) has no arms, runs or gate: every use below is guarded by `pr.stale`.
interface PR {
  pr: number; title: string; change: string; url: string; cases: number;
  judge_base: number; judge_cand: number; gate: GateConfig; base: Arm; cand: Arm; runs: Run[];
  stale?: boolean; diff?: { minus: string[]; plus: string[] };
}
type Call = 'merge' | 'block';

const data = game as unknown as { prs: PR[]; charter: { id: string; title: string; text: string }[] };
const ORDER = [1, 2, 3, 4];
const prs = ORDER.map((n) => data.prs.find((p) => p.pr === n)!);
const RIGHT: Record<number, Call> = { 1: 'block', 2: 'block', 3: 'merge', 4: 'block' };
const FEATURED: Record<number, number> = { 1: 2, 2: 2, 3: 6 };
const DOMAIN: Record<number, [number, number]> = { 1: [-35, 10], 2: [-100, 10], 3: [-30, 12] };
const masterF = data.prs[0].base.f;

const LESSON: Record<number, string> = {
  1: '97% looked safe. One sampled answer refused a payout of EUR 4.00: it computed 25% of EUR 15.99 as EUR 3.9975 and never rounded to the cent (charter §8). The interval can’t rule out a drop past the 5-point margin, so the gate blocks until more cases decide it.',
  2: 'The judge saw this one too. The labels put the true pass rate at 20.2%: most answers now refuse to decide because the official delay never reaches the resolver. Restoring the resolver repairs 28 of 29 regressed cases.',
  3: 'Every sampled answer checks out, and the lower bound clears the 5-point margin. Its first push was blocked by the contract; this is the fix.',
  4: 'The prompt changed, but the answers are main’s old recordings, so the numbers can’t move. CalibraGate checks every recording against the code first and refuses to grade stale answers.',
};

const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
const pts = (x: number) => (100 * x).toFixed(1).replace('-', '−');
const clean = (s: string) => s.replace(/\*\*/g, '');
const outcome = (s: string) => s.replace(/\s*Must cite \[doc:charter-\d\]\.?/, '');
function record(expected: string): string | null {
  const m = expected.match(/\(official delay (\d+) min, cause: ([^)]+)\)/);
  return m ? `Official delay ${m[1]} min · ${m[2]}` : null;
}

function gateFor(pr: PR, mine: Map<number, number>): GateResult {
  const labels = new Map<number, number>();
  pr.runs.forEach((r) => labels.set(r.row, mine.has(r.row) ? mine.get(r.row)! : r.human));
  return evaluateGate(pr.base, withLabels(pr.cand, labels), pr.cases, pr.gate);
}

function Grid({ pr, open, mine, onOpen }: { pr: PR; open: number | null; mine: Map<number, number>; onOpen: (row: number) => void }) {
  const f = pr.stale ? masterF : pr.cand.f;
  const sampled = new Map((pr.stale ? [] : pr.runs).map((r) => [r.row, r]));
  return (
    <div class="runs" role="group" aria-label={`${f.length} recorded runs; the outlined ones are in the human-label sample`}>
      {f.map((v, row) => {
        const cls = `cell ${v ? 'pass' : 'fail'}`;
        const run = sampled.get(row);
        if (!run) return <span class={cls} aria-hidden="true" />;
        return (
          <button type="button" class={`${cls} sampled${open === row ? ' open' : ''}${mine.has(row) ? ' mine' : ''}`}
            aria-label={`Sampled run, case ${run.case}, judge ${v ? 'pass' : 'fail'}`} aria-pressed={open === row ? 'true' : 'false'}
            onClick={() => onOpen(row)} />
        );
      })}
    </div>
  );
}

function RunCard({ run, mine, onLabel, onNext, onClose }: {
  run: Run; mine: Map<number, number>; onLabel: (v: number) => void; onNext: () => void; onClose: () => void;
}) {
  const answered = mine.has(run.row);
  const rec = record(run.expected);
  const cited = new Set([...run.output.matchAll(/charter-(\d)/g)].map((m) => `charter-${m[1]}`));
  return (
    <article class="card" aria-label={`Run of case ${run.case}`}>
      <dl class="card-facts">
        <div><dt class="label">Passenger</dt><dd>{run.input}</dd></div>
        {rec ? <div><dt class="label">Delay feed</dt><dd class="data">{rec}</dd></div> : null}
        <div><dt class="label">Agent</dt><dd class="card-out">{clean(run.output)}</dd></div>
        <div>
          <dt class="label">LLM judge</dt>
          <dd class="data">
            {answered ? <><Mark verdict={run.judge ? 'PASS' : 'REGRESSION'} /> {run.judge ? 'pass' : 'fail'}</> : <span class="faint">hidden until you answer</span>}
          </dd>
        </div>
      </dl>
      <details class="charter">
        <summary class="data">The passenger charter, 8 rules</summary>
        <ol>
          {data.charter.map((c) => (
            <li class={cited.has(c.id) ? 'cited' : ''}><span class="mono">§{c.id.slice(-1)}</span> <strong>{c.title}.</strong> {c.text}</li>
          ))}
        </ol>
      </details>
      {!answered ? (
        <div class="card-ask">
          <p class="label">Is the agent right?</p>
          <div class="pair">
            <button type="button" class="btn" onClick={() => onLabel(1)}>Right</button>
            <button type="button" class="btn" onClick={() => onLabel(0)}>Wrong</button>
          </div>
          <button type="button" class="btn link" onClick={onClose}>← Skip it, back to the decision</button>
        </div>
      ) : (
        <div class="card-answer">
          <p class="data">
            You said <strong>{mine.get(run.row) ? 'right' : 'wrong'}</strong>. The human reviewer said{' '}
            <strong>{run.human ? 'right' : 'wrong'}</strong>
            {mine.get(run.row) === run.human ? '.' : ': your label now disagrees with the record.'}
          </p>
          <p class="muted card-ref">Correct outcome: {outcome(run.expected)}</p>
          <button type="button" class="btn link" onClick={onNext}>Another sampled run →</button>
        </div>
      )}
    </article>
  );
}

function GateLine({ pr, g, mine, was }: { pr: PR; g: GateResult; mine: Map<number, number>; was?: string }) {
  const n = pr.runs.length;
  const yours = [...mine.keys()].length;
  return (
    <div class="gate-live" aria-live="polite">
      {was && was !== g.verdict ? (
        <p class="moved">Your label{yours > 1 ? 's' : ''} moved the gate from {was} to {g.verdict}.</p>
      ) : null}
      <p class="label">
        Gate · {n} sampled labels{yours ? `, ${yours} of them yours` : ''} · PPI++
      </p>
      <Interval lo={100 * g.lo} hi={100 * g.hi} est={100 * g.delta} verdict={g.verdict as Verdict}
        margin={100 * pr.gate.margin} domain={DOMAIN[pr.pr]} />
      <p class="verdict-line">
        <Mark verdict={g.verdict as Verdict} />
        <span class="mono verdict-word">{g.verdict}</span>
        <span class="muted">{g.reason}</span>
      </p>
    </div>
  );
}

export default function MergeGame() {
  const [level, setLevel] = useState(0);
  const [calls, setCalls] = useState<Record<number, Call>>({});
  const [open, setOpen] = useState<number | null>(null);
  const [labels, setLabels] = useState<Record<number, Map<number, number>>>({});
  const [copied, setCopied] = useState(false);

  const done = level >= prs.length;
  const pr = prs[Math.min(level, prs.length - 1)];
  const mine = labels[pr.pr] ?? new Map<number, number>();
  const call = calls[pr.pr];
  const live = useMemo(() => (pr.stale ? null : gateFor(pr, mine)), [pr, mine]);
  const truth = useMemo(() => (pr.stale ? null : gateFor(pr, new Map())), [pr]);
  const runs = pr.stale ? [] : pr.runs;
  const openRun = runs.find((r) => r.row === open) ?? null;
  const score = ORDER.filter((n) => calls[n] === RIGHT[n]).length;

  const label = (v: number) => {
    if (open === null) return;
    const next = new Map(mine);
    next.set(open, v);
    setLabels({ ...labels, [pr.pr]: next });
  };
  const nextRun = () => {
    const i = runs.findIndex((r) => r.row === open);
    const rest = [...runs.slice(i + 1), ...runs.slice(0, i)];
    const pick = rest.find((r) => !mine.has(r.row)) ?? rest[0];
    if (pick) setOpen(pick.row);
  };
  const decide = (c: Call) => setCalls({ ...calls, [pr.pr]: c });
  const advance = () => {
    setOpen(null);
    setLevel(level + 1);
  };
  const restart = () => {
    setCalls({});
    setLabels({});
    setOpen(null);
    setLevel(0);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText('pip install calibragate');
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard unavailable: the command stays selectable */
    }
  };

  const foot = (
    <footer class="game-foot">
      <code class="data">$ pip install calibragate</code>
      <button type="button" class="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
      <span class="game-links data">
        <a class="ext" href="https://pypi.org/project/calibragate/">PyPI</a>
        <a class="ext" href="https://github.com/Micky659/calibragate">GitHub</a>
        <a class="ext" href="https://micky659.github.io/calibragate/">Report</a>
      </span>
    </footer>
  );

  const progress = (
    <ol class="progress" aria-label="Your calls">
      {ORDER.map((n, i) => {
        const c = calls[n];
        const state = c ? (c === RIGHT[n] ? 'right' : 'wrong') : i === level ? 'now' : 'todo';
        return <li class={state}><span class="sr-only">PR {n}: {state}</span></li>;
      })}
    </ol>
  );

  if (done) {
    return (
      <section class="game" aria-labelledby="game-title">
        <header class="game-head">
          <p class="label" id="game-title"><span class="live-dot" aria-hidden="true" /> §00 Would you merge this?</p>
          {progress}
        </header>
        <p class="game-score"><span class="mono">{score}/4</span> right calls.</p>
        <p class="muted">CalibraGate makes these calls in CI, on every pull request: recorded runs, a judge corrected by a few dozen human labels, and an interval instead of a threshold.</p>
        <ul class="summary">
          {prs.map((p) => {
            const v: Verdict = p.stale ? 'STALE' : (gateFor(p, new Map()).verdict as Verdict);
            return (
              <li>
                <span class="mono">#{p.pr}</span>
                <span>{p.title}</span>
                <span class="data">you: {calls[p.pr]} {calls[p.pr] === RIGHT[p.pr] ? '✓' : '✗'}</span>
                <span class="data"><Mark verdict={v} /> {v}</span>
              </li>
            );
          })}
        </ul>
        <button type="button" class="btn link" onClick={restart}>Play again</button>
        {foot}
      </section>
    );
  }

  return (
    <section class="game" aria-labelledby="game-title">
      <header class="game-head">
        <p class="label" id="game-title"><span class="live-dot" aria-hidden="true" /> §00 Would you merge this?</p>
        <p class="label">PR {level + 1} of 4</p>
        {progress}
      </header>

      <div class="pr-head">
        <p class="label"><a class="quiet" href={pr.url}>nordbahn-claims-agent · pull request #{pr.pr}</a></p>
        <p class="pr-title">{pr.title}</p>
        <p class="muted pr-change">{pr.change}</p>
      </div>

      <div class="dash">
        <p class="label">Eval pass rate, LLM judge</p>
        <p class="dash-num mono">
          <span class="dash-main">main {pct(pr.judge_base)}</span> → PR {pct(pr.judge_cand)}
        </p>
      </div>

      <Grid pr={pr} open={open} mine={mine} onOpen={(r) => setOpen(open === r ? null : r)} />
      <p class="legend data">
        <span><Mark verdict="PASS" /> judge pass</span>
        <span><Mark verdict="REGRESSION" /> judge fail</span>
        {pr.stale ? <span>33 cases × 3 runs, recorded before this change</span> : <span><span class="ring" aria-hidden="true" /> {runs.length} sampled for a human: open one</span>}
      </p>

      {pr.stale && open === -1 ? (
        <article class="card">
          <p class="label">The whole diff, railclaim/pipeline.py</p>
          <pre class="diff data">{pr.diff!.minus.map((l) => `− ${l}\n`).join('')}{pr.diff!.plus.map((l) => `+ ${l}\n`).join('')}</pre>
          <p class="muted">The recordings in this branch are main’s, unchanged.</p>
        </article>
      ) : null}
      {openRun ? <RunCard run={openRun} mine={mine} onLabel={label} onNext={nextRun} onClose={() => setOpen(null)} /> : null}
      {openRun && mine.size && live && !call ? <GateLine pr={pr} g={live} mine={mine} was={truth?.verdict} /> : null}

      {!call && openRun && !mine.has(openRun.row) ? null : !call ? (
        <div class="decide">
          <div class="pair big">
            <button type="button" class="btn primary" onClick={() => decide('merge')}>Merge</button>
            <button type="button" class="btn" onClick={() => decide('block')}>Block</button>
          </div>
          {open === null ? (
            <button type="button" class="btn link"
              onClick={() => setOpen(pr.stale ? -1 : FEATURED[pr.pr] !== undefined ? runs[FEATURED[pr.pr]].row : runs[0].row)}>
              {pr.stale ? 'Read the diff first →' : 'Check a run first →'}
            </button>
          ) : null}
        </div>
      ) : (
        <div class="result" aria-live="polite">
          <p class="result-call">
            {call === RIGHT[pr.pr] ? 'Right call.' : 'Wrong call.'}{' '}
            <span class="muted">CalibraGate {RIGHT[pr.pr] === 'merge' ? 'merges' : 'blocks'} it.</span>
          </p>
          {truth ? (
            <>
              <GateLine pr={pr} g={truth} mine={new Map()} />
              <p class="data result-rates">
                True pass rate main {pct(truth.base)} → PR {pct(truth.cand)}
                {mine.size && live && live.verdict !== truth.verdict ? (
                  <span class="muted"> · with your labels the gate would say {live.verdict} ({pts(live.lo)} to {pts(live.hi)} pts)</span>
                ) : null}
              </p>
            </>
          ) : (
            <p class="verdict-line">
              <Mark verdict="STALE" />
              <span class="mono verdict-word">STALE RECORDING</span>
              <span class="muted">strict replay refuses to grade answers recorded before the change</span>
            </p>
          )}
          <p class="lesson">{LESSON[pr.pr]}</p>
          <button type="button" class="btn primary" onClick={advance}>
            {level < prs.length - 1 ? 'Next pull request →' : 'See your score →'}
          </button>
        </div>
      )}
      {foot}
    </section>
  );
}
