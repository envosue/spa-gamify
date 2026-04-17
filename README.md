# Spa Gamify - Employee Rewards & Gamification

A gamification tool for spas to motivate employees with points, badges, leaderboards, and redeemable rewards. Built with Next.js + Supabase, deployable on Vercel.

## How It Works

1. **Employees** sign up and browse available tasks (upsells, cleaning, client care, training)
2. An employee marks a task as completed
3. A **teammate** verifies the completion (peer verification — you can't verify your own tasks)
4. Points are awarded to the completer, and the verifier gets 2 bonus points
5. Points accumulate toward **badge tiers** (Bronze → Silver → Gold → Platinum)
6. Points can be **redeemed** for rewards you define (gift cards, PTO, treatments, etc.)

---

## Quick Start (15 minutes)

### 1. Create a Supabase Project

1. Go to [supabase.com](https://supabase.com) and create a free account
2. Click **New Project**, name it "spa-gamify", and save the **database password**
3. Once created, go to **Settings → API** and copy these values:
   - `Project URL` → your `NEXT_PUBLIC_SUPABASE_URL`
   - `anon` `public` key (starts with `eyJ...`) → your `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `service_role` `secret` key (starts with `eyJ...`) → your `SUPABASE_SERVICE_ROLE_KEY`

### 2. Install & Configure

```bash
git clone <your-repo-url>
cd spa-gamify
npm install
cp .env.example .env.local
```

Edit `.env.local` with your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...your-anon-key
SUPABASE_SERVICE_ROLE_KEY=eyJ...your-service-role-key
CRON_SECRET=any-random-string-you-choose
```

### 3. Set Up the Database

Choose **one** of the methods below to apply the database schema.

---

## Database Migrations

All migrations are in `supabase/migrations/`, using Supabase's timestamp-based naming convention:

| Migration | Description |
|-----------|-------------|
| `20250101000000_core_tables.sql` | Profiles, categories, tasks, completions, rewards, redemptions, badges, RLS policies, auth trigger |
| `20250101000001_daily_tasks.sql` | Scheduled recurring tasks, daily instances, generate/claim/complete functions |
| `20250101000002_subtasks.sql` | Subtask checklists within daily tasks |
| `20250101000003_monthly_leaderboard.sql` | Monthly/all-time point tracking, verify functions, leaderboard snapshot & reset |
| `20250101000004_seed_data.sql` | Default spa tasks, badges, rewards, schedules, subtasks |
| `20250101000005_fix_points_sync.sql` | Recalculates all points from verified data (safe to re-run) |

### Option A: Supabase CLI (recommended)

The [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started) is the official way to manage migrations. Install it, then:

```bash
# Install Supabase CLI (macOS)
brew install supabase/tap/supabase

# Link to your remote project
supabase link --project-ref your-project-id
# (find your project-id in the Supabase dashboard URL)

# Push all migrations to your remote database
supabase db push
```

The CLI tracks applied migrations in `supabase_migrations.schema_migrations` and will only run new ones on subsequent pushes.

**Useful commands:**

| Command | Description |
|---------|-------------|
| `supabase db push` | Push pending migrations to remote database |
| `supabase db push --dry-run` | Preview which migrations will run |
| `supabase migration list` | Show migration status (local vs remote) |
| `supabase migration new my_change` | Create a new timestamped migration file |
| `supabase db reset` | Reset local database and re-run all migrations |

### Option B: npm migrate (no CLI required)

A lightweight migration runner is included that works directly through the Supabase REST API. It uses the same `supabase_migrations.schema_migrations` tracking table, so it stays compatible with the Supabase CLI.

**One-time setup:** Copy `supabase/setup.sql` into Supabase **SQL Editor** and click **Run**.

Then:

```bash
# Run all pending migrations
npm run migrate

# Check which migrations have been applied
npm run migrate:status

# Re-run all migrations from scratch
npm run migrate:fresh

# Run a specific migration by timestamp prefix
npm run migrate -- --run 20250101000005
```

### Option C: Manual SQL (copy-paste)

Open each file in `supabase/migrations/` in order and paste into the Supabase **SQL Editor → New Query → Run**.

---

### 4. Configure Auth

1. In Supabase, go to **Authentication → Providers**
2. Make sure **Email** is enabled (it is by default)
3. Optional: Go to **Authentication → Settings** and disable "Confirm email" during testing

### 5. Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 6. Make Yourself Admin

After signing up as the first user:
1. Go to Supabase → **Table Editor → profiles**
2. Find your row and change `role` from `employee` to `admin`
3. Now you can access the Admin panel to manage tasks and rewards

### 7. Deploy to Vercel

1. Push this project to a GitHub repository
2. Go to [vercel.com](https://vercel.com) and sign in with GitHub
3. Click **Import Project** and select your repo
4. Add these **Environment Variables**:

| Variable | Value | Where to find it |
|----------|-------|-------------------|
| `NEXT_PUBLIC_SUPABASE_URL` | `https://xxx.supabase.co` | Supabase → Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `eyJ...` | Supabase → Settings → API → anon public |
| `SUPABASE_SERVICE_ROLE_KEY` | `eyJ...` | Supabase → Settings → API → service_role secret |
| `CRON_SECRET` | Any random string | You create this |

5. Click **Deploy**

**Cron jobs** (configured in `vercel.json`):
- **Daily at 6 AM UTC** — auto-generates that day's task instances from schedules
- **1st of each month at midnight UTC** — snapshots the monthly leaderboard and resets points

---

## Features

### For Employees
- **Daily Checklist** — Recurring tasks auto-generated each day, grouped by time slot (Morning / Midday / Evening)
- **Subtask Checklists** — Expandable step-by-step checklists within daily tasks (e.g., "Open Spa" has 8 steps)
- **Bonus Task Board** — Browse and complete one-off tasks across categories (Service, Operations, Client Care, Training)
- **Peer Verification** — Verify teammates' completed work and earn 2 bonus points per verification
- **Points & Leaderboard** — Real-time rankings with This Month, All Time, and History views
- **Badge Progression** — Earn badge tiers as you accumulate points
- **Rewards Shop** — Redeem points for rewards (gift cards, PTO, spa treatments, etc.)
- **Profile** — View your stats and update your display name

### For Admins
- **Overview Dashboard** — Team stats at a glance
- **Task Management** — Create, edit, and toggle bonus tasks with subtask support
- **Schedule Management** — Set up recurring daily tasks with recurrence patterns and time slots
- **Rewards Management** — Add, hide, or delete rewards; manage point costs
- **Team Management** — View all employees and change roles
- **Redemption Fulfillment** — Approve or cancel reward redemptions

### Automated
- **Daily Task Generation** — Vercel Cron creates daily task instances from schedules at 6 AM UTC
- **Monthly Leaderboard Reset** — Snapshots final rankings and resets monthly points on the 1st
- **Badge Tier Auto-Update** — Badge tier recalculated on every verification

---

## Project Structure

```
spa-gamify/
├── src/
│   ├── app/
│   │   ├── layout.tsx              # Root layout
│   │   ├── login/page.tsx          # Sign in / sign up
│   │   ├── dashboard/page.tsx      # Main dashboard
│   │   ├── daily/page.tsx          # Daily checklist with subtasks
│   │   ├── tasks/page.tsx          # Bonus task board
│   │   ├── verify/page.tsx         # Peer verification (bonus + daily)
│   │   ├── leaderboard/page.tsx    # Leaderboard (monthly/all-time/history)
│   │   ├── rewards/page.tsx        # Rewards shop
│   │   ├── profile/page.tsx        # Profile settings
│   │   ├── admin/page.tsx          # Admin panel (6 tabs)
│   │   └── api/
│   │       ├── daily-tasks/route.ts    # Cron: generate daily tasks
│   │       └── monthly-reset/route.ts  # Cron: monthly leaderboard reset
│   ├── components/
│   │   ├── AppShell.tsx            # Auth wrapper + layout
│   │   ├── TopBar.tsx              # Header with points + avatar
│   │   └── BottomNav.tsx           # 5-tab mobile navigation
│   ├── lib/
│   │   ├── supabase-browser.ts     # Browser Supabase client
│   │   ├── supabase-server.ts      # Server Supabase client
│   │   └── utils.ts                # Badge helpers, time formatting
│   └── types/
│       └── database.ts             # TypeScript types for all tables
├── supabase/
│   ├── config.toml                 # Supabase CLI project config
│   ├── setup.sql                   # One-time setup for npm migrate
│   ├── migrate.mjs                 # Lightweight migration runner
│   └── migrations/                 # All database migrations (timestamped)
│       ├── 20250101000000_core_tables.sql
│       ├── 20250101000001_daily_tasks.sql
│       ├── 20250101000002_subtasks.sql
│       ├── 20250101000003_monthly_leaderboard.sql
│       ├── 20250101000004_seed_data.sql
│       └── 20250101000005_fix_points_sync.sql
├── vercel.json                     # Cron job configuration
├── .env.example                    # Environment variable template
└── package.json
```

---

## Database Schema

### Tables

| Table | Description |
|-------|-------------|
| `profiles` | User profiles (extends auth.users) — name, role, points, badge tier |
| `task_categories` | Categories: Service, Operations, Client Care, Training |
| `tasks` | Task definitions with points and category |
| `task_completions` | Bonus task completions (pending → verified / rejected) |
| `rewards` | Redeemable rewards with point costs |
| `redemptions` | Reward redemption history |
| `badges` | Badge tier definitions (Bronze, Silver, Gold, Platinum) |
| `scheduled_tasks` | Recurring task templates (daily, weekdays, weekends, etc.) |
| `daily_task_instances` | Generated daily task instances per date |
| `task_subtasks` | Subtask checklists within tasks |
| `daily_subtask_completions` | Per-instance subtask completion tracking |
| `monthly_leaderboards` | Historical monthly leaderboard snapshots |

### Point System

| Column | Description |
|--------|-------------|
| `total_points` | Cumulative points used for badge progression |
| `monthly_points` | Current month's points (resets on the 1st) |
| `all_time_points` | Lifetime cumulative points (never resets) |

### Badge Tiers

| Tier | Points Required |
|------|----------------|
| Bronze | 50 |
| Silver | 200 |
| Gold | 500 |
| Platinum | 1,000 |

### Key Functions

| Function | Purpose |
|----------|---------|
| `handle_new_user()` | Auto-creates profile on signup |
| `generate_daily_tasks(date)` | Creates daily instances from schedules |
| `claim_daily_task(id, user)` | Claims an open daily task |
| `complete_daily_task(id, user)` | Marks daily task as pending verification |
| `verify_daily_task(id, verifier)` | Verifies daily task, awards points, updates leaderboard |
| `verify_task_completion(id, verifier)` | Verifies bonus task, awards points, updates leaderboard |
| `reset_monthly_leaderboard()` | Snapshots rankings, resets monthly points |

---

## Tech Stack

| Technology | Purpose |
|------------|---------|
| **Next.js 14** (App Router) | React framework |
| **Supabase** | PostgreSQL database, Auth, Row Level Security |
| **Tailwind CSS** | Styling |
| **Vercel** | Hosting + Cron jobs |

All tiers used are **free**.

---

## Customization

- **Tasks & Rewards** — Edit from the Admin panel (no code changes needed)
- **Badge thresholds** — Modify in `supabase/migrations/20250101000003_monthly_leaderboard.sql` (the verify functions)
- **Categories** — Managed via the `task_categories` table
- **Cron schedule** — Edit `vercel.json` (uses standard cron syntax)
- **New migrations** — Run `supabase migration new my_change` or manually create a timestamped file in `supabase/migrations/`

---

## Adding New Migrations

Using Supabase CLI:
```bash
supabase migration new add_notifications
# Edit the generated file in supabase/migrations/
supabase db push
```

Manually:
```bash
# Create a new file with a timestamp greater than existing ones
touch supabase/migrations/20260417000000_add_notifications.sql
# Edit the file, then run:
npm run migrate
```
