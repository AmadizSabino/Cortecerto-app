# Gap register

Status values: compliant, partial, missing, N/A, to verify. ALT and PIF labels come from the pack's
register; their full requirement text is unverified. Baseline `5950ada`, 12 December 2026.

## Security, privacy and legal concerns

| ID | Concern | Evidence | Severity | Increment |
|---|---|---|---|---|
| CS1 | Monthly AI budget only sent an email; three public AI features had no hard spending ceiling | `worker/ops.ts`, `worker/ai.ts` | High | CC-1 (hard stop, CC-D2) |
| CS2 | No privacy notice for site visitors and prospects (demo and call-back requests, salon draft sent to Anthropic) | `app/src/lib/legal.ts` | Medium-high | CC-1 |
| CS3 | Registered office address missing from the legal texts | `app/src/lib/legal.ts` | Medium | CC-1 (address on request, CC-D5); legal check advised |
| CS4 | No database backup workflow in the repository | `.github/workflows/` | Medium | CC-4 |
| CS5 | Salon-draft endpoint fetches any public URL from an anonymous visitor and follows redirects | `worker/setup.ts` `readLink()` | Low-medium | CC-4 |
| CS6 | Daily client limits may allow requests when the database does not answer | `worker/ai.ts` `leftFor()` | To verify | CC-4 |
| CS7 | Client-limit hashes keyed with the service-role key | `worker/ai.ts` `clientKeys()` | Low | CC-4 |
| CS8 | No retention period set for the prospects list | migration 0028 | Low | CC-4 (PO decision) |

## Gaps

| ID | Gap | Increment |
|---|---|---|
| CG1 | PT-PT only | CC-5 |
| CG2 | No versioned integration interface, event catalogue, signed webhooks or outbox | CC-3 (outbox), CC-6+ |
| CG3 | Plan price written in about ten files; perks and competitor comparison in code | CC-2 |
| CG4 | Launch perks to be confirmed case by case (CC-D4) | CC-2 |
| CG5 | Commercial data exists as rows, not versioned events | CC-3 |
| CG6 | No architecture documentation or decision log | CC-1 |
| CG7 | Brand name in code (no single name file); only matters if resold under other names | Later |

## Requirement and decision matrix

| ID | Current evidence | Status | Increment |
|---|---|---|---|
| SP-11 | Perks marked "to confirm"; testimonials hidden until real | Compliant | — |
| SP-12 | Pilot-first roadmap; nothing built ahead of demand | Compliant | — |
| SP-13 | Sectors, styles, themes, access levels, limits as data; prices in code | Partial | CC-2 |
| SP-14 | Own repository, CI database, previews | Compliant | — |
| SP-15 | Plain-language reports; no scored options | Partial | Later |
| Policy §2 PT/EN/FR | PT-PT only | Missing | CC-5 |
| Policy §7.2 privacy | CS2 | Partial | CC-1 |
| Policy §7.2 retention | Clients, errors, events, hashes have jobs; prospects not | Partial | CC-4 |
| Policy §7.3 hard spending limit | CS1 | Missing | CC-1 |
| Policy §6.3 untrusted fetch | CS5 | Partial | CC-4 |
| Policy §9 backups | CS4 | To verify | CC-4 |
| Policy §13 documentation | CG6 | Missing | CC-1 |
| PIF-01, 02 | Identity in config files | Partial | CC-2 |
| PIF-03, 04 | No integration API | Missing | CC-6+ |
| PIF-05, 06 | No events or signed delivery | Missing | CC-3, CC-6+ |
| PIF-07 | No site widget; in-app assistants stay (D-PO-03) | Missing | CC-6+ |
| PIF-09, 10 | Prices in many files | Partial | CC-2 |
| PIF-11 | Demo request and booking flows exist | Partial | CC-6+ |
| PIF-13 | Funnel events and sign-up source | Partial | CC-3 |
| PIF-16 | Runs independently | Compliant | — |
| PIF-17 | Some admin actions audited | Partial | CC-4 |
| PIF-19 | `pt-PT` only | Missing | CC-5 |
| PIF-20 | RLS, consents, retention, pseudonymisation; CS1–CS8 | Partial | CC-1, CC-4 |
| ALT-03.30 | Salon isolation proven in CI | Compliant | — |
| ALT-05.08, .19, .33 | Lead forms into admin contacts; consent with each lead to verify | Partial | CC-3 |
| ALT-05.20; ALT-08.30–.32 | WhatsApp receptionist planned | Product feature (CC-D1) | Later |
| ALT-08.13, .24 | 12 demo salons refreshed nightly | Partial | Later |
| ALT-08.D01–D04 | No outbound calling | Compliant (deferred) | — |
| ALT-09.02, .09, .41 | Funnel and subscription rows | Partial | CC-3 |
| ALT-09.34, .46 | No self-modifying logic | Compliant | — |
