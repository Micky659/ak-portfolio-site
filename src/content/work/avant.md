---
title: Avant AI Platform
no: '03'
dek: Agent pipelines you plan, approve and audit. Describe a research or decision goal; a planner designs the pipeline; you edit and approve every part; the orchestrator runs it with citations, guardrails and human gates.
period: '2026'
role: Author
stack: [Python, FastAPI, Anthropic and OpenAI-compatible APIs, BM25, RRF, NetworkX, Docker, Caddy]
links:
  - { label: Open Avant, href: 'https://avant.akshatkothari.dev' }
  - { label: GitHub, href: 'https://github.com/Micky659/avant-ai-platform' }
---

## Problem

Most agent tools either hide the plan or let the model write it freely. For research and decision work you want both: a model that proposes a sensible pipeline, and a person who can read, change and approve every step before it runs.

## Constraint

Anyone should be able to try it. So it runs with no key at all in simulation mode, with a hosted demo key for one trial run, or with your own Anthropic or OpenAI-compatible key.

## Decision

- **Planner → critic → policy engine.** The planner proposes; a critic agent reviews. A deterministic policy engine repairs and validates on every save: steps from the catalogue only, tools on the whitelist, parameters clamped, dependencies valid, at least one human gate.
- **A compiled, inspectable run spec.** Every step is bound to a prewritten function, and every prompt is rendered from a template. A locked guardrail block is appended to each prompt. Agent instructions can be edited; role prompts and guardrails can't.
- **Methods the planner chooses from.** Fixed, sentence-aware, semantic or late chunking. BM25 plus dense retrieval fused with Reciprocal Rank Fusion. An optional co-occurrence knowledge graph with Louvain themes and PageRank. A stakeholder council under a chosen protocol.
- **Guards on the way out.** Prompt-injection and SSRF guards, and a sentence-level citation verifier.

## Evidence

It's live at avant.akshatkothari.dev, deployed with Docker and Caddy on a single always-on VM.

## What I'd change

Simulation mode shows the workflow, not model quality. Lexical citation support is a screening signal, not proof; the stricter option adds an LLM judge. Council members are simulations informed by your sources, not statements of real organisations.
