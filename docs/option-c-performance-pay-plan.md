# Option C: Performance Pay — Complete Reward System Plan

## Overview

Points convert to real money. Every task has tangible value. Strongest engagement driver with built-in budget controls.

**Core principle**: 1 point ≈ $0.10 (10 cents). This makes the math transparent for both employees and the business.

**Schedule**: Spa is open **7 days a week** (~30 days/month). All budget projections use 30 workdays/month.

---

## 1. Point Economy — Earning Actions

### Daily Tasks (assigned checklist)

| Action | Points | Notes |
|--------|--------|-------|
| Complete a daily task | **+10** | Flat +10 for simplicity |
| Complete all subtasks (full checklist) | **+5 bonus** | Encourages thoroughness, not just marking done |
| Speed bonus (under estimated time) | **+3** | Only if verified — prevents rushing |

**Daily task ceiling**: An employee with ~8 daily tasks earns **80–120 pts/day** from dailies alone.

### Bonus Tasks (voluntary, self-initiated)

| Action | Points | Notes |
|--------|--------|-------|
| Retail product sale | **+20** | Revenue-generating |
| Client rebook | **+20** | Revenue-generating |
| Collect 5-star review | **+50** | Highest value — directly grows business |
| Complete upsell | **+15** | Revenue-generating |
| Deep clean room | **+15** | High-effort maintenance |
| Client follow-up call | **+15** | Retention |
| Restock station | **+10** | Standard maintenance |
| Training module | **+30** | Investment in skills (one-time per module) |

### Streak Bonuses (biggest engagement lever)

| Streak | Points | How it works |
|--------|--------|--------------|
| Full day (all assigned tasks done) | **+25** | Awarded automatically at end of day |
| 3-day streak | **+40** | 3 consecutive full days |
| 7-day streak (full week) | **+150** | All 7 days complete — spa runs 7 days/week |
| 2-week streak (14 days) | **+350** | Significant milestone |
| Monthly perfect (30 days) | **+750** | Elite achievement — entire month |

**Streak rules**: A "full day" means every assigned daily task verified. Missing or rejected tasks break the streak. Streak resets on missed days only — scheduled days off don't break it (admin marks days off).

### Peer Recognition

| Action | Points | Notes |
|--------|--------|-------|
| Receive a shout-out from a peer | **+10** | Given, not claimed |
| Give a shout-out | **+3** | Small reward for recognizing others |

**Daily cap**: Each employee can give max **1 shout-out/day** (prevents point farming).

### Verification & Rejection

| Action | Points | Notes |
|--------|--------|-------|
| Verify a teammate's task (approve) | **+5** | Standard verification bonus |
| Catch a bad completion (reject) | **+10** | +5 normal + 5 catch bonus — rewards thorough checks |
| **Get rejected by verifier** | **-10** | Lose what you would have earned — no free rides |

**Rejection rules**:
- The -10 penalty matches the +10 you would have earned, so a fake completion nets -10 instead of +10 (a 20-point swing).
- Rejections do **not** break your streak — the penalty is points-only.
- The verifier must leave a note explaining what was missing (required field on rejection).
- 3 rejections in a week still triggers a 24-hour submission cooldown.

**Cap**: Max 8 verification bonuses/day per verifier.

### Monthly Competitions

| Achievement | Points | Notes |
|-------------|--------|-------|
| #1 monthly points leader | **+200** | Leaderboard champion |
| #2 monthly | **+100** | Runner up |
| #3 monthly | **+50** | Third place |
| Most 5-star reviews (month) | **+150** | Client-facing excellence |
| Longest streak (month) | **+100** | Consistency champion |

---

## 2. Badge System (Dual Track)

Everyone has **two badges** displayed on their profile: a **Lifetime tier** (permanent, never lost) and a **Season tier** (resets every 6 months). This keeps both long-term loyalty and short-term competition alive.

### Lifetime Tiers (permanent — based on all-time points)

