# Product baseline (CC-0 read-only assessment)

Assessment date: 11–12 December 2026. Baseline commit: `5950ada` on `main`. Method: reading the
repository and the policy pack only; no live database queries, service calls or test runs.

| Area | Baseline | Evidence |
|---|---|---|
| Product | Booking and growth app for salons, barbers and therapists in Portugal | `README.md` |
| Identity | Worker `cortecerto-app`; Supabase project `ahevsnyhcyyaojdzfgse`; domains cortecerto.pt, .com.pt, .eu | `wrangler.jsonc` |
| Front end | React 19, Vite 6, TypeScript 5.8, React Router 7, jsPDF; PWA; pre-rendered public pages | `app/package.json`, `app/scripts/prerender.mjs` |
| Back end | One Cloudflare Worker with about 20 API routes; cron every 5 minutes (uptime, AI cost) and daily (reminders, tips, morning email, ops summary, forgetting client hashes) | `worker/index.ts`, `wrangler.jsonc` |
| Database | Supabase Postgres in the EU; 60 tables, all with row-level security; 53 migrations plus a one-file bundle checked in CI | `supabase/` |
| Sign-in and roles | Supabase Auth; owner and team access levels (agenda, receção, gestor, dono); several salons per account; platform admin with optional TOTP | migrations 0013, 0028, 0040 |
| Salon clients | Book without an account; opt-in consents logged; forgotten on request and after 3 years inactive | migrations 0004, 0010 |
| Entitlements | Trial, read-only and paused phases; plan €19.90 + VAT, €9.90 per extra salon; monthly payment requests | migrations 0015, 0023, 0026, 0040, 0054 |
| AI | Anthropic for text and photo reading (owner assistant with read-only tools and pseudonymised names); Gemini or another image service for try-on; 12 features, 3 public; monthly and daily limits; monthly budget with alert and, from CC-1, a hard stop | `worker/ai.ts`, `assistant.ts`, `setup.ts`, `budget.ts`, `ops.ts` |
| Integrations | Resend email; Web Push with own keys; WhatsApp links; deposits to the salon's own MB WAY | `worker/email.ts`, `push.ts` |
| ASC commercial data | Prospects list, demo and call-back requests, anonymous funnel events, sign-up source, referrals, trial emails | migrations 0027, 0028, 0034, 0037, 0045, 0053 |
| Development | CI: lint, type check and build with pre-render, unit tests, Worker type check, all migrations on Postgres, database rule checks, migration bundle checks | `.github/workflows/ci.yml` |
| Languages | PT-PT only | `app/index.html` |

## Concerns and gaps

See [gap-register.md](gap-register.md). Approach and decisions: [decisions.md](decisions.md).

## Increments

| Increment | Scope | Status |
|---|---|---|
| CC-0 | Read-only assessment | Done, 11 Dec 2026 |
| CC-1 | These documents; hard AI budget stop; privacy policy for site visitors and prospects; address on request | In review (approved 12 Dec 2026) |
| CC-2 | One product-knowledge source for prices, perks and the competitor comparison; static PIF manifest | Proposed |
| CC-3 | Internal outbox of commercial events; consent and purpose stored with each lead | Proposed |
| CC-4 | Nightly encrypted backup; safer link reading; limits fail-closed check; separate hash secret; wider audit; prospect retention period | Proposed |
| CC-5 | EN then FR, booking page first, when demand exists | Proposed |
| CC-6+ | Pilot PIF adapter, signed webhooks, site assistant, voice demonstrator; WhatsApp receptionist per CC-D1 | After ASC AI publishes PIF contracts; each separately approved |
