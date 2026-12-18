# Spa Gamify: single reference for rebuild and future work

Owner: Dhaval (owns the Hand & Stone spa, South Trail Crossing, Calgary). Consolidated 2026-12-17 from the two earlier CLAUDE.md files. This is the one file to read first; `design.md` and `docs/option-c-performance-pay-plan.md` stay as deep references.

## 1. Status at a glance (2026-12-17)

- The app exists, is deployed (Next.js + Supabase on Vercel), and works with the "Option C: Performance Pay" reward model only partly built.
- **Source recovered 2026-12-17** into `spa-gamify-recovered/` (from commit `b2cc6c5`, GitHub `envosue/spa-gamify`). It type-checks clean and `npm install` works. The old `spa-gamify/` folder is broken (empty source files) and is kept only as a backup until the new one is confirmed good. Work in `spa-gamify-recovered/`.
- **Database restored and checked 2026-12-17:** migrations 000 to 009 are all applied in the live DB. The 009 file was lost (it was applied by hand, so the tracker stored no SQL); it was reconstructed from the live schema and functions and saved as `supabase/migrations/20250101000009_assigned_daily_tasks.sql` in the recovered repo, not yet committed. The admin UI that used 009 (assigning owners, calling `reassign_daily_task`) was never committed and must be rebuilt. `design.md`, the reward plan doc and this file were copied into the recovered repo but are not yet committed.
- Next build work: the daily roles-and-ownership layer (section 3 and 4). Nothing of it is built yet.

## 2. Goal

Two layers in one app, for a 5-person spa team open **7 days a week** (~30 days/month):

1. **Gamification (built, partly):** daily checklists, peer verification, points, badges, leaderboard, rewards, admin panel.
2. **Roles and ownership (planned):** every task has **exactly one named owner per shift**. Shared responsibility ("the team", "everyone") is what this replaces, because shared tasks leave nobody accountable and work does not get finished.

## 3. Daily roles-and-ownership process (agreed design)

Each day has two shifts: 9:00 AM to 3:00 PM (morning) and 3:00 PM to 9:00 PM (evening). Each shift has 2 estheticians and 2 spa associates, on rotation. On busy days shifts overlap and extra staff are added.

Four slots per shift, one named person each:

| Slot | Who | Owns | Done means |
|---|---|---|---|
| Shift Lead | Esthetician 1 | Own room set-up and reset; lights on at open / off at close; handoff (3:00 PM) or closing check (9:00 PM); sign-off of all slots | Every slot initialed on the log |
| Esthetician: Laundry + Washroom | Esthetician 2 | Own room set-up and reset; full laundry cycle (wash, dry, fold, shelve, rooms stocked with linens); washroom cleaning and restocking | Room ready before each client, reset within 10 min after; no wet or unfolded loads left; washrooms clean and stocked at 3:00 PM and at close |
| Back + Stones | Associate 1 | Back-of-house tidy and supply areas; mopping the back (evening shift); salt stone cleaning and storage | Back tidy, floor mopped; stones cleaned and stored after the last stone service |
| Front + Garbage | Associate 2 | Front area and reception tidy; mopping the front (evening shift); daily garbage: empty and reline all bins (rooms, washrooms, front, back) and take garbage out | Front tidy, floor mopped; bins emptied and relined at 3:00 PM and at close; garbage out at close |

Rules:
1. One owner per slot; a slot never has "everyone" as owner.
2. Names are assigned before the shift (daily assignment sheet / schedule build).
3. "Done" has a definition (last column above).
4. The Shift Lead signs off each slot at handoff and at close. This replaces peer verification for these tasks.
5. Helping does not transfer ownership; the owner still confirms the task is finished.
6. Incomplete tasks trace to the slot owner. First miss is coaching; a repeated miss is a performance conversation.
7. Handoffs: the outgoing owner writes status in the log at 3:00 PM (especially laundry and stones). If nothing is logged, the outgoing owner is accountable for the gap.
8. Overlap days: extra staff get their own named slot, never a shared task. Extra esthetician = Room Turnover (reset rooms between services). Extra associate = Runner and Restock (linens, towels, supplies). Original owners stay accountable for their own slots.
9. Absences: the Shift Lead reassigns the absent person's slot to a named person at the start of the shift. No slot starts the shift without a name.
10. Rotation: each week, swap Shift Lead and Laundry + Washroom between the two estheticians, and Back + Stones and Front + Garbage between the two associates.
11. Closing tasks (mopping front and back, final laundry, stone storage, garbage out, lights off) fall on the evening shift.

