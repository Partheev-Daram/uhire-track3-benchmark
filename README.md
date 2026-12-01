# Uhire Track 03 — Competitive & Pricing Benchmark

Deliverable 1 of 3 for the Uhire x IIM Indore live project, Track 3 (Portal Productisation): decide whether Uhire's internal recruitment portal can be sold externally, to whom, and at what price.

## What's here

- `index.html` — the interactive comparison matrix + positioning map. Self-contained, no build step: open it directly in a browser, or publish it anywhere static HTML is served.
- `data/competitors.json` — the single source of truth: 15 ATS/CRM/HR-suite players researched (7 Tier 1 close comparables, 5 Tier 2 Indian AI-ATS entrants, 3 Tier 3 HR suites), plus Uhire's own portal feature profile. Pricing, features, GTM, gaps and sources per player. `index.html` carries an embedded copy of this file — edit the JSON and re-embed to update the page.

A previously published copy of this page: https://claude.ai/artifact/M44S3YiN7mz9pcqsUC6uVi — it has not been republished since the corrections below, so treat it as out of date (it still carries the withdrawn claims).

## 3D site (local only)

`web/` is a React + Three.js version of the benchmark that reads `data/competitors.json` directly. First time: `npm --prefix web install`. Start: `npm --prefix web run dev`, then open http://localhost:5173. Do not share a production build (`web/dist`); it contains the NDA-covered data.

## Background

Uhire is a boutique analytics/AI/risk recruiting firm ("six domains, nothing else") that built an internal recruitment portal for its own recruiters. This track assesses whether that portal has legs as a standalone product. The research plan (tiered research approach, data schema, build sequence) was drafted as a living doc here: https://claude.ai/artifact/Y36YebLMJJR3D6kMKsqamw

## Status

