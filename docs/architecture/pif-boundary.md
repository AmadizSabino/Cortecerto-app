# Product-side PIF boundary (design only)

Status: proposal under D-PIF-01, which is architecture-only. Nothing here is implemented or
authorised for implementation. CorteCerto is the policy pack's first commercial pilot.

## Principles

1. ASC AI never reads CorteCerto's database; it sees only what the adapter exposes.
2. CorteCerto keeps its booking rules, sign-in, permissions and execution. The adapter exposes facts,
   proposals and events; it never executes a booking or payment on a prompt.
3. **Salon clients' data** (bookings, client lists, notes, consents): the salon is the controller and
   ASC Lda the processor (data processing agreement in `app/src/lib/legal.ts`). It never feeds SCIL,
   CLEO or any shared engine.
4. **ASC's own commercial data** (prospects, demo requests, funnel events, sign-up source, referrals,
   salon subscriptions): ASC Lda is the controller. It may be shared with ASC AI for stated purposes,
   now that the privacy policy covers site visitors and prospects (CC-1).
5. In-app assistants stay product-native (D-PO-03). The WhatsApp receptionist is a CorteCerto feature
   (CC-D1).
6. CorteCerto must keep working with the adapter switched off (PIF-16).

## Adapter families

| Family | What CorteCerto exposes | Authority boundary | IDs |
|---|---|---|---|
| Manifest | Product key `cortecerto-app`, name, adapter version, locales (`pt-PT`), capabilities, sectors | Public, read-only, versioned | PIF-01, 02, 19 |
| Product knowledge | Features by sector, plan and prices, trial rules, active launch perks, competitor comparison with sources and dates, help and legal texts | Public facts only; prices authoritative at CorteCerto; unknown answers "ask a person" | PIF-09, 10; ALT-05.03, .04, .11; ALT-08.16 |
| Lead handoff | Demo, call-back, question and suggestion requests: salon, name, phone, city, sector, request type, consent and purpose | A person calls back; no automatic outreach | ALT-05.08, .19, .33; ALT-06 inputs |
| Action proposals | "Book a demo" for a prospect | Preview only; CorteCerto validates and executes | PIF-11; ALT-05.16 |
| Outcome events | Anonymous funnel steps; sign-up with source; salon live; trial ended; plan paid; read-only; paused; reactivated; referral used; lead created | ASC's own data with provenance and idempotency key; no salon client data | PIF-05, 06, 13; ALT-09.02, .09, .41 |

## Capability mapping

- **Central assistant (ALT-05, PIF-07):** on cortecerto.pt and ASC's social accounts, answering
  prospects from the knowledge source, with AI disclosure and handoff to the existing call-back form.
- **SCIL (ALT-03):** product knowledge items and ASC commercial events; corrections and deletions flow
  back (ALT-03.21).
- **ALT-06 reactivation:** prospect status and follow-ups can later supply loss reasons; opt-out and
  cooldown stay in CorteCerto.
- **VICL (ALT-08):** voice demonstrator on the 12 demo salons (ALT-08.13, .24); outbound calling
  deferred (ALT-08.D01–D04).
- **CLEO (ALT-09):** funnel, sign-up source, referrals and payment status as first outcomes; proposes
  only, never changes prices or rules (ALT-09.34, .46).

## Dependencies on ASC AI

PIF contract definitions and versioning, service identity, event signing and replay protection, and
the knowledge item format. Until then, work stops at the knowledge source, manifest file and internal
event recording (CC-2, CC-3).
