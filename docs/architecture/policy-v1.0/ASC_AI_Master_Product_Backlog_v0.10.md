# ASC AI Master Product Backlog v0.10
10 December 2026 | Living register — initial consolidation from recorded decisions and current development evidence. No new implementation or expenditure authority. This is a module-level register plus individually enumerated AFIE additions; full historical requirement/ADR reconciliation remains outstanding. Do not treat proposed releases or costs as commitments.

## Shared core and dependencies
| ID | Scope | Status / decision | Dependencies / next gate |
|---|---|---|---|
| ACE | Generic customer acquisition intelligence | Approved; offline development underway | Shared tenant, research, evidence, qualification, governance |
| FUNC-01 | Subscriber, organisation, product, workspace configuration | F01-A 32 tests passed on Mac; SQL candidate unexecuted | F01B-V1/V2/V3, trusted identity |
| FUNC-02A | ICP and objective commands | Offline candidate | F01-A |
| FUNC-02B | ICP editor | Offline candidate; browser UAT pending | UX-01.1 |
| FUNC-02C | Configuration API handlers | Offline candidate 95 tests | F01-A/02A |
| FUNC-02D | Contract bridge | Offline candidate; fixture-mediated test | FUNC-02B/C; actual React binding pending |
| FUNC-03 | Research source and discovery configuration | Offline candidates A–C | Shared evidence/provenance, source permission, budgets |
| FUNC-04 | Evidence-backed qualification | Offline candidates A–C; D/E partial candidate | FUNC-03 |
| FUNC-05 | Prospect review and pipeline | Planned | FUNC-04 |
| FUNC-06 | Campaign preparation | Planned | FUNC-05, ACOE |
| FUNC-07 | Authenticated persistent integration | Blocked pending infrastructure/security gates | Native runtime, RLS, identity, persistence |

## Strategic modules
| ID | Scope | Approval / placement | Commercial value and dependencies |
|---|---|---|---|
| DIPE | Demand-first intelligence, unmet needs, solution matching and innovation | D-C07 Option C | Internal product discovery + independent sales; ACE evidence and validation |
| AVAIE | SEO/GEO, AI visibility and authority intelligence | Approved 5 Dec | Internal traffic + subscriptions; ACE research |
| PASI | Paid AI search and competitive advertising intelligence | Approved AVAIE submodule | Internal campaigns + subscriptions; AFIE coordination |
| APSEE | Evidence-backed prospecting and governed outreach | Approved 5 Dec | Internal acquisition + subscriptions; ACE and approval controls |
| AFIE | Advertising and funnel intelligence AFIE-01–19 | Approved extension of PASI; 11–19 approved 9 Dec | Internal conversion + subscriptions; ACE and ACOE |
| ACOE | Campaign orchestration, creative generation and optimisation | Approved AFIE extension, ACOE-01–14 | Campaign revenue + subscriptions; consent, spending, attribution |
| SAGE | Authentic social audience growth | D-C06 Option D, ACOE extension plus standalone brand | Internal audience + subscriptions; platform permissions |
| EPTML | Embedded payments, provider-independent rails | Approved; eupago initial PT candidate | Subscription/transaction collection; payout support unverified |
| ECME | Ecosystem commerce and monetisation | Approved | Qualified leads, partnerships, transaction commissions; payment rails |
| PTDE | Performance traffic distribution | Approved direction under ACOE | Owned traffic, quality and attribution; budget controls |
| CNME | Contextual network monetisation | Approved direction under ECME | Contextual offers and placements; privacy safeguards |
| Career Intelligence | Employment opportunity discovery, candidate positioning, CV and outreach | D-C01/C02/C03 shared core and distinct vertical | Individual subscriptions and services; no employment guarantees |
| DEM | Internal development environment manager | Proposed only | Ownership-specific service lifecycle, future remote hosts; SP-14 |

