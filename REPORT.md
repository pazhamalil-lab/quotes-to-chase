# REPORT — Quotes to Chase

**Live app:** https://quotes-to-chase.vercel.app
**Stable alias:** https://cenrvdnhfmvcuzeaikqf.supabase.co/functions/v1/app (302 to the app)
**Project:** Supabase `Quotes_to_chase`, ref `cenrvdnhfmvcuzeaikqf`, `ap-southeast-1`
**Build folder:** `quotes-to-chase/`
**Data:** fake demo data only. No client name, rate or email from a real business is in the database. The board is live, so demo figures can change after this report; the audited build-time state was **9 open quotes / $58,990**, while the current board may show later test entries.

## Demo access

| Office | Email | Password | Board |
|---|---|---|---|
| Harbourline Freight | `coordinator@harbourlinefreight.com` | `ChaseDemo2026!` | 9 open quotes, $58,990 waiting, 3 past ten days |
| Kestrel Cargo | `coordinator@kestrelcargo.com` | `ChaseDemo2026!` | 1 open quote, $9,250 waiting |
| Nullarbor Freight | `coordinator@nullarborfreight.com` | `ChaseDemo2026!` | empty board |

These passwords are printed in the sign-in page and are only for the fake demo. Remove the demo accounts and the demo box before any real office uses this deployment.

---

## Help chat (20 Dec 2026)

**Status: DONE and live on the same URL.** It does not use n8n, does not use the `@n8n/chat` package, and needs no external API key.
Code: https://github.com/pazhamalil-lab/quotes-to-chase (public, `main`).

- A **Freight Desk Works** chat button sits bottom-right on every screen: sign-in, the board, loading, empty and error states. It is mounted at the app root (`src/main.tsx`), so no page can miss it.
- The panel title is **Freight Desk Works**; the subtitle is `Help chat · answers from our FAQ`.
- The backend is the public Supabase Edge Function **`help-chat`** (`verify_jwt: false`, `Access-Control-Allow-Origin: *`). It embeds the 20 questions from `faq.txt` and answers them directly, composes the pricing and timing answers from the FAQ facts, does keyword/FAQ matching, and never guesses.
- A question the FAQ cannot answer gets: *"That's a good question, but I don't want to guess on that one. I'll have the owner get back to you personally within one business day. Could I start with your name?"* It then asks for email and saves the lead in `public.chat_leads`.
- `chat_leads` has RLS enabled, **no** policies, and no grants to `anon` or `authenticated`; only the function's service role can write. The owner can read it in the Supabase dashboard.
- The big value-adds: pricing (`$1,000` setup, `$400` a month, third-party cost, no lock-in), timing (two weeks), quote follow-up, ownership, support, tools, area, and contact details all answer from the FAQ. Quick-reply chips cover the four most common questions.

**Evidence**
- `node scripts/test-chat.mjs` (direct to the function) -> pricing reply starts `Setup is $1,000, then $400 a month.`; timing reply starts `Two weeks...`; phone question returns the contact line; refund question returns the fallback and `state=ask_name`; invalid email stays `state=ask_email`; valid email saves the lead; empty -> `422`; 1001 chars -> `413`; `GET` -> `405`.
- CORS -> `OPTIONS` returns `204`, `Access-Control-Allow-Origin: *`; a POST with no `apikey` returns `200`, so the chat is genuinely public.
- Live Playwright run on `https://quotes-to-chase.vercel.app/` -> launcher at `x=1364, y=924` (bottom-right at 1440); panel title `Freight Desk Works`; sending `How much does setup cost?` returns a reply containing `$1,000` and `$400`; the unknown-question flow asks for name, asks for email, saves the lead; the same chat works on the signed-in board; `How long does setup take?` returns `Two weeks`; 375 px has `scrollWidth 375 = innerWidth 375`, panel 351×560 inside the viewport, input font 16 px; console errors `none`.
- Lead row confirmed in `public.chat_leads` (`Test Lead / test.lead@example.com`), then test leads deleted -> remaining `0`.
- Live response -> `HTTP 200`, `Content-Type: text/html; charset=utf-8`, `Content-Length: 593425`, SHA-256 `94E265B438930307577F840EC1E43F18B110A109191EF0A67A6D27C696EF2821`; contains `chat-launcher` and `Freight Desk Works`.

