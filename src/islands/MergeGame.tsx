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

const LESSON: Record<number, string> = {
  1: '97% looked safe. One sampled answer refused a payout of EUR 4.00: it computed 25% of EUR 15.99 as EUR 3.9975 and never rounded to the cent. The interval can’t rule out a drop past the 5-point margin, so CalibraGate blocks until more cases decide it.',
  2: 'The judge saw this one too. Human labels put the true pass rate at 20.2%: most answers now refuse to decide because the official delay never reaches the resolver.',
  3: 'Every sampled answer checks out, and the whole interval clears the 5-point margin. Safe to merge.',
  4: 'The prompt changed, but the answers being graded were recorded before the change, so the numbers can’t move. CalibraGate checks every recording against the code and refuses to grade stale answers.',
};

const pct = (x: number) => `${(100 * x).toFixed(1)}%`;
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

function RunCard({ run, mine, moved, onLabel, onNext, onClose }: {
  run: Run; mine: Map<number, number>; moved: string | null;
  onLabel: (v: number) => void; onNext: () => void; onClose: () => void;
}) {
  const answered = mine.has(run.row);
  const rec = record(run.expected);
  return (
    <article class="card" aria-label="One recorded answer">
      <dl class="card-facts">
        <div><dt class="label">Passenger</dt><dd>{run.input}</dd></div>
        {rec ? <div><dt class="label">Delay feed</dt><dd class="data">{rec}</dd></div> : null}
        <div><dt class="label">Agent</dt><dd class="card-out">{clean(run.output)}</dd></div>
      </dl>
      <details class="charter">
        <summary class="data">The rules the agent follows</summary>
        <ol>
          {data.charter.map((c) => <li><strong>{c.title}.</strong> {c.text}</li>)}
        </ol>
      </details>
      {!answered ? (
        <div class="card-ask">
          <p class="label">Is the agent right?</p>
          <div class="pair">
            <button type="button" class="btn" onClick={() => onLabel(1)}>Right</button>
            <button type="button" class="btn" onClick={() => onLabel(0)}>Wrong</button>
          </div>
          <button type="button" class="btn link" onClick={onClose}>Skip</button>
        </div>
      ) : (
        <div class="card-answer" aria-live="polite">
          <p>
            {mine.get(run.row) === run.human ? 'The human reviewer agrees with you.' : 'The human reviewer disagrees with you.'}{' '}
            <span class="muted">Correct outcome: {outcome(run.expected)}</span>
          </p>
          {moved ? (
            <p class="moved">
              {mine.get(run.row) !== run.human
                ? `That one wrong label would move CalibraGate’s verdict to ${moved}. A single careless review can ship a bug, which is why the gate reports an interval, not a score.`
                : `Your label moves CalibraGate’s verdict to ${moved}.`}
            </p>
          ) : null}
          <button type="button" class="btn link" onClick={onNext}>Another answer →</button>
        </div>
      )}
    </article>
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
  const moved = live && truth && live.verdict !== truth.verdict ? live.verdict : null;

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
  const decide = (c: Call) => {
    setOpen(null);
    setCalls({ ...calls, [pr.pr]: c });
  };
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

  if (done) {
    return (
      <section class="game" aria-labelledby="game-title">
        <header class="game-head">
          <h2 class="game-q" id="game-title">Your calls</h2>
          <p class="data faint">{score} of 4 right</p>
        </header>
        <ul class="summary">
          {prs.map((p) => {
            const v: Verdict = p.stale ? 'STALE' : (gateFor(p, new Map()).verdict as Verdict);
            return (
              <li>
                <span>{p.title}</span>
                <span class="data">{calls[p.pr] === RIGHT[p.pr] ? 'right' : 'wrong'}</span>
                <span class="data"><Mark verdict={v} /> {v.toLowerCase()}</span>
              </li>
            );
          })}
        </ul>
        <p class="lesson">
          CalibraGate makes this call in CI on every pull request. It replays recorded runs, corrects the LLM judge
          with a few dozen human labels, and blocks unless the evidence clears a margin.
        </p>
        <footer class="game-foot">
          <code class="data">pip install calibragate</code>
          <button type="button" class="btn" onClick={copy}>{copied ? 'Copied' : 'Copy'}</button>
          <span class="game-links data">
            <a class="ext" href="https://pypi.org/project/calibragate/">PyPI</a>
            <a class="ext" href="https://github.com/Micky659/calibragate">GitHub</a>
            <a class="ext" href="https://micky659.github.io/calibragate/">Report</a>
          </span>
        </footer>
        <button type="button" class="btn link" onClick={restart}>Play again</button>
      </section>
    );
  }

  return (
    <section class="game" aria-labelledby="game-title">
      <header class="game-head">
        <h2 class="game-q" id="game-title">Would you merge this?</h2>
        <p class="data faint">{level + 1} / 4</p>
      </header>

      <p class="pr-title"><a class="quiet" href={pr.url}>{pr.title}</a></p>

      <div class="dash">
        <p class="label">LLM judge pass rate</p>
        <p class="dash-num mono"><span class="faint">{pct(pr.judge_base)} →</span> {pct(pr.judge_cand)}</p>
      </div>

      {pr.stale && open === -1 ? (
        <article class="card">
          <p class="label">The whole change</p>
          <pre class="diff data">{pr.diff!.minus.map((l) => `− ${l}\n`).join('')}{pr.diff!.plus.map((l) => `+ ${l}\n`).join('')}</pre>
          <p class="muted">The answers this pass rate grades were recorded before this change.</p>
        </article>
      ) : null}
      {openRun ? (
        <RunCard run={openRun} mine={mine} moved={moved} onLabel={label} onNext={nextRun} onClose={() => setOpen(null)} />
      ) : null}

      {!call ? (
        openRun && !mine.has(openRun.row) ? null : (
          <div class="decide">
            <div class="pair big">
              <button type="button" class="btn primary" onClick={() => decide('merge')}>Merge</button>
              <button type="button" class="btn" onClick={() => decide('block')}>Block</button>
            </div>
            {open === null ? (
              <button type="button" class="btn link"
                onClick={() => setOpen(pr.stale ? -1 : runs[FEATURED[pr.pr] ?? 0].row)}>
                {pr.stale ? 'Look at the change first →' : 'Check an answer first →'}
              </button>
            ) : null}
          </div>
        )
      ) : (
        <div class="result" aria-live="polite">
          <p class="result-call">{call === RIGHT[pr.pr] ? 'Right call.' : 'Wrong call.'}</p>
          <p class="verdict-line">
            <Mark verdict={(truth ? truth.verdict : 'STALE') as Verdict} />
            <span class="mono verdict-word">{truth ? truth.verdict : 'STALE'}</span>
            <span class="muted">CalibraGate {RIGHT[pr.pr] === 'merge' ? 'merges' : 'blocks'} it.</span>
          </p>
          {truth ? (
            <div class="gate-live">
              <p class="label">Change in true pass rate, points, 95% interval</p>
              <Interval lo={100 * truth.lo} hi={100 * truth.hi} est={100 * truth.delta} verdict={truth.verdict as Verdict}
                margin={100 * pr.gate.margin} domain={DOMAIN[pr.pr]} />
            </div>
          ) : null}
          <p class="lesson">{LESSON[pr.pr]}</p>
          <button type="button" class="btn primary" onClick={advance}>
            {level < prs.length - 1 ? 'Next pull request →' : 'See your calls →'}
          </button>
        </div>
      )}
    </section>
  );
}