## AFIE-11–19 approved strategic extension
CorteCerto first pilot; Zelovia and future products reuse same subscriber-configurable capabilities. Indicative €0–20/month pilot operating hypothesis (not a budget approval); implementation costs and release dates TBD. R2 groupings are proposed sequencing only. No live collection, campaigns, external contact or spending authorised.
| ID | Capability | Proposed increment | Acceptance target (proposed) |
|---|---|---|---|
| AFIE-11 | Competitor Advertorial Discovery | R2.1 | Authorised sources yield traceable observations, with dates and source permissions |
| AFIE-12 | Intelligent Swipe File | R2.1 | Search/filter tenant-scoped observations; retention and copyright controls |
| AFIE-13 | Scaling Signal Detection | R2.2 | Evidence-backed signals distinguish inference from confirmed spend |
| AFIE-14 | Advertising Spend Estimation | R2.2 | Range and confidence; unknown when insufficient evidence |
| AFIE-15 | Persuasion Pattern Analysis | R2.2 | Explain patterns with evidence, avoid deceptive tactics |
| AFIE-16 | Awareness Stage Classification | R2.2 | Label stages, evidence and uncertainty |
| AFIE-17 | AI Advertorial Generation | R2.3 | Original content, claim substantiation, human approval before use |
| AFIE-18 | Funnel Experimentation | R2.4 | Governed experiment plan, budget cap, conversion attribution |
| AFIE-19 | Continuous Commercial Learning | R2.4 | Learn from authorised first-party conversion data, versioned decisions and rollback |

## Governance and open gates
- SP-13 configuration over customisation; ASC-owned products use the same path as subscribers. SP-14 non-interference, 40% memory-free metric; load balancing deferred until additional machine. SP-11 integrity before deadlines; SP-12 demand-led innovation. SP-01–10 dual-purpose strategy approved; exact full texts and eleven ADRs must be reconciled with source decisions before claiming completeness.
- Preserve existing ACE baselines, legacy `prazocerto` technical key, commercial Zelovia name, Taskeeper partner approval/IP boundaries. No new spending, dependency acquisition, migrations, live research or runtime launch in this increment.
- F01B-V1 attempt marker absent per last read-only report; physical test deferred. SEC-RT-001 open; DEF-UX-002 favicon open; previous browser UAT 8 pass, 1 fail, 15 not tested. No production readiness claim.
- All strategic modules other than implemented ACE offline increments remain at strategic/planning level in this register; detailed implementation estimates, acceptance cases and individual historical requirements remain to be reconciled. This file is a new versioned register, not an update to an external tracker or existing strategy document.

## D-C08 — approved 10 December 2026
Option C: shared ERDS, incremental ACE-first implementation, CorteCerto pilot, independent commercialisation later. SP-15 — Intelligence must be understandable and actionable: significant intelligence outputs must be capable of being translated into clear evidence-backed actionable recommendations; compare meaningful options, explain benefits, disadvantages, costs, risks, uncertainties and transparent scores; users can select, reject, challenge or propose alternatives. Governance, execution and budget constraints cannot be overridden by scores.

| ID | Requirement | Status / acceptance target |
|---|---|---|
| ERDS-01 | Plain-language intelligence reporting | Partial offline foundation; full acceptance pending |
| ERDS-02 | Executive summary generation | Partial offline foundation; full acceptance pending |
| ERDS-03 | Detailed evidence-backed explanations | Partial offline foundation; full acceptance pending |
| ERDS-04 | Alternative strategy generation | Partial offline foundation; full acceptance pending |
| ERDS-05 | Multi-criteria decision scoring | Partial offline foundation; full acceptance pending |
| ERDS-06 | Configurable decision evaluation weights | Partial offline foundation; full acceptance pending |
| ERDS-07 | Scoring calculation transparency | Partial offline foundation; full acceptance pending |
| ERDS-08 | Benefits, costs, risks and trade-off analysis | Partial offline foundation; full acceptance pending |
| ERDS-09 | Evidence confidence and uncertainty disclosure | Partial offline foundation; full acceptance pending |
| ERDS-10 | Recommended option and justification | Partial offline foundation; full acceptance pending |
| ERDS-11 | Human option selection | Partial offline foundation; full acceptance pending |
| ERDS-12 | User-defined alternative options | Approved backlog; not implemented |
| ERDS-13 | Additional analysis requests | Partial offline foundation; full acceptance pending |
| ERDS-14 | Decision history and audit trail | Partial offline foundation; full acceptance pending |
| ERDS-15 | Actual outcome measurement | Approved backlog; not implemented |
| ERDS-16 | Continuous recommendation improvement | Approved backlog; not implemented |
| ERDS-17 | Executive, operational and analytical reporting levels | Approved backlog; not implemented |
| ERDS-18 | PT, EN and FR reporting | Partial offline foundation; full acceptance pending |
| ERDS-19 | PDF and structured data exports | Approved backlog; not implemented |
| ERDS-20 | Scheduled intelligence briefings | Approved backlog; not implemented |
| ERDS-21 | Reusable cross-engine reporting contracts | Partial offline foundation; full acceptance pending |
| ERDS-22 | Independently commercialisable reporting capability | Approved backlog; not implemented |

