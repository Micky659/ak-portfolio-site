---
title: Text-to-3D scene generation
no: '04'
dek: M.Sc. thesis, graded 1.0. LLM spatial planning with a geometric verifier, a modified MeshGPT transformer, and a texturing module with a fast mode and a high-quality mode.
period: '2025'
role: Author
stack: [PyTorch, MeshGPT, FlashAttention, LFQ, Ollama, TEXTure, ShapeNet, three.js]
links:
  - { label: Pipeline, href: 'https://github.com/Micky659/text-to-3D-Pipeline' }
  - { label: Mesh transformer, href: 'https://github.com/Micky659/Text-to-3D-MeshTransformer' }
---

## Problem

Text-to-3D scene tools trade speed against control. Retrieval assembles scenes quickly but only from a fixed asset library. Neural rendering looks photoreal but is slow and can't be edited object by object.

## Constraint

Every object had to be a real, editable mesh, generated rather than retrieved, and a full scene had to come back in minutes.

## Decision

- **Plan, then verify.** An LLM places objects in a room. A deterministic verifier checks bounds and collisions and sends a precise error report back to the LLM until the layout is valid.
- **A faster mesh transformer.** I modified MeshGPT with LFQ quantization, FlashAttention and a two-stage coarse-to-fine decoder.
- **Two texturing modes.** Generate-and-map takes 5–8 s per object, with visible artifacts. Diffusion takes 60–90 s per object and gives better materials. You pick per run.
- **Edit, don't regenerate.** An editor agent can regenerate one object's mesh, move it, or retexture it, without touching the rest of the scene.

## Evidence

- Mesh inference 39% faster for chairs (24.18 s → 14.78 s) and 29% faster for tables (24.53 s → 17.45 s) than MeshGPT.
- FID 17.55 → 11.86 for chairs and 17.17 → 9.69 for tables, which is 32–44% better.
- Meshes with 35–44% fewer polygons.
- Across 40 scenes: 1–5 minutes with mapping-based texturing, 4–17 minutes with diffusion. Precision and recall are 100% for 1–3 object scenes and 75% for 8–12.
- In a station waiting-room case study, three edits took 85 s against 153 s for the first generation, which is 56%.

## What I'd change

ShapeNet limits diversity, so coverage stays low and 1-NNA stays high. I'd train on Objaverse with CLIP-aligned descriptions. The planner supports only single rectangular rooms and takes 68–90% of total latency, so it's the bottleneck to work on next.