| Tier | Points Required | Timeline | Unlocks |
|------|----------------|----------|---------|
| **Bronze** | 200 | ~2 weeks | Badge on profile, bronze avatar ring |
| **Silver** | 600 | ~4 weeks | Priority shift selection once/month |
| **Gold** | 1,500 | ~2.5 months | 1 free spa treatment/quarter + gold ring |
| **Platinum** | 3,000 | ~4 months | "Senior" title + first pick on time-off requests |
| **Diamond** | 6,000 | ~8 months | 2 free spa treatments/quarter + diamond ring + $50 bonus |
| **Legend** | 10,000 | ~12 months | Permanent "Lead" title + 1 paid day off/quarter + legend ring |
| **Icon** | 15,000 | ~18 months | Name on the spa "Wall of Fame" + $100 quarterly bonus + custom avatar ring color |

**Why 7 tiers?** Platinum at 3,000 pts was the ceiling — reachable in ~4 months. After that, nothing to chase. Diamond/Legend/Icon extend the goal line across the full first year and beyond, so top performers always have a next milestone.

### Season Tiers — "Zen Garden" (reset every 6 months — Jan 1 & Jul 1)

Seasons use a separate `season_points` counter that resets to 0 on Jan 1 and Jul 1. Everyone starts fresh each season. Season tiers use the Zen Garden naming theme.

| Season Tier | Points Required | Timeline (within season) | Season Perk |
|-------------|----------------|-------------------------|-------------|
| **Pebble** | 150 | ~2 weeks | Season badge on profile |
| **Stone** | 500 | ~5 weeks | Pick one bonus shift/schedule preference |
| **Boulder** | 1,200 | ~2.5 months | Free spa product of choice |
| **Mountain** | 2,500 | ~4.5 months | $50 season bonus + "Season MVP" tag |

**Season-end rewards** (awarded on Jun 30 and Dec 31):

| Achievement | Reward |
|-------------|--------|
| #1 season points | **$75 bonus + "Season Champion" trophy on profile** |
| #2 season | **$50 bonus** |
| #3 season | **$25 bonus** |
| Hit Mountain tier | **Bonus 500 lifetime points** (helps toward Diamond/Legend/Icon) |
| Improved 2+ tiers from last season | **"Most Improved" badge + $25 bonus** |

**Why seasons work**: New hires aren't permanently behind — they can win a season from day one. Veterans stay motivated because every 6 months is a fresh race. And hitting Mountain feeds back into lifetime progress (500 bonus pts), connecting the two tracks.

### Badge & Redemption Policy

**Lifetime badges are permanent.** Based on `all_time_points` (lifetime total earned), which never decreases. Spending points on rewards uses `total_points` (available balance) — your lifetime tier is unaffected.

**Season badges reset.** On Jan 1 and Jul 1, `season_points` goes to 0 and season tier goes back to "none." Previous season results are saved in history.

Example: You have 3,200 all-time pts (Platinum lifetime) and 800 season pts (Stone). You redeem 200 pts on a reward. Available balance drops to [balance - 200], but both your Platinum lifetime and Stone season stay — spending doesn't touch either badge.

**Once earned, a lifetime badge can never be lost. Season badges are earned fresh each cycle.**

---

## 3. Reward Catalog

### Tier 1 — Quick Wins (keep motivation loop tight)

| Reward | Cost | Real $ Cost to Business | Notes |
|--------|------|------------------------|-------|
| $10 payout | 100 pts | $10 | Cash via payroll or Venmo |
| Free lunch | 75 pts | ~$8–12 | Order from nearby restaurant |
| $5 coffee card | 50 pts | $5 | Starbucks/local cafe |
| Pick your playlist for the day | 25 pts | $0 | Fun/free perk |

### Tier 2 — Mid-Range

| Reward | Cost | Real $ Cost | Notes |
|--------|------|-------------|-------|
| $20 payout | 200 pts | $20 | Cash |
| 1-hour early leave | 150 pts | ~$15 (labor) | Popular flexibility perk |
| Free spa product (retail) | 150 pts | ~$10–20 (cost) | At cost, not retail price |
| Priority shift pick (1 week) | 200 pts | $0 | Schedule flexibility |

### Tier 3 — Premium

