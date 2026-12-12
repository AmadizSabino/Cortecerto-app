# ASC AI — ALT architecture extension v0.1
11 December 2026 | Logical architecture delta | D-ALT-01–09 and D-PIF-01

## Authority and source fidelity
The PO approved ALT-01 strategic inclusion and Option C for D-ALT-02–09 (ALT-08 initially deferred, then approved 10 Dec 23:39 UTC). D-PIF-01 Option C is architecture-only. Approval in the current turn covers backlog incorporation, architecture accommodation and continued INT-01B offline consolidation; it does not authorise implementing the ALT/PIF engines, new spend, connectivity, migrations, live data, outreach, voice calls or deployment. ALT-08.D01–D04 outbound automated calling remain deferred. All 335 approved-scope requirement labels and four deferred labels were recovered through prior-conversation summaries (30 compressed ordered summaries). Original full decision/requirement wording and acceptance criteria remain unverified; the source ADR baseline is not fully available. Preserve existing eleven ADRs; this is a logical extension proposal, not a replacement or new ratified ADR. Product Brain PMI-01–20 remains preparation/proposal, not independently approved implementation. Use Zelovia as commercial name; retain legacy `prazocerto` technical key. CorteCerto first pilot, Zelovia subsequent; Taskeeper subject to partner/IP approval. PT/EN/FR, dual-purpose commercialisation, SP-01–15 (including SP-11,13,14,15) retained.

## Target logical architecture
```
Subscriber surfaces                 ASC product surfaces
ACE / ERDS / Business Brain          CorteCerto / Zelovia / future
                 |                   | PIF adapters (versioned API / webhook / SDK)
                 +--------+----------+
                          v
      Shared identity / entitlements / policy / tenant-workspace boundary
                          |
      Central assistant + inbound qualification (ALT-05)
                          |
      ACE research, evidence, ICP, need/intent, prospect lifecycle
      ALT-01 audience | ALT-02 enrichment | ALT-04 lookalikes
                          |
       SCIL: Shared Commercial Intelligence Layer — authorised intelligence & memory (ALT-03)
       Signal Radar (ALT-07) -> evidence and event observations
                          |
     APSEE (ALT-06 reactivation) | DIPE | AFIE/ACOE | other engines
                          |
      ERDS: explanation, uncertainty, scored options, human decision
                          |
       Governed execution boundary (separate approval and budget)
                          |
      Outcomes / versioned feedback -> CLEO (Continuous Learning & Economic Optimisation, ALT-09) -> proposed changes

      VICL (Voice Intelligence & Conversation Layer, ALT-08): optional metered voice interface to the central
      assistant and authorised product knowledge; outbound calls deferred.
```
All arrows express proposed logical interfaces, not deployed integrations. Voice is an interface/channel, not an independent authority. PIF product adapters are narrow, product-owned and versioned; no direct access to other product databases. The approved architecture direction places the shared assistant in ASC AI/Codex development and product-side adapters in CorteCerto/Zelovia development (Claude workflow); this is a design responsibility split, not current tool execution or adapter implementation authority. Existing ACE code, API scopes and data model remain unchanged in this increment.

## Decision-to-component impact and delivery constraints
| Decision | Extension seam | Reuse / accommodation | Mandatory acceptance boundary before implementation |
|---|---|---|---|
| ALT-01 | Natural-language discovery request -> reviewed structured ICP and research plan | FUNC-02/03 configuration, source policies, ERDS explanation; Prospect Explorer via FUNC-05 | Untrusted prompt cannot set authority, auto-publish ICP or trigger research; review interpreted criteria and costs first |
| ALT-02 | Versioned enrichment attribute definition, batch job and evidence observation | FUNC-03 source planning, FUNC-04 evidence, pipeline/APSEE | Typed value/unknown, source citation, age, confidence/contradiction, bounded bulk CSV and cache, tenant-isolated jobs and usage |
| ALT-03 | SCIL governed intelligence/memory interface | Shared identity, evidence/provenance, prospect and decision histories; Business Brain as independent commercial offering | Typed facts/inferences/hypotheses, scope & purpose at read/write, correction/deletion, retention, no default cross-workspace/tenant sharing; no broad prompt injection authority |
| ALT-04 | Approved seed audience -> lookalike candidate list | ACE discovery + SCIL, existing ICP and qualification | Authorised seed cohorts; explain similarity, distinguish similarity from need/intent, no sensitive profiling or cross-tenant pooling by default |
| ALT-05 | Inbound conversation / lead events | Central assistant, ACE qualification, ERDS, APSEE, PIF, EPTML where approved | User-disclosed AI, tenant/product knowledge, lead consent/eligibility separate from qualification; scoped handoff, scheduling/checkout only separately approved; human escalation |
| ALT-06 | Lost opportunity/reactivation proposal | APSEE + SCIL + ACE prospect lifecycle | Reason for loss, current evidence, suppression/opt-out, cooldown and eligibility; no automated outreach solely on signal or past relationship |
| ALT-07 | Signal Radar event capture and classification | Shared research source registry, SCIL, DIPE/APSEE/AFIE and other consumers | Source rights, event timestamps, deduplication, confidence, relevance and negative signals; event detection is not verified intent or execution permission |
| ALT-08 | VICL voice adapter / demos / inbound reception, sales, support | Central assistant and product knowledge, ERDS, PIF | Explicit recording/transcription controls, privacy/retention, human handoff, cost and usage caps; internal demo-first, premium metered external add-on, revenue-funded expansion; outbound D01–D04 remain deferred |
| ALT-09 | CLEO outcomes, controlled experiments and proposed optimisations | SCIL, ERDS, AFIE-19/ACOE/DIPE, Product Brain/Career Intelligence | Evidence-backed outcome attribution, holdout/experiment design, economic constraints, versioned proposals, human approval and rollback; no code/rule/price self-modification, permission or spend escalation, or unvalidated deployment |
| PIF | Integration boundary / central assistant SDK | ASC-owned and subscriber products, versioned APIs/webhooks, adapters, social infrastructure | Architecture-only; verify ownership, signatures/replay controls, per-product keys, least privilege and event contracts; no direct database coupling or live adapters |