**Limits, stated plainly**
- This is a **FAQ retrieval assistant, not an LLM**. The original n8n workflow used DeepSeek, but the n8n Cloud instance and its DeepSeek credential no longer exist, so no model key was available. It handles paraphrases through intent patterns and synonyms, but it will not converse freely. Adding an LLM later means adding a server-side key and replacing the answer step; the widget and lead flow stay.
- Leads are saved, but there is **no email or SMS alert**. "The owner will get back to you" holds only if the owner checks `public.chat_leads` in Supabase. Add a notification (Resend, n8n, Slack) before promising a response time to real clients.
- The endpoint is public and has validation and length caps but no rate limiting.
- The FAQ says the quote list marks a quote waiting at 2 days and red at 5 days, while the Quotes to Chase board uses a 10-day band. The chat answers from the FAQ (the Freight Desk Works content), not from the board's rule.
- The n8n instance was checked first as asked: `~/.config/kilo/kilo.jsonc` points the n8n MCP server at `https://hackathon10.app.n8n.cloud/mcp-server/http`; the host, its root, its old chat webhook and the MCP endpoint all returned `404 "No instance here"`, and no `n8n_*` tools were exposed. That is why this is a standalone build.

**Infrastructure note:** the Supabase project had been paused (`status: INACTIVE`) after two months without use. It was restored on 20 Dec; data was intact (13 quotes, 3 offices, 19 events). The live board now shows the current data, including the demo entries added after the October build.

---

## Status per part

### 1. A board exists at a real URL: DONE
- evidence: `curl -D - https://quotes-to-chase.vercel.app` -> `HTTP 200`, `Content-Type: text/html; charset=utf-8`, `Content-Length: 593425` (after the help-chat build)
- evidence: Playwright `status: 200`, `title: Quotes to Chase`, `url: https://quotes-to-chase.vercel.app/`
- evidence: `evidence/07-final-board-1440.png`, `evidence/08-final-board-375.png`

### 2. Locked to one office: DONE
- evidence: anonymous `GET /rest/v1/quotes` -> `401`
- evidence: office A token -> 8 rows at audit time, total `5623000`; office B token -> 1 row, total `925000`
- evidence: A asking for B's quote id -> `0` rows
- evidence: browser, signed in as B -> 1 row (`Westgate Produce`), `Pacific Fresh Produce` count `0`, total `$9,250`; `evidence/06-kestrel-375.png`
- evidence: `pg_policies` has a policy on `offices`, `profiles`, `quote_stages`, `quotes`, `quote_events`, `capture_messages`
- evidence: sign out returns to the sign-in screen and the board rows disappear

### 3. Capture endpoint: DONE. Inbound email delivery: BLOCKED.
The capture seam is built and tested. The email provider is not connected, so no quote has arrived by real email.
- evidence (parsed): signed POST `capture-test-001` -> `{"status":"parsed","quote_id":"8aafab95-...","duplicate":false,"needs_details":false}`
- evidence (dedupe): same POST again -> `{"duplicate":true}`; `quotes` count unchanged
- evidence (flagged): POST with no Amount line -> `{"status":"flagged","needs_details":true}`; row kept with `amount_minor = null`
- evidence (auth): wrong `x-capture-token` -> `HTTP 401 {"error":"capture address or token is not valid"}`
- evidence (true send date): `GET quotes?client_name=eq.Ironbark Timber` -> `sent_at 2026-10-23T08:40:41Z`, `created_at 2026-10-26T08:40:43Z`
- evidence (ledger): `capture_messages` holds `capture-test-001 parsed`; the replay added no message
- evidence (not callable from browser): user token `POST /rpc/capture_quote` -> `404`; `has_function_privilege('authenticated', ..., 'EXECUTE')` -> `false`
- BLOCKED: no domain, Resend account or MX control in this session, so **inbound email is not connected**. Fallback shipped: the **Add quote** form behind sign-in, which requires the true send time and a positive amount.