Printable version: Claude Doc "Spa Daily Roles and Ownership" (https://claude.ai/artifact/H6n76gdd6BkTPRqKXhfgPu): slot cards, daily assignment sheet, handoff and sign-off log.

## 4. Planned changes to the app

1. **Slot model:** the four slots above, with their checklists loaded as scheduled tasks and subtasks.
2. **Daily assignment screen:** lead (or admin) picks a name per slot per shift; weekly auto-rotation as default, manual override.
3. **Handoff notes** at 3:00 PM and at close.
4. **Lead sign-off** replaces peer verification for slot tasks.
5. **Alert to Dhaval** (text or email, can go through GHL) for any task still `open` at the end of a shift.
6. **Keep points and rewards;** award points for on-time completion with a clean lead sign-off.

Design decisions:
- Individual identity (not a shared PIN), so each completion ties to one person.
- The schedule cannot be read from Zenoti (no API), so assignments are entered in the app with a rotation default.
- A shared tablet at the front or back desk, so the app does not depend on staff phones.

To resolve when building: the app's `time_slot` values (morning / midday / evening / anytime) do not match the two shifts (9-3, 3-9); decide how shifts map onto them or replace them for slot tasks. Migration 009 already gives per-person assignment: `scheduled_tasks.assigned_to` is a fixed default owner per recurring task, and `reassign_daily_task` changes one day's owner. There is no per-shift assignment yet, so the roles layer needs a rotation/assignment table or screen on top of this (the owner of an instance is stored in `daily_task_instances.completed_by`).

## 5. Existing app: Spa Gamify

**Stack:** Next.js 16 (App Router, Turbopack), React 18, TypeScript, Tailwind 3, Supabase (Postgres + Auth + RLS, free tier), Vercel (cron in `vercel.json`). Packages: `@supabase/ssr`, `@supabase/supabase-js`, `lucide-react`. Everything runs on free tiers. (The old README says Next 14; `package.json` has `^16.3.4`, so 16 is right.)

**Layout (from commit `b2cc6c5`):**
```
src/app/            layout, page, globals.css, login, dashboard, daily, tasks, verify,
                    leaderboard, rewards, profile, admin (6 tabs), reset-password,
                    auth/callback, rules (in later working copy; not in the commit)
src/app/api/        daily-tasks, monthly-reset (crons), admin/reset-password
src/components/     AppShell (auth wrapper), TopBar (points + avatar), BottomNav (5 tabs: Home, Daily, Tasks, Verify, Ranks)
src/lib/            supabase-browser.ts, supabase-server.ts, utils.ts (badge helpers, time formatting)
src/types/          database.ts
src/proxy.ts        auth gate (Next 16 name for middleware); public paths /login, /auth/callback, /reset-password
supabase/           config.toml, setup.sql, migrate.mjs, migrations/
vercel.json         crons
```
`src/middleware.ts` also sits in the working folder. It is the stale pre-rename copy (no `/reset-password` public path). Next 16 uses `proxy.ts`; delete `middleware.ts` after recovery so the two do not conflict.

**Database (migrations 0 to 8 are in git; 9 is lost):**

| Migration | Adds |
|---|---|
| 000 core_tables | profiles, task_categories, tasks, task_completions, rewards, redemptions, badges, RLS, `handle_new_user` auth trigger |
| 001 daily_tasks | scheduled_tasks, daily_task_instances, `generate_daily_tasks`, `claim_daily_task`, `complete_daily_task` |
| 002 subtasks | task_subtasks, daily_subtask_completions |
| 003 monthly_leaderboard | monthly_leaderboards, point columns on profiles, `verify_task_completion`, `verify_daily_task`, `reset_monthly_leaderboard` |
| 004 seed_data | default tasks, badges, rewards, schedules, subtasks |
| 005 fix_points_sync | recalculates all points from verified data (safe to re-run) |
| 006 activity_logging | activity_logs (admin-viewable), `start_daily_task`, `log_subtask_activity`, updated complete/verify functions |
| 007 fix_bonus_task_logging | updated `verify_task_completion` |
| 008 estimated_minutes | `tasks.estimated_minutes` |
| 009 assigned_daily_tasks | `scheduled_tasks.assigned_to` (default owner, FK profiles, on delete set null); `generate_daily_tasks` creates assigned tasks already `claimed` with `completed_by` = owner; new `reassign_daily_task(instance_id, new_assignee)` (open or claimed only). File reconstructed 2026-12-17 from the live DB (original lost, was applied by hand) |

Instance statuses: `open`, `claimed`, `pending_verification`, `verified`, `missed`. Roles: `employee`, `admin`. Points columns on profiles: `total_points` (spendable balance), `monthly_points` (resets on the 1st), `all_time_points` (never resets).

**Cron (`vercel.json`):** `/api/daily-tasks` at `0 6 * * *` (6 AM UTC) generates the day's instances; `/api/monthly-reset` at `0 0 1 * *` snapshots the leaderboard and resets monthly points.

**Environment variables** (template in `.env.example`; real values in `.env.local` and Vercel, never print or commit them): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`.

**Setup from scratch:** create a Supabase project, copy the three keys, `npm install`, copy `.env.example` to `.env.local`, apply migrations in order (Supabase CLI `supabase link` + `supabase db push`, or `npm run migrate` after running `supabase/setup.sql` once, or paste each file into the SQL Editor). Sign up, then set your own `profiles.role` to `admin` in the Table Editor. Deploy by importing the GitHub repo into Vercel with the four env vars.

## 6. Reward system: Option C, Performance Pay

Full plan: `docs/option-c-performance-pay-plan.md`. Keep it in sync with the in-app `/rules` page (tabs: Points, Streaks, Badges, Rewards, Daily caps, Fair play, Reminders, FAQ). **Any rule change updates both, including the FAQ.**

**1 point is about $0.10.** Budget target about $350 to $750 per month for 5 people.

- **Earning:** daily task +10; all subtasks done +5; speed bonus +3 (only if verified). Bonus tasks: 5-star review +50, retail sale +20, rebook +20, upsell +15, deep clean +15, follow-up call +15, restock +10, training module +30 (one-time). Streaks (cumulative): full day +25, 3-day +40, 7-day +150, 14-day +350, perfect 30-day month +750; only missed days break a streak, admin-marked days off do not. Peer shout-out: receive +10, give +3. Monthly competitions: #1 +200, #2 +100, #3 +50, most 5-star reviews +150, longest streak +100.
- **Verification:** verifier approves +5; catching bad work +10 total; rejection needs a written note. Rejected submitter -10 (net swing -20), and rejection does not break the streak. 3 rejections in a week = 24-hour submission cooldown. Tasks done in under 60 s are auto-held for review; under 30 s flagged suspicious.
- **Daily caps:** shout-outs given 1/day; verification bonuses 8/day; bonus submissions 5/day; same verifier to same person 2/day (admin exempt); never self-verify.
- **Collusion:** completer loses points plus -10 (net -20); verifier loses bonus plus -15 (net -20). Escalation: 1st penalties + written warning; 2nd + one-week suspension (completer) or verification ban (verifier); 3rd removed from rewards for the season. Clawback hits `total_points` and `season_points` only, never `all_time_points` or lifetime badges. Admin flags: verification under 30 s, same pair daily, burst completions, fast-complete + instant verify. "Flag as collusion" applies penalties, logs, counts offenses, notifies both.
- **Badges, two tracks:** lifetime tiers on `all_time_points`: Bronze 200, Silver 600, Gold 1,500, Platinum 3,000, Diamond 6,000, Legend 10,000, Icon 15,000. Season tiers on `season_points`, reset Jan 1 and Jul 1, zen-garden names: Pebble 150, Stone 500, Boulder 1,200, Mountain 2,500. Season prizes: #1 $75 + Season Champion trophy, #2 $50, #3 $25, hitting Mountain +500 lifetime pts (+ $50 and "Season MVP" tag), Most Improved (+2 tiers) $25. Spending points never affects badges. Past seasons go to `season_history`.
- **Rewards:** tiers Quick wins 25 to 100 pts, Mid-range 150 to 200, Premium 400 to 750, Elite 1,200 to 3,000. Caps: $150 per employee per month, 1,500 pts per month. Priced at business cost, not retail.
- **Reminders:** morning summary, midday nudge (under 50% done), end-of-day warning (2 h before close), streak-at-risk alert. Admin sets times; staff can snooze but not disable.

**Implementation status:** the plan doc, `/rules` page, and the Dashboard and Daily pages (aligned to design.md) are done. **Still the old system in code and DB:** badge thresholds (`getNextTier` in `utils.ts` is 50/200/500/1000 for Bronze to Platinum; verifier gets +2), seed data and reward catalog, streaks, shout-outs, season points and reset, rejection penalty, collusion tooling, pair rotation, reminders, redemption caps.

Planned phases: (1) foundation: migrations for thresholds, points, rewards, plus `getNextTier`; (2) streaks; (3) shout-outs and reminders; (4) budget controls, anti-gaming, season logic, admin dashboard. Planned schema: tables `streaks`, `peer_shoutouts`, `monthly_competitions`, `task_reminders`, `season_history`; columns `profiles.longest_streak`, `redeemed_points`, `season_points`, `season_tier` ('none'|'pebble'|'stone'|'boulder'|'mountain'); `rewards.category`, `rewards.real_cost`.

## 7. UI conventions (full detail in `design.md`; follow it for all UI work)

- 8pt grid, Major Third type scale: xs 10, sm 13, base 16, md 20, lg 25, xl 31, 2xl 39 px. Font Inter. Radius: sm 8 (tags), md 12 (cards, buttons), lg 16, xl 20 (empty states).
- Purple/violet primary. No green theme. Text meets WCAG AA: never gray-400 for readable text, use gray-500 or darker.
- **The custom 8pt spacing scale in the Tailwind config distorts `w-8`, `w-12`, `w-16`.** For exact sizes use inline `style={{ width, height }}` (avatars 44px, badge circles 72px with 36px emoji, status icons 32px with 16px svg).
- Use static class maps (e.g. `CATEGORY_STYLES`), never dynamically built Tailwind classes (purging breaks them).
- Section headers: sentence case, colored dot, no `uppercase tracking-wider`. Use `shadow-card` / `shadow-card-hover`; `scrollbar-hide` lives in `globals.css`.
- Each status has its own icon shape and color (open, in progress, needs review, verified, missed).
- Dashboard: 44px avatar header, 2x2 stats grid, circular badges, podium leaderboard (2nd-1st-3rd), compact quick actions (Daily, Bonus, Verify, Rules).
- Pages **not yet aligned to design.md:** Tasks, Progress, Profile (still green), Rewards, Verify, Admin, Login.

## 8. Build and verify

`next build` fails in the sandbox (SWC download blocked). Verify types with `npx tsc --noEmit --incremental false`. Run migrations manually in the Supabase SQL Editor or with `npm run migrate`; migrations 007 to 009 may still be pending in production.

## 9. Known issues

- **Cron routes do not enforce `CRON_SECRET`:** `/api/daily-tasks` checks it but still proceeds when it is wrong or missing. `vercel.json` also puts a literal `${CRON_SECRET}` in the cron path, which Vercel does not expand. Fix when rebuilding: return 401 unless the `Authorization: Bearer $CRON_SECRET` header matches (Vercel sends it automatically for crons).
- `supabase/.temp/*` is committed in git (project ref and pooler URL). Add it to `.gitignore` and remove it from tracking.
- README is stale: Next 14, migrations listed only to 005, old badge tiers.
- Do not read or print `.env.local*` files (they hold Supabase keys).

## 10. Source recovery (done 2026-12-17)

What happened: in the old `spa-gamify/` folder every page, component, route, type file, `vercel.json`, `next.config.js` and migration became empty (all NUL bytes), leaving hidden temp copies (`.page.tsx.AbC123`, 8 per file). The local git had no commits. Likely cause: a sync or restore tool interrupting writes (unconfirmed). The git pack inside survived and was verified.

What was done: commit `b2cc6c5` ("Add some extra layers for task management", 12 commits) was exported to `spa-gamify-recovered/` (56 files, none empty), `design.md` and `docs/` were copied in, `npm install` ran, and `tsc --noEmit` passes. Git history in the recovered folder is linked to `origin` = `git@github.com:envosue/spa-gamify.git` at `b2cc6c5`.

Still to do:
1. Commit and push `design.md`, `docs/` and `CLAUDE.md` so they are no longer only on disk.
2. Migration 009 is reconstructed. Still check the Vercel deployment and GitHub for anything newer than `b2cc6c5` (especially the admin UI for assigning owners).
3. Move the project out of any synced folder, then retire the old `spa-gamify/` folder (do not delete it until step 1 is pushed).
4. Run `npm audit fix` (next 16.x critical, plus sharp, ws, source-map-js, semver) and then `npm run build`.

## 11. Open questions for Dhaval

- Who is the Shift Lead each day, and is the lead the person who signs off?
- Should each area handle its own bins, or one person (Associate 2) handle all bins? Current design: Associate 2 handles all bins.
- Alerts: text, email, or GHL workflow?
- Is there anything on GitHub or Vercel newer than `b2cc6c5`, especially the admin UI for assigning owners?

## 12. Reference files

- `spa-gamify/design.md`: design system (tokens, contrast pairings, component recipes).
- `spa-gamify/docs/option-c-performance-pay-plan.md`: full reward system plan.
- `spa-gamify/README.md`: setup walkthrough (stale in places, see section 9).
- Claude Doc "Spa Daily Roles and Ownership": printable roles process.
