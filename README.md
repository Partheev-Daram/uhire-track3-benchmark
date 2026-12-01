# Uhire Track 03 — Competitive & Pricing Benchmark

Deliverable 1 of 3 for the Uhire x IIM Indore live project, Track 3 (Portal Productisation): decide whether Uhire's internal recruitment portal can be sold externally, to whom, and at what price.

## What's here

- `index.html` — the interactive comparison matrix + positioning map. Self-contained, no build step: open it directly in a browser, or publish it anywhere static HTML is served.
- `data/competitors.json` — the single source of truth: 15 ATS/CRM/HR-suite players researched (7 Tier 1 close comparables, 5 Tier 2 Indian AI-ATS entrants, 3 Tier 3 HR suites), plus Uhire's own portal feature profile. Pricing, features, GTM, gaps and sources per player. `index.html` reads this data inline (embedded at build time) — edit the JSON and re-embed to update the page.

A live, already-published copy of this page: https://claude.ai/artifact/M44S3YiN7mz9pcqsUC6uVi

## Background

Uhire is a boutique analytics/AI/risk recruiting firm ("six domains, nothing else") that built an internal recruitment portal for its own recruiters. This track assesses whether that portal has legs as a standalone product. The research plan (tiered research approach, data schema, build sequence) was drafted as a living doc here: https://claude.ai/artifact/Y36YebLMJJR3D6kMKsqamw

## Status

- [x] Research plan drafted
- [x] Tiered research complete (Tier 1 full teardown, Tier 2/3 lighter pass) — all pricing checked 2026-12-01, sourced to vendor pages + G2/Capterra
- [x] `competitors.json` built
- [x] Interactive matrix + positioning map built and published
- [ ] Short deck (6-8 slides) wrapping the narrative and recommendation — **next step**
- [ ] Deliverable 2: product definition (MVP vs v1, what's internal vs sellable) — feeds from the workflow-mapped gaps in `competitors.json`
- [ ] Deliverable 3: 3-year business case (Excel) — feeds from the pricing-architecture comparison and positioning map

## Known gaps / open questions

- Several players publish no pricing (Ceipal, iSmartRecruit, TurboHire, TalentRecruit, Zwayam, Naukri RMS, Darwinbox, PeopleStrong) — shown honestly as "on quote" rather than estimated.
- Two open decisions flagged for the team: (1) should the positioning map use price × feature-depth or price × segment-fit as its axes, and (2) does the client want the interactive page shared as a live link or only shown in the room.
- The pricing calculator (plug in seat count, see Uhire priced under 2-3 models) was scoped as a stretch goal and was not built in this pass.

## Working on this in Claude Code

This folder has no other tooling assumptions — `index.html` is plain HTML/CSS/JS, `data/competitors.json` is plain JSON. To extend it:
- Add/edit a competitor entry in `data/competitors.json` (see the existing entries for the schema: name, tier, type, segment, website, pricing, feature_depth, features, gtm, gaps, sources).
- Re-run the embed step to inline the updated JSON into `index.html`'s `<script type="application/json" id="data">` block (or just hand-edit that block directly — it's valid standalone JSON).
- The deck (not yet built) should read from the same `data/competitors.json` so the two never disagree — see the build plan doc linked above for the slide-by-slide outline.