The endpoint contract, for whoever connects the provider:
`POST /functions/v1/capture-quote`, header `x-capture-token`, JSON
`{to, provider_message_id, from, subject, text, date}`.
The function maps `to` + the SHA-256 of the token to one office, parses `Client:`, `Route: origin -> destination`, `Amount:`, and the `date` header, then calls `capture_quote(...)`. The plaintext token is **not** in the repo; only its hash is in `offices.capture_token_hash`. The token used for the test was held only in a temp folder and has been deleted, so generate a new token and update the hash before connecting the provider.

### 4. The board tells the truth: DONE
- evidence: REST board rows and total view -> priced sum `5899000`, unpriced `1`, view total `5899000`, view count `9`
- evidence: browser -> total `$58,990`, stats `9 / 3 / 1`, 9 rows, 3 in the ten-day band
- evidence: old band is `Pacific Fresh Produce 14d`, `Northbridge Electrical 12d`, `Tasman Wine Co 11d`; the newest recent row is `9d` (`Ridgeway Textiles`)
- evidence: SQL `days_since` -> 10 days `10`, 9 days `9`, 11 days `11`; a 23:30 Sydney send is `1` calendar-day difference, not 2
- evidence: a quote with no amount is visibly flagged and the banner says `1 quote has no amount — the total is incomplete`
- evidence: `office_waiting_total` is a view over `quotes` + `quote_stages`; no stored total column exists

### 5. One tap changes the truth: DONE
- evidence: live RPC delta test -> start `5899000`; create $1,000 -> `5999000`; **call** -> `5999000` (unchanged); **yes** -> `5899000`; **reopen** -> `5999000`; **lost** -> `5899000`; create $2,500 -> `6149000`; **lost** -> `5899000`
- evidence: history of the test quote -> `created -> call -> yes -> reopen -> lost` (five rows)
- evidence: browser -> add a $1,000 quote -> total `$57,230`; mark it won -> `$56,230`; the row leaves the board
- evidence: `has_table_privilege('authenticated','quote_events','UPDATE'/'DELETE'/'INSERT')` -> `false / false / false`; direct `PATCH` -> `400`, direct `DELETE` -> `403`; direct `INSERT` into `quotes` -> `403`
- evidence: every closed row has its earning event -> Southern Cross Dairy `won`/yes `true`; Pilbara Mining Services `lost`/lost `true`; `rows_without_stage = 0`

### 6. Two phones agree: DONE
- evidence: two Playwright contexts signed into Harbourline; log a call on one -> the other changes `WAITING` -> `CHASING` in `827 ms` without a reload
- evidence: `evidence/11-realtime-390.png`
- limitation: reconnect behaviour was not separately exercised; a manual reload always shows the truth.

### 7. Holds up in the hand: DONE at 375 px. Physical phone: UNVERIFIED.
- evidence: 375 px -> `scrollWidth 375`, `innerWidth 375`; 37 row buttons, `minTap 44`
- evidence: fonts -> Bricolage Grotesque 700/800 `loaded`; IBM Plex Sans 400/600 `loaded`; both font hosts returned `200`
- evidence: 1440 px total figure is `96px`; 375 px is at least `56px`
- evidence: contrast ratios (WCAG AA): ink/orange `5.31`, ink/paper `14.45`, muted/paper `4.87`, muted/surface `5.45`, white/ink `18.05`, orange-deep/orange-soft `5.41`, ink/waiting-badge `13.11`, orange/ink `5.79`, white/ink-soft `14.87`, orange-deep/paper `5.80`
- evidence: empty office -> `Nothing waiting`, no `$0`, 0 rows; `evidence/09-empty-375.png`
- evidence: blocked board request -> `Board unavailable`, 0 rows, retry button; `evidence/10-error-375.png`
- evidence: delayed requests -> figure `…`, stats `— / — / —`, 3 skeletons, 0 rows; `evidence/12-loading-375.png`
- `UNVERIFIED: phone` — all visual checks used Chromium at 375 px, not a physical handset.