| Reward | Cost | Real $ Cost | Notes |
|--------|------|-------------|-------|
| $50 payout | 500 pts | $50 | Matches 1pt = $0.10 rate |
| Half-day off (paid) | 400 pts | ~$40–60 (labor) | Very popular |
| Free spa treatment | 500 pts | ~$30–50 (cost) | Cost price, not retail |
| $75 + choose your day off | 750 pts | ~$75 + labor | Premium flexibility |

### Tier 4 — Elite (for top performers)

| Reward | Cost | Real $ Cost | Notes |
|--------|------|-------------|-------|
| $150 bonus | 1,500 pts | $150 | Big milestone reward |
| Full paid day off | 1,200 pts | ~$100–150 (labor) | |
| $300 + paid day off | 3,000 pts | ~$300 + labor | Platinum-tier achievement |

---

## 4. Monthly Budget Model

### Per-employee projections (30 days/month, 7-day week)

| Activity Level | Monthly Points Earned | Likely Redemptions | Business Cost |
|---------------|----------------------|-------------------|---------------|
| **Low** (does assigned tasks only, no streaks) | ~350 pts | $10 payout + coffee card | ~$15/mo |
| **Medium** (dailies + some bonus + weekly streaks) | ~700 pts | $50 payout + lunch | ~$60/mo |
| **High** (all dailies + bonus tasks + full streaks) | ~1,200 pts | $50 + half-day or treatments | ~$120–150/mo |
| **Elite** (everything + competitions + reviews) | ~1,800 pts | $150 bonus | ~$150/mo (capped) |

### Team budget (5 employees)

| Scenario | Monthly Total | Annual Total |
|----------|--------------|--------------|
| Conservative (mix of activity levels) | $350–600 | $4,200–7,200 |
| Everyone highly engaged | $600–750 | $7,200–9,000 |

### ROI justification

Each 5-star review (+50 pts = $5 cost) can drive $500–2,000 in new client revenue. Each rebook (+20 pts = $2 cost) retains ~$150–300 in recurring revenue. The program pays for itself if it generates just 1–2 extra reviews and 2–3 extra rebooks per month.

---

## 5. Daily Caps & Anti-Gaming Safeguards

### Daily caps (tightened)

| Earning type | Daily cap | Reason |
|-------------|-----------|--------|
| Peer shout-outs given | **1/day** | Prevents mutual farming |
| Verification bonuses | **8/day** | Prevents verification-only grinding |
| Bonus task submissions | **5/day** | Prevents spam submissions |
| Same-pair verifications | **2/day** | Prevents collusion — forces rotation |
| Self-verification | **Never allowed** | Already enforced — must be different person |

### Speed detection (already exists)

Activity logs track `duration_seconds`. Tasks completed suspiciously fast (under 30 seconds) are flagged in the admin dashboard. **Enhancement**: Auto-hold verification for tasks completed in under 60 seconds.

### Monthly caps

| Cap | Value | Reason |
|-----|-------|--------|
| Max payout redemptions/month | **$150/employee** | Budget ceiling |
| Max redeemable points/month | **1,500 pts** | Prevents hoarding then dumping |

### Verification integrity

- Daily tasks require admin or peer verification (already in place)
- Bonus tasks require photo evidence or admin verification (already in place)
- **Rejected tasks deduct -10 points** from the submitter (matches what they would have earned)
- Verifier earns **+10 total** for catching a bad completion (+5 normal + 5 catch bonus)
- Rejections do **not** break streaks — penalty is points-only
- Verifier must leave a rejection note explaining what was missing
- 3 rejected submissions in a week → 24-hour submission cooldown

### Verification pair rotation

The system prevents the same two people from verifying each other repeatedly:

- **Max 2 verifications per pair per day.** After person A verifies person B twice in one day, the system blocks further A→B verifications until the next day.
- This forces variety and makes collusion harder to sustain.
- Admin verifications are exempt (admin can always verify anyone).

### Collusion policy (admin-enforced)

When a manager discovers that a task completer and verifier both acted in bad faith — task marked done without completion AND verifier approved it knowing it was incomplete:

**Penalties per offense:**

