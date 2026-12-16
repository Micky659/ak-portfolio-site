import { useState } from 'preact/hooks';

// Anonymised: architecture shapes and counts only. No client, ministry, prompt or data.
type Stage = { id: string; name: string; body: string; gate?: boolean };

const STAGES: Stage[] = [
  { id: 'plan', name: 'Plan', body: 'A planner turns the brief into a plan of steps. Every step is checkpointed, so a run resumes instead of restarting.' },
  { id: 'retrieve', name: 'Retrieve', body: '8 connectors for news, research and parliamentary sources. BM25 and dense sentence-level search, fused with Reciprocal Rank Fusion and weighted for recency, on multilingual late-chunked embeddings.' },
  { id: 'agents', name: 'Agents', body: 'Up to 24 agents in the policy-diagnosis pipeline, from ~43 versioned prompts across 3 products. Every output is a Pydantic schema; invalid output is retried, not repaired by hand.' },
  { id: 'quality', name: 'Quality gate', gate: true, body: 'Deterministic scoring the agents cannot override. Every claim needs a citation. Facts are checked across 4 search providers.' },
  { id: 'human', name: 'Human gate', gate: true, body: 'A person approves the result before the run continues. Nothing reaches the report without that approval.' },
  { id: 'report', name: 'Report', body: 'The approved result is written with its citations. The run is traced step by step and can be replayed and diffed against earlier runs.' },
];

export default function RuntimeWalk() {
  const [at, setAt] = useState(0);
  const [fail, setFail] = useState(false);
  const stage = STAGES[at];
  const replanned = stage.gate && fail;

  const next = () => {
    if (stage.gate && fail) {
      setAt(0);
      setFail(false);
      return;
    }
    setAt(Math.min(at + 1, STAGES.length - 1));
  };

  return (
    <div class="walk">
      <ol class="walk-rail" aria-label="Runtime stages">
        {STAGES.map((s, i) => (
          <li>
            <button type="button" class={`walk-node${s.gate ? ' gate-node' : ''}`}
              aria-current={i === at ? 'step' : undefined} onClick={() => { setAt(i); setFail(false); }}>
              <span class="mono walk-no">{String(i + 1).padStart(2, '0')}</span>
              <span class="walk-name">{s.name}</span>
            </button>
          </li>
        ))}
      </ol>

      <div class="walk-panel" aria-live="polite">
        <p class="label">
          Stage {String(at + 1).padStart(2, '0')} · {stage.name}
        </p>
        <p class="walk-body">{stage.body}</p>
        {stage.gate ? (
          <div class="walk-gate" role="group" aria-label="Gate outcome">
            <span class="label">Outcome</span>
            <button type="button" class="btn" aria-pressed={!fail ? 'true' : 'false'} onClick={() => setFail(false)}>Pass</button>
            <button type="button" class="btn" aria-pressed={fail ? 'true' : 'false'} onClick={() => setFail(true)}>Fail</button>
            <span class="data muted">
              {replanned ? 'A failed gate sends the run back to the planner, with the reason attached.' : 'The run continues to the next stage.'}
            </span>
          </div>
        ) : null}
        <div class="walk-nav">
          <button type="button" class="btn" onClick={() => { setAt(Math.max(0, at - 1)); setFail(false); }} disabled={at === 0}>
            ← Back
          </button>
          <button type="button" class="btn primary" onClick={next} disabled={at === STAGES.length - 1 && !replanned}>
            {replanned ? '↺ Replan' : 'Next →'}
          </button>
        </div>
        <p class="data faint walk-foot">
          Model-agnostic gateway: vLLM, Ollama, LiteLLM. Architecture only; the project and its data are not public.
        </p>
      </div>
    </div>
  );
}