### 8. Safe to hand over: PARTIAL
- DONE: production URL loads without auth; service key absent; sign-ups closed; preview protection on; logical export written.
- evidence (keys): the live response has one JWT with `role=anon`; `service_role` absent; `SUPABASE_SERVICE_ROLE_KEY` absent; `sb_secret_` only appears in supabase-js's prefix check
- evidence (sign-ups): valid-domain `POST /auth/v1/signup` -> `HTTP 500 "Database error saving new user"`; direct unconfirmed `auth.users` insert -> `ERROR 42501: Sign-ups are closed. Ask your office administrator for access.`; demo sign-in still `200`
- evidence (previews): `vercel project protection quotes-to-chase` -> `ssoProtection {"deploymentType":"all_except_custom_domains"}`; production alias fetched anonymously
- evidence (export): `evidence/backup-2026-10-26.json`, 3 offices / 3 profiles / 4 stages / 12 quotes / 17 events / 1 capture message, SHA-256 `BD0589B904FBDB5DD8B8C2E41C8DC4D414C695D36CC6B1A2F2B6953D480547A1`
- BLOCKED: **restore and compare not performed** — no database password, no second hosted project, no local Postgres/Docker. The nightly `pg_dump` to R2 is also not built. This is the one handover gate that is not met.

### 9. Demo and report: DONE (timing not measured)
- The loop was exercised cold in Playwright: sign in -> see the band -> add a quote -> mark it won -> total moves. It was not run with a stopwatch, so `UNVERIFIED: demo timing`.
- A real captured quote is on the board (`Ironbark Timber`, $2,760, created by the signed capture endpoint), so the demo is not only seeded rows.

---

## Exit criteria

**The loop**
- [ ] The app opens on a phone at a real URL and requires sign-in — URL and sign-in proven; physical phone `UNVERIFIED: phone`
- [ ] A sample quote sent through the real capture path arrives **by email** — signed capture endpoint proven; inbound email provider `BLOCKED`
- [x] A quote with an unreadable field appears flagged and is never dropped or guessed
- [x] The total equals the sum of priced Waiting and Chasing rows, and the unpriced count is visible
- [x] A row older than ten days sits above a younger one
- [x] A yes drops the total by exactly its amount; a call leaves it unchanged; both survive a reload
- [x] A lost quote leaves the waiting total and the board, and the row is retained in `quotes`

**The boundary**
- [x] Office A cannot read office B's rows with A's own token (API `0`, UI `0`)
- [x] No row exists without a stage; no closed row lacks its event
- [x] Past log entries cannot be edited or deleted (`UPDATE 400`, `DELETE 403`, grants false)
- [x] The service key is absent from everything the browser downloads

**The handover**
- [x] 375 px has no sideways scroll; tap targets are at least 44 px; contrast ratios are written down (Chromium at 375 px; physical phone `UNVERIFIED`)
- [x] Empty, loading and error states are honest
- [ ] A backup has been restored and compared — `BLOCKED`: only a logical export exists
- [x] Sign-ups are closed; previews are protected
- [ ] The three-minute demo runs cold — the loop runs, timing not measured (`UNVERIFIED: demo timing`)
- [x] Every step's evidence is in `WORKLOG.md`; anything not verified is marked

---

## What broke and how I fixed it