## Proposed shared contract families (design only; no migration)
These names are conceptual design identifiers, not final table names or production API routes. Reconcile with approved ADRs and physical model before implementing. Every record carries authoritative tenant, workspace/product scope, version, provenance, creation/update timestamps and a purpose/policy reference where applicable. No user payload can supply trusted actor/entitlement/spending authority.
- `DiscoveryRequest` / `InterpretedAudience`: original natural-language input (minimised), structured ICP proposal, language, review status, assumptions, revision and config fingerprint.
- `EnrichmentAttribute` / `EnrichmentObservation`: typed attribute schema, entity ID, source observation IDs, value/unknown, review state, confidence method/version, validity window and job accounting references. Bulk uploads remain data, never instructions.
- `CommercialKnowledgeItem` / `IntelligenceEvent`: event ID, producer and subject, observed/ingested times, fact/inference/hypothesis marker, authorised source/evidence references, access grants, supersession/correction and retention rules. Append/version, with deletion/erasure requirements reconciled before persistence.
- `SimilarityAssessment`: seed cohort references, method/version, compared criteria, evidence and score explanation; no implication of purchase probability.
- `InboundConversation` / `LeadHandoff`: channel, disclosed purpose, allowed product knowledge, authorised participant context, consent/contact preference, conversation summary, human escalation, exact lead decision binding. Transcript storage optional and restricted, no default shared memory.
- `ReactivationProposal`: existing prospect and current decision, loss reason, fresh trigger, suppression/cooldown and eligibility check, proposed action, report binding. Never mutate historical decisions or bypass campaign review.
- `SignalObservation`: event type, subject, source, confidence, recency, duplicate key, contradictory evidence and review state.
- `VoiceSession` / `UsageRecord`: channel and consent status, provider-independent session, metering units, caps, budget reservation/reconciliation and retention policy; no raw audio retained by default design proposal. Provider and voice legality review before use.
- `ExperimentProposal` / `OutcomeObservation` / `OptimisationProposal`: hypothesis, baseline, cohort, intervention, approved budget, conversion and economics metrics, uncertainty, evidence attribution, model/rule versions, approval and rollback references; no autonomous policy modification.
- `ProductIntegrationBinding`: product adapter identity, versioned capabilities, allowlisted scope, authenticated event origin, idempotency/replay window, revocation, per-product data minimisation and audit.

## Cross-cutting design decisions for subsequent review
1. Reuse ACE evidence identity, source grants, revision fingerprints and ERDS decision snapshots rather than duplicate scoring systems. Existing reports use heuristic suitability, not calibrated buying probability.
2. SCIL is a logical access-controlled layer over authorised structured records and optional retrieval indexes, not a global memory pool. Indexes/caches obey source revocation and deletion. No vector database or new runtime chosen now.
3. Event consumers subscribe only to permitted scoped events. Use bounded idempotent handlers, sequence/revision checks, transactional outbox/inbox design for later persistence, and revalidate permission on read and before execution. No new message broker selected.
4. Central assistant and VICL never own execution authority. Product-facing SDK and APIs expose only approved capability contracts; no provider keys in browser or product adapter. Separate channel permissions and explicit action approvals.
5. CLEO recommends and measures; governance is non-learnable hard constraints. Separate experimental data from accepted observations; only validated, versioned and separately approved policy changes can enter production.
6. ERDS provides plain-language reports and transparent alternatives for new capabilities; estimated costs and confidence remain unknown when unmeasured. PT/EN/FR reporting and exports remain backlog.
7. Use same generic product/workspace model for internal and external subscribers; commercial entitlements/metering independent of permission. No hardcoded CorteCerto or Zelovia paths. Preserve SP-14 40% gate and separate infrastructure approvals.

## Immediate integration impact
INT-01B: retain existing eight navigation areas; use scoped injected transport and explicit authoritative workspace mapping, no fake identity derived from local/demo IDs. Future ALT navigation and capability availability via entitlement and versioned registry; do not expose unsupported execution buttons or create empty modules as implemented features. INT-01C: one offline transport/handler composition, later extensible dispatch; do not add ALT endpoints now. INT-01D/E: full build and synthetic user journey once approved dependencies available. INT-01F: reconcile remaining original requirement text, architecture ADR fit, integration gaps and acceptance before FUNC-07. ALT delivery remains future staged work, with separate design/implementation gates; no delay to R1 integration. Suggested later order: shared SCIL/PIF logical contracts and core discovery/enrichment; lookalikes/signals; inbound and reactivation; VICL internal demo; CLEO controlled learning once trustworthy outcomes exist. This order is new engineering proposal, not an approved release schedule. CLEO outcome/experiment contracts considered from inception. Outbound voice remains deferred.

## Open gates
Original full requirement wording, acceptance criteria and architecture/ADR reconciliation; data protection and retention design, source permissions, product integration contract validation, verified identity, entitlements, native runtime SEC-RT-001, physical F01B database execution HOLD, DEF-UX-002, full React build/browser UAT. No runtime, SQL, spend, external contact, live research, voice/provider calls or Git changes authorised. No production readiness claim.