FUNC-04D: partial demo navigation binding and separately tested scoped review client. FUNC-04E: deterministic English report preview, provisional ratings and configurable MCDA; no report persistence, full localisation, calibrated scores or execution. FUNC-05 consumes report/review decisions after integration. Preserve all prior AFIE entries and gates. No additional expenditure or deployment.

## FUNC-04F — 10 December 2026
Approved offline increment: report-bound option selection, shared review history, snapshot and replay receipts; 263 backend and 17 new TypeScript tests passed. ERDS-11 and ERDS-14 extended in memory, ERDS-06 custom weights at service/client level. Main application binding, actual authentication and persistence, full localisation and ERDS outcome measurement remain outstanding. FUNC-05A next proposed lifecycle service. All AFIE and other strategic requirements and previous gates retained. No commercial execution authorised.

## FUNC-05A — 10 December 2026 (v0.4 update)
Approved offline prospect lifecycle candidate: trusted synthetic candidate registration, exact scoped identity deduplication, journal-derived stages, revisioned refresh/history and offline API. 293 backend tests passed (263 previous + 30 new). No real-world discovery identity resolution, independent discovery/evidence stages, pipeline list or dashboard, durable storage, campaign eligibility or outcome analytics yet. F05A-01–14 partial: registration, exact identity, lifecycle, controlled transitions, assessment/report association, research/correction request states, dismissal, stale decision protection, activity history, synthetic scope, execution restrictions and regression. FUNC-05B next proposed. All prior ERDS, AFIE and strategic requirements preserved; SP-14 40% gate unchanged. No spend or execution authorised.

## v0.5 — 10 December 2026, FUNC-05B update
Additive offline workspace pipeline list API, standalone React dashboard, scoped TypeScript client and ERDS report projection: 311 backend tests (18 new), 13 new frontend contract tests. F05B-01–04,06–10,12–14 initial implementation; F05B-05 stage-based review prioritisation only, F05B-11 display of request states only. Actual dashboard integration, global analytics, full translations and operational research/correction workflows outstanding. Next: FUNC-06A governed campaign preparation drafts, no execution authority. Existing strategic requirements and gates preserved.

## v0.6 addendum — 10 December 2026
FUNC-06A initial offline slice: draft campaign service, current retained prospect binding, five fixed channel options with ERDS scoring, proposed budget and generic message placeholder. 329 backend tests passed (18 new). No execution authority. Remaining F06A requirements: API, evidence-backed personalisation, campaign review journal, deeper contact eligibility and compliance design, cost and outcome estimation. FUNC-06B proposed next after remaining draft contracts. Existing backlog entries and strategic approvals unchanged.

## v0.7 additive update — 10 December 2026
FUNC-06A.2 initial offline implementation: campaign draft/preview/review API, reviewed fictional topic mapping and EN/PT/FR question templates, content-bound review journal and replay protection. 354 backend tests passed. F06A2-01/02/04/06/09/10 initial implementation; F06A2-03/05/07 partial (no verified product value propositions, dynamic strategy ratings or content editing); F06A2-08 compliance design only, no eligibility established. Next FUNC-06B campaign interface. Existing strategic approvals and open infrastructure/security gates preserved; no execution or expenditure authority.

## v0.8 update — 10 December 2026
FUNC-06B initial standalone campaign editor and scoped client: 354 backend regression + 16 new client tests passed; workspace-wide campaign register and navigation binding pending; no browser UAT. Next: consolidated offline integration and acceptance before FUNC-07, including unresolved interface binding and security review. All previous approvals, SP-01–15, ERDS-01–22 and AFIE-11–19 preserved. No execution/spend approval.