1. **Seed migration failed on `auth.identities.email`.** It is a generated column. Removed it from the insert; the migration then applied.
2. **The board flashed `$0` and “No open quotes” while the profile query was still loading.** TanStack's `isLoading` is false when a query is disabled, so the total fell through to `formatMinor(0)`. Added a profile gate and switched the total and board to “no data yet” pending flags. The total now shows `…` and skeletons until real data exists.
3. **At 375 px the Add quote button lost its label.** A `max-width: 380px` rule hid every `span` inside header buttons. Replaced the mobile header with a two-row grid that keeps the label and gives the button a 107 px box.
4. **The board failure state still showed a total.** When `board_rows` failed but the total view succeeded, the money number sat above an error panel. Added a `failed` state: the band now says `Board unavailable` and shows no number.
5. **Supabase Storage served the built HTML as `text/plain`.** The browser would show source, not an app. Tried an Edge Function; the gateway also forced `text/plain` with `CSP: default-src 'none'; sandbox`. Deployed to Vercel instead.
6. **Vercel redeploy created a second project called `dist`.** The CLI ignored the deprecated `--name` flag when deploying a subfolder. Linked the folder to `quotes-to-chase`, added `vercel.json` and build env vars, deployed from the root, and removed the accidental project.
7. **PowerShell `Invoke-WebRequest` failed storage uploads (403 with no useful body).** Used `curl.exe`; the same request returned `HTTP 200`.
8. **The empty-state copy overclaimed.** It said every quote had been answered or closed, even for an office that had never sent one. Changed it to “No open quotes right now”.
9. **Public sign-up was open.** A valid-domain signup reached the email-sending step. Added a `BEFORE INSERT` guard on `auth.users` that refuses unconfirmed inserts. Tested: signup now fails with `Database error saving new user`, direct insert raises `42501`, and both demo users still sign in.
10. **A font check reported Bricolage as unloaded.** The check asked for weight 400, which the design never uses; the loaded 700 and 800 faces were confirmed by `document.fonts` and by the font-host `200` responses. No design change was needed.

## Claims ledger

| Claim | Evidence |
|---|---|
| The app is live at `https://quotes-to-chase.vercel.app` | `curl -D` `HTTP 200 text/html 583599`; Playwright `title: Quotes to Chase` |
| Sign-in is required | anonymous REST `401`; sign-out returns to Sign in; board rows `0` after sign-out |
| The office boundary holds | A token reading B's id -> `0`; B UI -> 1 row, A client `0` |
| The total is the sum of visible open rows | REST sum `5899000` = view total `5899000`; counts 9 = 9; unpriced 1 = 1 |
| A chase never removes money | live RPC call -> total unchanged `5999000` |
| A yes removes exactly the amount | `5999000` -> `5899000` on a $1,000 quote |
| A loss removes the amount and retains the row | `6149000` -> `5899000`; lost row still in `quotes` |
| Stages only move through events | browser INSERT/UPDATE on `quotes` refused; `log_quote_event` is the only stage writer |
| History is append-only | authenticated INSERT/UPDATE/DELETE on `quote_events` all `false`; `PATCH` `400`, `DELETE` `403` |
| Ten days is calendar days in the office zone | 10 -> `10`, 9 -> `9`; 23:30 Sydney -> `1` |
| Capture dedupes and flags | parsed, duplicate replay, flagged no-amount row, wrong token `401` |
| Realtime reaches a second screen | `WAITING` -> `CHASING` in `827 ms` |
| 375 px does not scroll sideways | `scrollWidth 375 = innerWidth 375` |
| Tap targets are at least 44 px | 37 buttons, `minTap 44` |
| Both fonts are loaded | Bricolage 700/800 and Plex 400/600 `loaded`; font hosts `200` |
| Sign-ups are closed | signup `500`; direct insert `42501`; demo login `200` |
| No service key reaches the browser | one JWT, `role=anon`; service-role strings absent |
| A backup exists | logical export, SHA-256 above; **restore not performed** |
| Inbound email works | **NOT PROVEN** — provider `BLOCKED`; endpoint tested directly |
| The app was checked on a phone | **NOT PROVEN** — Chromium 375 px only, `UNVERIFIED: phone` |

## Screenshots

`quotes-to-chase/evidence/`

