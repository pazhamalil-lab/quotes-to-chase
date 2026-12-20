# WORKLOG — Quotes to Chase

One line per slice: what I did -> the command or action -> what it actually printed or showed.

## Documents and setup

- Read the three plan documents in order -> `PRD.md` (283 lines), `TECH-STACK.md` (380), `IMPLEMENTATION-PLAN.md` (314) -> build follows the plan's defaults: Q3 four stages, Q4 send-date age, Q6 200 rows, Q7 quoted total AUD, Q11 calendar days, Q12 text client/route, Q16 undecided stays waiting
- Found the Supabase project -> `supabase_list_projects` -> `Quotes_to_chase` (`cenrvdnhfmvcuzeaikqf`, `ACTIVE_HEALTHY`, ap-southeast-1); `supabase_list_tables` -> `{"tables":[]}`; `supabase_list_migrations` -> `{"migrations":[]}`
- Node and npm -> `node --version; npm --version` -> `v24.21.0` / `11.19.0`

## Step 1–2 — schema, tenancy and sign-in

- Applied schema, RLS, views and functions -> `supabase_apply_migration board_schema_rls_and_functions` -> `success`
- Seed of two offices, two users and ten fake quotes -> `supabase_apply_migration seed_two_offices_and_demo_quotes` -> first attempt failed on `auth.identities.email` being a generated column; retried without it -> `success`
- Signed in both demo users over the REST API -> `POST /auth/v1/token?grant_type=password` -> both `role=authenticated`
- Office A board and total -> `GET /rest/v1/board_rows` + `office_waiting_total` with A's token -> `8` rows, total `5623000`, unpriced `1`
- Office B board and total -> same with B's token -> `1` row (Westgate Produce, 5d), total `925000`
- Cross-office read -> A's token, `quotes?id=eq.20000000-0000-4000-8000-000000000001` -> `{"count":0}`
- Anonymous read -> `GET /rest/v1/quotes` with only the publishable key -> `401`
- Stage transitions over REST -> `create_quote` 100000; `log_quote_event call` -> `chasing`, total unchanged `5723000`; `yes` -> `won`, total `5623000`; a second quote `lost` -> total stays `5623000`
- Write protections over REST -> `PATCH quote_events` -> `400`; `PATCH quotes {stage_key}` -> `403`; `POST rpc/capture_quote` from a user token -> `404`
- Test rows removed -> `delete from quotes where client_name like 'TEST %'` -> back to `11` quotes, 15 events

## Step 3 — capture

- Generated a 256-bit capture token; stored only its SHA-256 in `offices.capture_token_hash` -> PowerShell RNG + SHA-256 -> token not written to the repo; hash prefix `17df7ca27e37`
- Deployed the capture endpoint -> `supabase_deploy_edge_function capture-quote` -> `status ACTIVE`, `verify_jwt false`
- Parsed capture -> signed POST `capture-test-001` -> `{"status":"parsed","needs_details":false,...}`
- Replay same provider id -> same POST again -> `{"duplicate":true,...}`, no second row
- Unreadable amount -> POST `capture-test-002` with no Amount line -> `{"status":"flagged","needs_details":true,...}`
- Wrong token -> POST with `x-capture-token: wrong-token` -> `HTTP 401 {"error":"capture address or token is not valid"}`
- Send date from the payload, not receipt -> `GET quotes?client_name=eq.Ironbark Timber` -> `sent_at 2026-10-23T08:40:41Z` (the supplied date) while `created_at 2026-10-26T08:40:43Z`
- Capture ledger -> `GET capture_messages` -> `capture-test-001 parsed`, `capture-test-002 flagged`; duplicate replay did not add a message
- Flagged test row removed afterwards -> `delete from quotes where client_name='Greyline Packaging'` -> A total stayed `5899000`; Ironbark Timber kept as the captured row

## Step 4–5 — the board and the truth