| Offense | Task Completer | Verifier | Additional |
|---------|---------------|----------|------------|
| **1st** | Points clawed back + **-10 penalty** (net -20) | Verification bonus clawed back + **-15 penalty** (net -20) | Written warning logged in system |
| **2nd** | Same penalties + **1-week bonus suspension** (earns 0 pts on all tasks) | Same penalties + **1-week verification ban** | Admin notified |
| **3rd** | Same penalties + **removed from rewards program for rest of season** | Same + **removed for rest of season** | Logged permanently |

**Why the verifier penalty is harsher (-15 vs -10):** Verification is a trust role. Rubber-stamping undermines the entire system, so the consequence reflects that responsibility.

**How the admin applies it:**

1. Admin opens the task in the admin dashboard
2. Selects "Flag as collusion"
3. System auto-applies penalties to both parties, logs the incident, and tracks offense count
4. Both employees see a notification explaining what happened and the penalty

**Detection flags (admin dashboard):**

The admin dashboard surfaces suspicious patterns for spot-checking:

| Flag | What it means |
|------|---------------|
| Verification under 30 seconds | Verifier likely didn't check the work |
| Same pair verifying each other 2x/day every day | Possible mutual arrangement |
| Burst of completions + verifications in a short window | Possible coordinated farming |
| Task completed under 60 seconds + immediately verified | Double red flag |

These flags don't prove collusion — they surface cases for the manager to physically inspect.

---

## 6. Task Reminder System

### How reminders work

The app sends reminders so nobody forgets their assigned tasks.

| Reminder | When | Channel |
|----------|------|---------|
| **Morning summary** | Start of shift (configurable per employee) | Push notification + in-app banner |
| **Midday nudge** | If <50% of daily tasks done by midday | Push notification |
| **End-of-day warning** | 2 hours before shift end if tasks remain | Push notification |
| **Streak at risk** | If current streak will break without action today | In-app alert (highlighted) |

### Admin controls

- Admin can set reminder times per shift (morning/midday/evening)
- Admin can toggle reminders on/off per employee
- Employees can snooze (but not disable) their own reminders

### In-app reminder display

- Dashboard shows a persistent banner when tasks are overdue: "You have X tasks remaining today"
- Streak-at-risk shows as a flame icon turning gray with countdown: "Complete 2 more tasks to keep your 5-day streak!"
- Daily page shows time-slot badges (morning/midday/evening) with remaining count

---

## 7. Rules Page (In-App)

A dedicated `/rules` page in the app explains all system rules so employees can self-serve. Sections:

1. **How points work** — earning actions table, what each is worth
2. **Streak rules** — what counts as a full day, what breaks a streak, day-off handling
3. **Badge tiers** — lifetime tiers (7 levels), season tiers (4 levels), how they interact
4. **Rewards catalog** — what's available, costs, redemption process
5. **Daily caps** — all limits clearly listed
6. **Fair play** — anti-gaming rules, speed detection, cooldowns
7. **Reminders** — how the notification system works
8. **FAQ** — common questions (e.g., "Do I lose my badge if I spend points?")

---

## 8. New Features Required

### Database changes (new migration)

```
-- New tables needed:
1. streaks               — tracks current/longest streak per employee
2. peer_shoutouts        — who gave to whom, message, timestamp
3. monthly_competitions  — tracks competition results per month
4. task_reminders        — reminder schedule per employee
5. season_history        — archived season results (season_id, profile_id, season_points, season_tier, rank, rewards_earned)

-- Column additions:
6. profiles.longest_streak       (integer, default 0)
7. profiles.redeemed_points      (integer, default 0) — total spent, separate from tier points
8. profiles.season_points        (integer, default 0) — resets Jan 1 & Jul 1
9. profiles.season_tier          ('none'|'pebble'|'stone'|'boulder'|'mountain', default 'none')
10. rewards.category             ('cash' | 'time_off' | 'perk' | 'product')
11. rewards.real_cost            (decimal) — business cost tracking
12. redemptions.monthly_cap_check — enforce per-month limits
```

### Seed data updates

```
-- Update lifetime badge thresholds: 50→200, 200→600, 500→1500, 1000→3000
-- Add new lifetime badges: Diamond (6000), Legend (10000), Icon (15000)
-- Add season badge records: Pebble (150), Stone (500), Boulder (1200), Mountain (2500)
-- Update reward catalog with new items and pricing
-- Update task point values to new structure
```