- `01-signin-1440.png` — first-pass desktop sign-in
- `02-board-1440.png` — first-pass board before the captured row
- `03-board-375.png` — first pass; records the mobile header label bug
- `04-after-won-375.png` — after the Playwright won test
- `05-signin-375.png` — final mobile sign-in
- `06-kestrel-375.png` — office B sees one row and no A data
- `07-final-board-1440.png` — final desktop board, $58,990
- `08-final-board-375.png` — final mobile board, fixed header
- `09-empty-375.png` — empty office, no misleading zero
- `10-error-375.png` — forced board failure, no total shown
- `11-realtime-390.png` — second phone after the realtime chase
- `12-loading-375.png` — loading state, `…` and skeletons
- `backup-2026-10-26.json` — logical data export

## Decisions still owned by the PRD

The build used the plan's defaults and kept one change point for each:

| Question | Default built | Change point |
|---|---|---|
| Q3 stages | Waiting, Chasing, Won, Lost + Mark lost | `quote_stages` rows and `log_quote_event()` |
| Q4 age | days since send drives the band; last contact shown as a second age | `board_rows` view |
| Q6 volume | built for ~200 open rows, no search | board query/table |
| Q7 amount | quoted total, AUD, whole minor units | total view and labels |
| Q11 ten days | calendar days, office timezone | `days_since()` |
| Ten-day boundary | a row at exactly 10 days is in the top band (`>= 10`); the PRD says "older than ten", so 11+ is the other reading | `OLD_QUOTE_DAYS` and the two band filters in `App.tsx` |
| Q12 client/route | client text; origin/destination text; mode text | `quotes` columns |
| Q16 undecided | stays waiting, in Chasing, in the total | stage `counts_as_waiting` |

The Q3 stage set is still a proposal in the PRD, not a signed-off decision.

## Security and deployment notes

- The browser gets only the Supabase URL and the **publishable/anon** key; RLS is the boundary. The service key exists only in Edge Function secrets.
- The capture endpoint is public but requires a per-office 256-bit token; only its SHA-256 is stored. Rotate it by generating a new token, hashing it, and updating `offices.capture_token_hash`.
- Sign-ups are closed by a database trigger, not the Auth dashboard. If invited users are added later with an unconfirmed email, the guard must be relaxed or the invite must set `email_confirmed_at`.
- Hosting is **Vercel**, not the Cloudflare Pages choice in `TECH-STACK.md`. Cloudflare credentials were not available and the Vercel CLI was already authenticated. Vercel's Hobby plan is documented as personal, non-commercial use; move to Cloudflare Pages (or Vercel Pro) before a paying office depends on this. I added a pilot deployment note to `TECH-STACK.md` section 3.6 and a wall-table row to `IMPLEMENTATION-PLAN.md` so the documents record the deviation rather than hiding it.
- Backups: the free Supabase plan has none. `evidence/backup-2026-10-26.json` is a logical export, not a restorable `pg_dump`. Before a real office uses this, take a real dump and restore it once into a clean database.

## What I would tell the next person

1. The URL above is the app; the demo accounts are in this report and on the sign-in page. Replace them before real data.
2. The schema lives in the Supabase migration history (`board_schema_rls_and_functions`, `seed_two_offices_and_demo_quotes`, `capture_token_and_flagged_capture`, `close_public_signups`, `lock_down_pilot_storage`). No local migration files were committed; run `supabase db pull` with the database password to bring them into `supabase/migrations/`.
3. Connect Resend (or another inbound provider) to the capture endpoint, verify the domain, set the per-office address, and rotate the capture token. The endpoint's parsing is deliberately simple and lives in one place.
4. Do the backup/restore test first. It is the one exit criterion I could not meet.
5. Use a real phone for the last visual check. Everything here was Chromium at 375 px, which is not a phone.
6. The PRD's open questions (Q3, Q4, Q6, Q7, Q12, Q16) are still open; the defaults are in the table above and each has one change point.
