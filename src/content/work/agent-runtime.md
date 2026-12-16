---
title: Agent runtime, DLR
no: '02'
dek: A custom Python orchestration runtime for multi-agent analysis products, in production use in a policy advisory project for a German federal ministry. Architecture only; the project and its data aren't public.
period: Aug 2024 – Nov 2026
role: Lead engineer
stack: [Python, Pydantic, vLLM, Ollama, LiteLLM, BM25, RRF, pytest]
links: []
---

## Problem

The institute needed agent pipelines whose output a ministry could act on. That rules out a chat transcript. Every claim has to trace back to a source, every score has to be reproducible, and a person has to sign off before anything leaves the system.

## Constraint

Models had to be swappable between self-hosted and hosted serving. Runs are long, so a failure halfway through can't mean starting over. And the policy content is confidential, which is why this page describes the shape of the system and not its subject.

## Decision

- **A runtime, not a framework.** Plans, checkpoints, quality gates, human-approval gates, replanning and tracing are first-class. A failed gate sends the run back to the planner with the reason attached.
- **One gateway.** A model-agnostic LLM gateway sits over vLLM, Ollama and LiteLLM, so models can change without touching the agents.
- **Schemas everywhere.** Every agent output is a Pydantic schema, with validation retries.
- **Scores the agents can't override.** Deterministic scoring decides; agents explain. Every claim carries a citation, and facts are checked across 4 search providers.
- **Retrieval that ranks well.** BM25 and dense sentence-level search are fused with Reciprocal Rank Fusion and weighted for recency, on multilingual late-chunked embeddings.

## Evidence

- 3 analysis products from ~43 versioned agent prompts, including a 24-agent policy-diagnosis pipeline.
- 8 connectors for news, research and parliamentary sources, including GDELT via BigQuery, Common Crawl News, OpenAlex and Bundestag DIP, plus a Playwright crawler with OCR.
- ~430 automated tests, architecture fitness tests and CI/CD.
- An observability console with step-level tracing, replay and run diffing.

## What I'd change

The evaluation lived inside the platform. CalibraGate is what I built next to make that kind of evaluation portable: record a run, replay it, and let the gate decide.