- Frontend scaffolded (React 19 + Vite 6 + TypeScript + TanStack Query + Tailwind 4 + Radix Dialog) -> `npm install` -> `added 151 packages`
- Production build -> `npm run build` -> `181 modules transformed`, `dist/index.html 580.45 kB`, gzip `167.42 kB`
- Unit tests -> `npm test` -> `8 passed`
- Total vs rows cross-check -> REST board rows and total view -> priced sum `5899000`, unpriced `1`, view total `5899000`, view count `9`; the first PowerShell check reported `False` only because `.Count` on a single object was blank, and the corrected check matched
- Ten-day boundary and timezone -> SQL `days_since(now()-'10 days')` -> `10`; 9 days -> `9`; 11 days -> `11`; a 23:30 Sydney send -> `1` calendar-day difference, not 2
- Closed rows have the event that earns them -> SQL join on `quote_events` -> Southern Cross Dairy `won` / yes event `true`; Pilbara Mining Services `lost` / lost event `true`
- Every row has a stage -> SQL -> `rows_without_stage = 0`
- Append-only grants -> SQL -> authenticated INSERT/UPDATE/DELETE on `quote_events` all `false`; INSERT on `quotes` `false`; `log_quote_event` execute `true`; `capture_quote` execute `false`
- Delta test with live RPCs -> start `5899000`; create $1,000 -> `5999000`; call -> `5999000`; yes -> `5899000`; reopen -> `5999000`; lost -> `5899000`; create $2,500 -> `6149000`; lost -> `5899000`
- History after the delta test -> `created -> call -> yes -> reopen -> lost`
- Browser loop on the deployed app -> Playwright: login as Harbourline -> `$56,230`, 8 rows, stats `8 / 3 / 1`; add a $1,000 quote -> `$57,230`; mark it won -> `$56,230`; row gone; console errors `none`

## Step 6–7 — realtime, phone layout and states

- Realtime on two contexts -> log a call on phone A, wait on phone B -> `WAITING` -> `CHASING` in `827 ms`, no refresh
- 375 px layout -> Playwright viewport 375 -> `scrollWidth: 375`, `innerWidth: 375`
- Tap targets -> 37 row buttons at 375 px -> `minTap: 44`
- Fonts -> `document.fonts` -> Bricolage Grotesque 700 and 800 `loaded`; IBM Plex Sans 400/600 `loaded`; `document.fonts.status = loaded`; requests to `fonts.googleapis.com` and `fonts.gstatic.com` returned `200`
- Empty office (Nullarbor Freight) -> login -> total text `Nothing waiting`, `$0` absent, 0 rows
- Board failure -> block `board_rows` with Playwright route abort -> total `Board unavailable`, heading `The board could not load`, 0 rows
- Console errors -> all runs except the forced failure -> `none`; the forced failure logged only the aborted requests it was meant to cause
- Contrast -> Node WCAG calculation -> ink/orange `5.31`, ink/paper `14.45`, muted/paper `4.87`, muted/surface `5.45`, white/ink `18.05`, orange-deep/orange-soft `5.41`, ink/waiting-badge `13.11`, orange/ink `5.79`, white/ink-soft `14.87`, orange-deep/paper `5.80`

## Step 8 — deploy and handover checks

- First host attempt: built bundle uploaded to Supabase Storage -> public URL -> `HTTP 200 type=text/plain`; HTML would render as source, so abandoned
- Edge Function first attempt to serve HTML -> `HTTP 200` but gateway forced `Content-Type: text/plain` and `CSP: default-src 'none'; sandbox`; abandoned
- Vercel deploy of the built `dist` -> `vercel deploy dist --prod --yes` -> `https://quotes-to-chase.vercel.app`, `HTTP 200 text/html`
- Accidental extra project created by the CLI while relinking -> `vercel project remove dist` -> `Success! Project dist removed`
- Production alias after the final build -> `curl -D` -> `HTTP 200`, `Content-Type: text/html; charset=utf-8`
- Deployment protection -> `vercel project protection quotes-to-chase` -> `ssoProtection {"deploymentType":"all_except_custom_domains"}`; the public production alias was fetched anonymously and served the app
- Bundle key check -> regex over `dist/index.html` -> one JWT, `role=anon`; `service_role` absent; `SUPABASE_SERVICE_ROLE_KEY` absent; `sb_secret_` appears only in the supabase-js prefix check
- Signups -> POST `/auth/v1/signup` with a valid-domain address -> `HTTP 500 {"msg":"Database error saving new user"}`; a direct unconfirmed `auth.users` insert -> `ERROR 42501: Sign-ups are closed...`; demo sign-in still `HTTP 200`
- Logical backup -> `node scripts/export-backup.mjs` -> `evidence/backup-2026-10-26.json`, counts `offices 3, profiles 3, quote_stages 4, quotes 12, quote_events 17, capture_messages 1`, SHA-256 `BD0589B904FBDB5DD8B8C2E41C8DC4D414C695D36CC6B1A2F2B6953D480547A1`
- Live response after help chat -> `curl` -> `HTTP 200`, `593425` bytes, SHA-256 `94E265B438930307577F840EC1E43F18B110A109191EF0A67A6D27C696EF2821`
- Final data state -> SQL -> A: 9 open rows, total `5899000`, unpriced `1`; B: 1 open row; C: 0

