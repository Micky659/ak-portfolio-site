---
title: CalibraGate
no: '01'
dek: A statistically sound CI gate for AI agents. It replays recorded runs offline, corrects the LLM judge with blind human labels, and decides PASS, REGRESSION or INCONCLUSIVE with a confidence interval.
period: '2026'
role: Author
stack: [Python, OpenTelemetry GenAI, PPI++, pytest, GitHub Actions]
links:
  - { label: PyPI, href: 'https://pypi.org/project/calibragate/' }
  - { label: GitHub, href: 'https://github.com/Micky659/calibragate' }
  - { label: Live report, href: 'https://micky659.github.io/calibragate/' }
  - { label: Case-study agent, href: 'https://github.com/Micky659/nordbahn-claims-agent' }
---

## Problem

A pull request cuts an agent's token cost by a third, and the LLM judge says the pass rate fell. Is the drop real, is it noise, and is it the right size? A raw judge pass rate can't answer that. The judge is a noisy instrument with its own false positives and false negatives, and it can be easier to fool on the new version's answers than on the old one's.

## Constraint

The gate runs in CI on every pull request. It can't call a model there: no keys, no network, no cost, and the same answer on every rerun. Human labels are expensive, so it has to work with a few dozen.

## Decision

- **Record once, replay offline.** Agent runs are stored as OpenTelemetry GenAI cassettes. CI replays them, and a strict mode refuses a recording that no longer matches the code. That's PR #4: one reworded sentence in a prompt, and the gate won't judge stale answers.
- **Correct the judge per version.** CalibraGate uses per-version PPI++ on blind human labels. With too few labels it says so and falls back to the raw judge. The replay on the homepage shows that fallback as you move the slider.
- **Decide with a margin.** PASS needs the lower bound of the 95% interval to clear the margin. REGRESSION needs the whole interval below zero. Anything else is INCONCLUSIVE, with an estimate of how many more cases would settle it.
- **Name the step.** For a regression, counterfactual replay restores one step at a time to find the one that caused it.

## Evidence

I built a three-agent claims desk with three tools and 33 hard cases, recorded real model calls once, and opened four pull requests against it. Each was gated by the package installed from PyPI.

- PR #2 trusted the passenger's delay instead of the delay feed. True pass rate 99.2% → 20.2%, 95% CI [−95.8, −62.1] points: REGRESSION. Restoring the resolver repairs 28 of 29 regressions.
- PR #1 dropped the calculator tool. 99.2% → 96.0%, CI [−7.9, +1.6]: it can't rule out a drop beyond the margin, so it blocks.
- PR #3's first push was blocked by the contract. After the fix: 99.2% → 100%, PASS.
- The judge agreed with 55 of 56 blind human labels, Cohen's κ 0.95.

A plain threshold, such as "pass rate above 80%", would have merged #1 and couldn't have told #3's two pushes apart.

## What I'd change

Calibration is only as good as the labels. CalibraGate makes them cheap, but not unnecessary. Counterfactual blame also needs the agent importable in CI, and interventions that reach unrecorded model calls still need a live key.
