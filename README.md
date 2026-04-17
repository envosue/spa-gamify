# Spa Gamify - Employee Rewards & Gamification

A gamification tool for spas to motivate employees with points, badges, leaderboards, and redeemable rewards. Built with Next.js + Supabase, deployable on Vercel.

## How It Works

1. **Employees** sign up and browse available tasks (upsells, cleaning, client care, training)
2. An employee marks a task as completed
3. A **teammate** verifies the completion (peer verification — you can't verify your own tasks)
4. Points are awarded to the completer, and the verifier gets 2 bonus points
5. Points accumulate toward **badge tiers** (Bronze → Silver → Gold → Platinum)
6. Points can be **redeemed** for rewards you define (gift cards, PTO, treatments, etc.)

## Setup Guide (15 minutes)

### Step 1: Create a Supabase Project (Free)

1. Go to [supabase.com](https://supabase.com) and create a free account
2. Click **New Project**, give it a name like "spa-gamify"
3. Save the **database password** somewhere safe
4. Once created, go to **Settings → API Keys** and copy:
   - `Project URL` → this is your `NEXT_PUBLIC_SUPABASE_URL`
   - `Publishable key` (starts with `sb_publishable_...`) → this is your `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

### Step 2: Set Up the Database

1. In Supabase, go to **SQL Editor**
2. Click **New Query**
3. Copy and paste the entire contents of `supabase-schema.sql` into the editor
4. Click **Run** — this creates all tables, policies, functions, and seed data
5. Create a **New Query** again
6. Copy and paste the contents of `supabase-schema-v2-daily-tasks.sql`
7. Click **Run** — this adds the daily recurring task system with pre-loaded spa tasks
8. Create one more **New Query**
9. Copy and paste the contents of `supabase-schema-v3-subtasks.sql`
10. Click **Run** — this adds subtask checklists within daily tasks (e.g., Open Spa has 8 steps)
11. Create one more **New Query**
12. Copy and paste the contents of `supabase-schema-v4-monthly-leaderboard.sql`
13. Click **Run** — this adds monthly leaderboard tracking with auto-reset on the 1st of each month

### Step 3: Configure Auth

1. In Supabase, go to **Authentication → Providers**
2. Make sure **Email** is enabled (it is by default)
3. Optional: For easier login, go to **Authentication → Settings** and disable "Confirm email" during testing

### Step 4: Deploy to Vercel

1. Push this project to a GitHub repository
2. Go to [vercel.com](https://vercel.com) and sign in with GitHub
3. Click **Import Project** and select your repo
4. Add these **Environment Variables**:
   - `NEXT_PUBLIC_SUPABASE_URL` = your Supabase project URL
   - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` = your Supabase publishable key (starts with `sb_publishable_...`)
   - `SUPABASE_SECRET_KEY` = your Supabase secret key (starts with `sb_secret_...`, from Settings → API Keys)
   - `CRON_SECRET` = any random string (e.g. `mysecret123`) — used to protect the daily task generation endpoint
5. Click **Deploy**
6. The `vercel.json` includes a cron job that runs at 6 AM UTC daily to auto-generate that day's tasks

### Step 5: Make Yourself Admin

After signing up as the first user:
1. Go to Supabase → **Table Editor → profiles**
2. Find your row and change `role` from `employee` to `admin`
3. Now you can access the Admin panel to manage tasks and rewards

## Local Development

```bash
# Install dependencies
npm install

# Copy env file and add your Supabase keys
cp .env.example .env.local

# Run dev server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Features

- **Daily Checklist** — Recurring tasks auto-generated each day, grouped by time slot (Morning/Midday/Evening)
- **Automated Scheduling** — Set tasks to repeat daily, weekdays, weekends, specific days, or monthly
- **Task Board** — Browse and complete bonus tasks across categories (Service, Operations, Client Care, Training)
- **Peer Verification** — Teammates verify each other's work (verifiers get 2 bonus points)
- **Points & Leaderboard** — Real-time rankings and point tracking
- **Badge Tiers** — Bronze (50pts) → Silver (200pts) → Gold (500pts) → Platinum (1000pts)
- **Rewards Shop** — Redeem points for rewards you define
- **Admin Panel** — Manage tasks, rewards, schedules, team roles, and fulfill redemptions
- **Auto-Generation** — Vercel Cron runs at 6 AM daily to create that day's task instances
- **Mobile-First** — Designed for phones with bottom navigation

## Pre-Loaded Daily Tasks

The system comes with these spa-specific recurring tasks ready to go:

| Task | Time Slot | Schedule |
|------|-----------|----------|
| Open Spa - Full Checklist | Morning | Daily |
| Clean Front Lobby & Reception | Morning | Daily |
| Verify Supplies in All Rooms | Morning | Daily |
| Clean Break Room | Midday | Daily |
| Clean & Restock Restrooms | Midday | Daily |
| Laundry - Wash & Fold | Midday | Daily |
| Midday Room Reset | Midday | Weekdays |
| Check Retail Inventory | Evening | Weekdays |
| End-of-Day Equipment Check | Evening | Daily |
| Close Spa - Full Checklist | Evening | Daily |

## Tech Stack

- **Next.js 14** (App Router)
- **Supabase** (PostgreSQL + Auth + Row Level Security) — free tier
- **Tailwind CSS** — styling
- **Vercel** — hosting (free tier)

## Badge Tiers

| Tier | Points Required |
|------|----------------|
| Bronze | 50 |
| Silver | 200 |
| Gold | 500 |
| Platinum | 1,000 |

## Customization

- Edit tasks and rewards from the Admin panel (no code changes needed)
- Badge thresholds can be adjusted in `supabase-schema.sql` (the `verify_task_completion` function)
- Categories and their colors/icons are managed via the `task_categories` table