### UI changes

1. **Dashboard**: Add streak counter + streak flame icon
2. **Daily page**: Show streak progress bar ("5/7 days this week")
3. **Profile page**: Add "Total earned" vs "Total redeemed" vs "Available balance"
4. **New page**: Peer shout-outs feed (give/receive)
5. **New page**: `/rules` — full system rules reference
6. **Rewards page**: Categorized catalog (cash / time off / perks / products)
7. **Admin**: Monthly competition results + budget tracking dashboard
8. **Reminders**: Banner on dashboard + notification triggers

### Code changes

1. `getNextTier()` in utils.ts — update thresholds
2. End-of-day cron job — calculate streak bonuses automatically
3. Monthly cron — calculate competition winners + award bonus points
4. Redemption flow — enforce monthly caps
5. New RPC: `give_shoutout(to_user_id, message)`
6. New RPC: `calculate_streak_bonus(user_id, date)`
7. Reminder engine — scheduled checks against daily progress

---

## 9. Implementation Roadmap

### Phase 1 — Foundation (Week 1)
- [ ] Migration: update badge thresholds (200/600/1500/3000)
- [ ] Migration: update task point values
- [ ] Migration: update reward catalog with new items + pricing
- [ ] Update `getNextTier()` in utils.ts
- [ ] Update seed data for new rewards
- [ ] Build `/rules` page

### Phase 2 — Streaks (Week 2)
- [ ] Migration: add streaks table + profile columns
- [ ] Build streak calculation RPC
- [ ] Add streak display to Dashboard + Daily page
- [ ] Add end-of-day streak bonus logic

### Phase 3 — Peer Recognition + Reminders (Week 3)
- [ ] Migration: add peer_shoutouts table + task_reminders table
- [ ] Build shout-out RPC with daily cap enforcement (1/day)
- [ ] Add shout-out UI (give from any teammate's profile)
- [ ] Build reminder engine (morning/midday/end-of-day/streak-at-risk)
- [ ] Add reminder banner to Dashboard

### Phase 4 — Budget Controls (Week 4)
- [ ] Add monthly redemption caps (code + DB constraints)
- [ ] Add anti-gaming: speed hold, submission cooldown
- [ ] Build admin budget tracking dashboard
- [ ] Add monthly competition auto-calculation

---

## 10. Current → New Comparison

| Item | Current | New (Option C) |
|------|---------|---------------|
| Work schedule | 5-day assumed | **7 days/week** |
| Daily task points | 10–20 | 10 (flat) + 5 subtask bonus |
| Lifetime tiers | 4 (Bronze–Platinum) | **7 (Bronze–Icon)** |
| Badge: Diamond | None | **6,000 pts (~8 months)** |
| Badge: Legend | None | **10,000 pts (~12 months)** |
| Badge: Icon | None | **15,000 pts (~18 months)** |
| Season badges | None | **4 tiers, reset every 6 months** |
| Mountain (season top) bonus | None | **+500 lifetime pts** |
| Badge after spending | N/A | **Permanent — never lost** |
| Reward: Free Lunch | 100 pts | 75 pts (more accessible) |
| Reward: Half Day Off | 300 pts | 400 pts |
| Reward: Spa Treatment | 500 pts | 500 pts |
| Reward: $50 Gift Card | 250 pts | 500 pts ($50 cash) |
| Streaks | None | +25/day to +750/month |
| 7-day streak bonus | None | **+150** |
| Peer shout-outs/day | None | **1/day** (was 2) |
| Peer recognition | None | +10 received, +3 given |
| Monthly competitions | None | +50 to +200 |
| Redemption caps | None | $150/mo per employee |
| Rejection penalty | None (0 pts) | **-10 pts per rejection** |
| Verifier catch bonus | None | **+10 total for catching bad work** |
| Speed safeguards | Flagged only | Auto-hold + cooldown |
| Task reminders | None | **Morning / midday / end-of-day / streak-at-risk** |
| Rules page | None | **Dedicated /rules route** |
