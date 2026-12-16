---
title: berlin-twin
no: '05'
dek: Capture a piece of Berlin street space in 3D, propose changes to it, and get an immediate, citable check against the rules that govern that space. The technical core of PartEASYpation / Co-Urban Studio, a DLR research spin-off in development.
period: '2026'
role: Founding team
stack: [COLMAP, GLOMAP, gsplat, Open3D, OpenMVS, three.js, FastAPI, TRELLIS.2]
links: []
---

## Problem

A change to street space, such as a new bench or tree, has to satisfy Berlin street law and DIN standards. The goal: show the change in the real street and check it against those rules immediately, with a citation for every verdict.

## Constraint

The capture had to be a phone video, not a survey. The whole pipeline runs natively on one Windows workstation, without admin rights.

## Decision

One structure-from-motion solve produces two things that share a coordinate frame by construction. One is a **Gaussian splat**, which is what the place looks like. The other is a **dense mesh**, which is what the place is.

The splat is never measured. The mesh is invisible at runtime but is the raycast target. So an inserted bench lands on the real paving, follows the real camber, and hides behind real foreground.

A top-down class raster from the same cloud says which surface is carriageway and which is footway. A deterministic rule engine measures clearances on that raster.

## Evidence

- A 7-stage pipeline, each stage a standalone CLI: frames, camera poses, dense cloud, ground-aligned proxy mesh, splat, surface classes, publish.
- A rule library of 14 rules across 11 object categories, each rule citing its Berlin source.
- Every verdict names the rule and shows measured against required, because a planner has to be able to argue with a specific number.
- A three.js + FastAPI viewer that generates new objects with TRELLIS.2.

## What I'd change

Carriageway and footway are guessed from brightness, and wet asphalt or deep shadow fools that. The fix is ALKIS road-area polygons, which are free for Berlin. The scene isn't georeferenced yet either, so it's a local model rather than a spatial record.