## v0.9 — 10 December 2026 — ACE-INT-01A
D-ACE-INT-01 Option B approved: consolidate offline. Campaign register API implemented; same-process synthetic backend journey from report to campaign review validated. 365 backend and 138 retained frontend tests PASS. Full UI wiring, original FUNC-02D standalone regression, full React build/browser UAT, validation parity, durable integration and security acceptance outstanding. No production execution authority. Existing strategic approvals preserved.

## v0.10 — 11 December 2026 — ALT strategic reconciliation before INT-01B
All D-ALT decisions approved for strategic inclusion; ALT-01 accepted, ALT-02–09 Option C. ALT-08 initially deferred then approved at 23:39 UTC 10 December; ALT-08.D01–D04 outbound automated calling remain deferred. D-PIF-01 Option C architecture-only. All 315 approved ALT identifiers and 20 PIF identifiers reserved in companion register, with all individual requirement-label summaries recovered and explicit source-fidelity markers. No ALT/PIF implementation or spend authorised. Product Brain PMI-01–20 is preparation/proposal only, not implementation approval. Architecture extension v0.1 records logical boundaries and dependencies; eleven original ADRs remain preserved, full reconciliation pending.

| Decision | Approved range | Scope | Placement | Status |
|---|---|---|---|---|
| D-ALT-01 | ALT-01.01–15 | Natural-language audience discovery | ACE | Strategic approved |
| D-ALT-02 | ALT-02.01–22 | Custom AI prospect enrichment | ACE / APSEE | Strategic approved |
| D-ALT-03 | ALT-03.01–32 | Shared commercial intelligence and memory; Business Brain | SCIL | Strategic approved |
| D-ALT-04 | ALT-04.01–23 | Customer lookalike discovery | ACE / SCIL | Strategic approved |
| D-ALT-05 | ALT-05.01–36 | Real-time inbound lead qualification, shared assistant | ACE / PIF | Strategic approved |
| D-ALT-06 | ALT-06.01–32 | Lost opportunity reactivation | APSEE / SCIL / ACE | Strategic approved |
| D-ALT-07 | ALT-07.01–34 | Business change & commercial signal intelligence, Signal Radar | Shared intelligence | Strategic approved |
| D-ALT-08 | ALT-08.01–75 | Premium Voice Intelligence, virtual demonstrator, inbound reception/sales/support, metering | VICL | Strategic approved; outbound calls deferred |
| D-ALT-09 | ALT-09.01–46 | Continuous commercial learning & economic optimisation | CLEO / SCIL | Strategic approved |
| D-PIF-01 | PIF-01–20 | Product Integration Framework, central assistant / SDK, APIs, webhooks, adapters, social infrastructure | PIF | Architecture only |

315 ALT + 20 PIF identifiers = 335 approved-scope identifiers; not 335 implemented requirements. Four deferred outbound voice IDs separately recorded. All 335 approved-scope identifiers and four deferred identifiers now have recovered requirement-label summaries. Thirty labels (ALT-08.61–75 and ALT-09.32–46) were retrieved as ordered compressed summaries; the full original detailed requirement text and acceptance criteria remain unverified. All earlier AFIE, ERDS and strategic requirements preserved. Internal use plus independent commercialisation; CorteCerto first pilot, Zelovia subsequent, no Taskeeper reuse without partner/IP approval. Refer to ASC_AI_Architecture_ALT_Extension_v0.1.md and ALT_Requirements_Register.csv. Preserve existing execution restrictions, 40% SP-14 gate, SEC-RT-001, DEF-UX-002 and physical DB HOLD. INT-01B continues offline; no new engines implemented.

## v0.10 integration update — ACE-INT-01B (11 December 2026)
Additive React component/navigation consolidation candidate, explicit synthetic host scope and scoped campaign listing client. Backend 365/365, retained frontend 138/138, recovered FUNC-02D 18/18, new binding/register client 25/25: total 546 tests passed. Ten integrated TSX files transpiled (not React typecheck/build). All 170 prior manifest entries preserved. Shared operational offline transport, full qualification detail, manual configuration binding, global prospect audience selection, full React compile, browser UAT, source ADR/detail reconciliation and historical full core regression remain open. Next INT-01C shared offline transport and handler composition; no external execution. No change to ALT/PIF strategic-only scope or previous authority restrictions.
