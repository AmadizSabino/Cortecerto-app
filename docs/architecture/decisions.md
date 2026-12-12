# Decision log

Decisions that shape CorteCerto's architecture. Existing product decisions (D-EX) were accepted
before the ASC AI policy was adopted and are preserved. Portfolio decisions (D-PO) apply to every
ASC-owned product and were first recorded for Zelovia; product decisions (CC-D) are CorteCerto's own.

## Existing accepted decisions (preserved)

| ID | Decision | Source |
|---|---|---|
| D-EX-01 | Mobile-first web app (PWA) instead of native apps | `README.md` |
| D-EX-02 | Deposits go straight to the salon's own MB WAY; the platform never holds client money | `README.md` |
| D-EX-03 | WhatsApp click-to-send for reminders and campaigns, with a path to the paid API later | `README.md` |
| D-EX-04 | Privacy by default: every consent opt-in and logged; client photos shared only with explicit permission | `README.md`, migration 0004 |
| D-EX-05 | The salon sets every price; the app may only suggest | `README.md`, `worker/setup.ts` |
| D-EX-06 | Near-zero running cost: the salon's own invoicing program, free messaging links | `README.md` |
| D-EX-07 | Differentiators (try-on, AI) in the core plan; shop and vouchers as upsells | `README.md` |
| D-EX-08 | Every AI feature goes through one Worker contract (`/api/ai/<feature>`), so the provider can change without touching the pages | `worker/ai.ts` |
| D-EX-09 | Scheduling only for therapy sectors: no clinical or health records (GDPR art. 9) | migrations 0036, 0052 |

## Portfolio decisions (all ASC-owned products)

| ID | Date | Decision |
|---|---|---|
| D-PO-01 | 11 Dec 2026 | Adopt the ASC AI Architecture and Development Policy v1.0 and its reference pack. D-ALT-01–09 (strategic) and D-PIF-01 (architecture only) do not authorise implementation |
| D-PO-03 | 11 Dec 2026 | Existing in-app chatbots stay unchanged as product-native tools; new ASC AI chatbots serve websites, social media accounts and other external channels, not inside the apps |
| D-PO-04 | 11 Dec 2026 | Option B: document the integration boundary and fix each product's own gaps; no PIF adapters before ASC AI publishes its contracts |

## CorteCerto decisions

| ID | Date | Decision | Scope and limits |
|---|---|---|---|
| CC-D1 | 12 Dec 2026 | The planned WhatsApp receptionist stays a CorteCerto product feature for salons and their clients | Needs the WhatsApp Business API and a separate go-ahead before it is built |
| CC-D2 | 12 Dec 2026 | Hard stop on AI spending: public AI features stop at 100% of the monthly budget set in /admin, every AI feature at 150% | Implemented in CC-1 (`worker/budget.ts`). When the cost cannot be read, public features stop and salon features continue |
| CC-D3 | 12 Dec 2026 | Keep Anthropic for text AI (compared with OpenAI and Grok); image editing stays with the current image service. Grok is not to be used for salon clients' data | Revisit if EU-only processing becomes a requirement, or to use one provider for text and images |
| CC-D4 | 12 Dec 2026 | Keep the launch perks in principle, decided case by case | CC-2 moves each perk into configuration; an assistant repeats only perks marked active |
| CC-D5 | 12 Dec 2026 | The registered office address is not published; the legal texts give the city and say the full address is available on request by email. The address is never written in the code or documents | Legal check advised: DL 7/2004 art. 10 asks for the address to be easily and permanently accessible; a domiciliation address would remove the question |
| CC-1 | 12 Dec 2026 | Approve increment CC-1: these documents, the hard AI budget stop, the privacy policy section for site visitors and prospects, and the "address on request" line | One pull request; no migrations, dependencies or external services; no merge or deployment without "publish" |