## Blocked / not proven

- Inbound email provider -> no domain, Resend account or MX control in this session; the signed capture endpoint is tested but real email delivery is `BLOCKED`
- Backup restore -> no database password, second hosted project or local Postgres/Docker available; a logical export was written but not restored, so the restore criterion is `BLOCKED`
- Physical phone -> all phone checks used Chromium at 375 px, not a real handset -> `UNVERIFIED: phone`
- Timed three-minute demo -> not run with a stopwatch -> `UNVERIFIED: demo timing`
- Nightly `pg_dump` to R2 -> no R2 bucket or database credentials -> `BLOCKED`

## Help chat without n8n (20 Dec)

- Checked the old n8n instance -> `POST https://hackathon10.app.n8n.cloud/mcp-server/http` (MCP initialize from `~/.config/kilo/kilo.jsonc`), `GET /`, and `GET /webhook/b3e78565-.../chat` -> all `HTTP 404 "404 - No instance here"`; no `n8n_*` tools in this session -> old workflow, business name and production chat URL are unreachable
- Found the Supabase project paused -> `supabase_get_project` -> `status: INACTIVE`; `supabase_restore_project` -> `success`; waited -> `ACTIVE_HEALTHY`; data intact -> `quotes 13, offices 3, profiles 3, events 19, leads 0`
- Help-chat leads table -> `supabase_apply_migration help_chat_leads` -> `success` (first attempts timed out while the project was paused)
- Parsed `faq.txt` -> `node scripts/build-faq.mjs` -> `entries 20 ids 1..20`, `faq.ts 5421 bytes`
- Deployed the FAQ chat backend -> `supabase_deploy_edge_function help-chat` -> `status ACTIVE`, `verify_jwt false`, `version 1`
- Function tests -> `node scripts/test-chat.mjs` -> pricing `$1,000 / $400`; timing `Two weeks`; phone question returns contact; refund -> fallback `state=ask_name`; bad email stays `ask_email`; good email saves; empty `422`; 1001 chars `413`; GET `405`
- Lead persisted -> `select ... from public.chat_leads` -> `Test Lead / test.lead@example.com / Do you offer a refund?`; test leads removed later -> remaining `0`
- Public/CORS check -> `curl -X OPTIONS` -> `204`, `Access-Control-Allow-Origin: *`; POST without apikey -> `200`; auth/anon table privilege on `chat_leads` -> `false / false`, policies `0`
- Frontend -> added `ChatWidget.tsx`, mounted at the app root in `main.tsx`; `npm run build` -> `591.15 kB`, gzip `170.14 kB`
- Local browser run -> `node scripts/verify-chat.mjs` on `http://127.0.0.1:5173/` -> launcher `x=1364 y=924` (56×56); title `Freight Desk Works`; pricing reply contains `$1,000` and `$400`; fallback -> name -> email -> saved; board chat `Two weeks`; 375 px `scrollWidth 375 = innerWidth 375`, panel 351×560, input 16px; console errors `none`
- GitHub -> `git init`, commit `Add Freight Desk Works FAQ help chat`, `gh repo create pazhamalil-lab/quotes-to-chase --public --source . --remote origin --push` -> `https://github.com/pazhamalil-lab/quotes-to-chase`, `[new branch] main -> origin/main`
- Vercel CLI was logged out -> `vercel deploy --prod` -> `Error: Not authorized`; `vercel login` device flow -> `Congratulations! You are now signed in.`; `vercel whoami` -> `pazhamalil-6566`
- Production deploy -> `vercel deploy --prod --yes` -> `https://quotes-to-chase.vercel.app` aliased, ready in 19s
- Live Playwright run -> `APP_URL=https://quotes-to-chase.vercel.app/ node scripts/verify-chat.mjs` -> status `200`; pricing reply includes `$1,000` and `$400`; fallback -> name -> email -> saved; board `$69,070` / 10 rows; `Two weeks`; mobile metrics pass; console errors `none`
- Live response -> `curl` -> `HTTP 200`, `text/html; charset=utf-8`, `593425` bytes, SHA-256 `94E265B438930307577F840EC1E43F18B110A109191EF0A67A6D27C696EF2821`; markers `chat-launcher` and `Freight Desk Works` present
- Screenshots -> `evidence/13`–`18`; `test-chat.mjs` uses a forced IP only because the local router's DNS still cached the paused state; the normal resolver later recovered