- [x] Research plan drafted
- [x] Tiered research complete (Tier 1 full teardown, Tier 2/3 lighter pass) — dated 2026-12-01, sourced to vendor pages plus some third-party and review listings
- [x] Correction pass (2026-12-01): sales/BD CRM claim, feature scoring, Zoho and Keka pricing, map and filters. Open items listed under "What remains unverified"
- [x] `competitors.json` built
- [x] Interactive matrix + positioning map built (corrected version not yet republished)
- [ ] Short deck (6-8 slides) wrapping the narrative and recommendation — **next step**
- [ ] Deliverable 2: product definition (MVP vs v1, what's internal vs sellable) — feeds from the workflow-mapped gaps in `competitors.json`
- [ ] Deliverable 3: 3-year business case (Excel) — feeds from the pricing-architecture comparison and positioning map

## Scoring rubrics

Both are defined in the top-level `rubrics` key of `competitors.json`.

- `feature_depth` (0–5): count of sourcing, screening, interview scheduling, reporting and client portal in `features`. AI and BD CRM do not count. Features limited to higher or quote-only tiers still count. Uhire scores 4 (no client portal). Recruit CRM, Recruiterflow, Manatal, iSmartRecruit, Zoho Recruit and Pitch N Hire score 5.
- `segment_fit` (0–3): fit to specialist search, an analyst judgement from public positioning. 3 = headline positioning names executive/specialist search or search firms (an industry-menu entry alone does not count); 2 = agencies/headhunters generally; 1 = staffing/RPO among mainly other audiences; 0 = not aimed at external recruiters.
- A missing feature tag means "not found on the pages checked", not proven absent.

## Corrected findings (use these in the deck)

- **Withdrawn:** that no competitor offers a sales CRM for the agency's own business development. A BD/sales CRM is advertised by [Recruit CRM](https://help.recruitcrm.io/en/articles/4453907-deals-pipeline), [Recruiterflow](https://recruiterflow.com/crm), [Bullhorn](https://www.bullhorn.com/pricing/) (Pro and Front Office Growth upwards, both quote-only), [Manatal](https://www.manatal.com/features/recruitment-crm), [iSmartRecruit](https://www.ismartrecruit.com/features) (lead/sales management; no staged deal pipeline found) and [Ceipal](https://explore.ceipal.com/). For Zoho, no deal pipeline was found inside Recruit; deals are handled in [Zoho CRM](https://help.zoho.com/portal/en/kb/recruit/integrations/zoho-apps/zoho-crm/articles/overview-crm-integration), a separate product.
- **Also not unique:** WhatsApp messaging and emailed or scheduled reports. Auto-cool, the Telegram escalation ladders and the 30-day submission-credit rule were not found on the pages checked; that is not proof of absence. Candidate-ownership windows exist elsewhere in recruiting (for example [Paraform](https://knowledge.paraform.com/articles/5997859648-candidate-ownership)).
- **White space:** the data does not support one. At depth 4–5, published per-seat prices run from $0 to $215. Search-positioned vendors (fit 3) have only two published prices, both starting at $95 or higher (Recruit CRM, Recruiterflow); iSmartRecruit is quote-only. Below $95, Manatal and Zoho Recruit are at depth 5 (Zoho's client portal needs the $90 Enterprise tier). The map therefore highlights no zone. This says nothing either way about demand or willingness to pay, which needs buyer interviews.

## What remains unverified

- **Keka Hire price and billing basis:** [keka.com/pricing](https://www.keka.com/pricing) shows Hire Pro and Advanced with no prices. The data records `flat-monthly` at ~₹2,999 (~$36), but only [one third-party listing](https://www.bestsoftware.co.in/productDetails/keka-hire/) matches the figure, without stating the billing unit. [HROne](https://hrone.cloud/blog/keka-pricing-india/), a competing HR vendor, gives ₹1,500 / ₹2,500 per recruiter. **Get a Keka quote before putting either basis in the deck.** The HR-platform base fee and per-additional-employee charges are third-party figures too. Capterra refused the automated re-check.
- **Zoho Recruit:** Staffing Agency list prices ($30 / $60 / $90) come from [Zoho's help centre](https://help.zoho.com/portal/en/kb/recruit/zoho-recruit-fundamentals/zoho-recruit-editions/articles/staffing-edition-plans), read through an automated page summary; the billing period is not stated. Annual-billing prices ($25 / $50 / $75) are third-party only. Corporate HR prices did not load.
- **Billing period:** not confirmed for Recruit CRM's $95 / $135 / $215. Recruiterflow shows $149 and "starts at $119"; monthly vs annual is the likely explanation, not a confirmed one.
- **TurboHire:** the site returned HTTP 403, so its tags were not re-checked and depth 2 may understate it. Search summaries mention sourcing, reporting, WhatsApp and a Naukri connection.
- **Naukri RMS:** Capterra returned 403 and no vendor feature page could be read. A [third-party listing](https://www.softwaresuggest.com/naukri-rms) adds sourcing and resume parsing, not scored; depth 2 may understate it.
- **Review-site claims:** the G2 and Capterra complaints (including Bullhorn's review counts) were not re-verified. The PeopleStrong SourceForge page returned 403; its feature tags now rest on [PeopleStrong's own page](https://www.peoplestrong.com/recruitment-software/).
- **Source URLs that moved:** Ceipal's old pricing URL redirects to its homepage; iSmartRecruit's redirects to its blog.
- Zwayam interview scheduling, and a native client-review portal for Bullhorn or Ceipal, were not found. Third-party sources disagree about Bullhorn.
- Several players publish no pricing (Ceipal, iSmartRecruit, TurboHire, TalentRecruit, Zwayam, Naukri RMS, Darwinbox, PeopleStrong) — shown as quote-only, never estimated.
- Dollar equivalents of rupee prices are approximate.

## Open questions

- Should the positioning map use price × feature-depth (current) or price × segment-fit as its axes? `segment_fit` is now in the data and the table.
- Does the client want the interactive page shared as a live link or only shown in the room?
- The pricing calculator (plug in seat count, see Uhire priced under 2-3 models) was scoped as a stretch goal and was not built in this pass.

## Working on this in Claude Code

This folder has no other tooling assumptions — `index.html` is plain HTML/CSS/JS, `data/competitors.json` is plain JSON. To extend it:
- Add/edit a competitor entry in `data/competitors.json` (see the existing entries for the schema: name, tier, type, segment, segment_group (`agency-search`, `staffing`, `in-house-enterprise` or `in-house-smb`), segment_fit, website, pricing (model, range_usd, notes, basis: `per-seat`, `flat-monthly` or `quote-only`), feature_depth, features, gtm, gaps, sources, and optionally feature_sources).
- Re-run the embed step to inline the updated JSON into `index.html`'s `<script type="application/json" id="data">` block (or just hand-edit that block directly — it's valid standalone JSON).
- The deck (not yet built) should read from the same `data/competitors.json` so the two never disagree — see the build plan doc linked above for the slide-by-slide outline.
