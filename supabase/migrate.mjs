#!/usr/bin/env node

/**
 * Supabase Migration Runner (lightweight, no Supabase CLI required)
 *
 * Runs all SQL migration files in supabase/migrations/ in order.
 * Tracks applied migrations in supabase_migrations.schema_migrations
 * (same table the Supabase CLI uses, so both tools stay in sync).
 *
 * Usage:
 *   npm run migrate                          # Run all pending migrations
 *   npm run migrate -- --status              # Show migration status
 *   npm run migrate -- --run 20250101000005  # Run a specific migration
 *   npm run migrate -- --fresh               # Re-run all migrations
 *
 * Requires env vars (from .env.local or environment):
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 */

import { createClient } from '@supabase/supabase-js'
import { readFileSync, readdirSync, existsSync } from 'fs'
import { join, dirname } from 'path'
import { fileURLToPath } from 'url'

const __dirname = dirname(fileURLToPath(import.meta.url))

// ── Helpers ──────────────────────────────────────────────
const green = (s) => `\x1b[32m${s}\x1b[0m`
const yellow = (s) => `\x1b[33m${s}\x1b[0m`
const red = (s) => `\x1b[31m${s}\x1b[0m`
const cyan = (s) => `\x1b[36m${s}\x1b[0m`

// ── Load .env.local ──────────────────────────────────────
function loadEnv() {
  const envPath = join(__dirname, '..', '.env.local')
  if (!existsSync(envPath)) return
  const lines = readFileSync(envPath, 'utf-8').split('\n')
  for (const line of lines) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eqIndex = trimmed.indexOf('=')
    if (eqIndex === -1) continue
    const key = trimmed.slice(0, eqIndex).trim()
    const value = trimmed.slice(eqIndex + 1).trim()
    if (!process.env[key]) process.env[key] = value
  }
}

loadEnv()

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error(red('Error: Missing Supabase credentials.'))
  console.error('Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.local')
  process.exit(1)
}

const supabase = createClient(supabaseUrl, supabaseKey)

// ── Migration files ──────────────────────────────────────
function getMigrationFiles() {
  const dir = join(__dirname, 'migrations')
  if (!existsSync(dir)) {
    console.error(red('No supabase/migrations/ directory found.'))
    process.exit(1)
  }
  return readdirSync(dir)
    .filter((f) => f.endsWith('.sql'))
    .sort()
    .map((filename) => {
      // Extract timestamp version from filename (e.g. "20250101000000" from "20250101000000_core_tables.sql")
      const version = filename.split('_')[0]
      return {
        filename,
        version,
        name: filename.replace('.sql', ''),
        path: join(dir, filename),
      }
    })
}

// ── Ensure exec_sql function exists ──────────────────────
async function ensureExecSql() {
  // Try calling exec_sql with a no-op
  const { error } = await supabase.rpc('exec_sql', { query: 'select 1;' })
  if (error) {
    console.error(red('\nThe exec_sql() database function is missing.'))
    console.error('Run this SQL in your Supabase SQL Editor first:\n')
    console.log(readFileSync(join(__dirname, 'setup.sql'), 'utf-8'))
    console.error('\nThen re-run: npm run migrate')
    process.exit(1)
  }
}

// ── Ensure migration tracking table ──────────────────────
async function ensureMigrationsTable() {
  await supabase.rpc('exec_sql', {
    query: `
      create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations (
        version text not null primary key,
        statements text[],
        name text
      );
    `,
  })
}

// ── Get applied versions ─────────────────────────────────
async function getAppliedVersions() {
  // Query the Supabase-native migration table
  const { data, error } = await supabase.rpc('exec_sql', {
    query: `select version from supabase_migrations.schema_migrations order by version;`,
  })

  // Fallback: try reading via REST if exec_sql doesn't return rows
  const { data: rows, error: err2 } = await supabase
    .from('schema_migrations')
    .select('version')
    .order('version')

  // schema_migrations might not be exposed via REST (it's in supabase_migrations schema)
  // Use exec_sql to get the list
  const { data: result } = await supabase.rpc('exec_sql_rows', {
    query: `select version from supabase_migrations.schema_migrations order by version;`,
  })

  // If exec_sql_rows doesn't exist, fall back to a simpler approach
  if (!result) {
    // Create a helper function that returns rows
    await supabase.rpc('exec_sql', {
      query: `
        create or replace function public.get_applied_migrations()
        returns table(version text) as $$
        begin
          return query select sm.version from supabase_migrations.schema_migrations sm order by sm.version;
        end;
        $$ language plpgsql security definer;
      `,
    })
    const { data: versions } = await supabase.rpc('get_applied_migrations')
    return (versions || []).map((r) => r.version)
  }

  return (result || []).map((r) => r.version)
}

// ── Run a single migration ──────────────────────────────
async function runMigration(migration) {
  const sql = readFileSync(migration.path, 'utf-8')
  console.log(`  Running ${migration.filename}...`)

  const { error } = await supabase.rpc('exec_sql', { query: sql })

  if (error) {
    console.error(red(`  FAILED: ${error.message}`))
    return false
  }

  // Record in supabase_migrations.schema_migrations (Supabase CLI format)
  await supabase.rpc('exec_sql', {
    query: `
      insert into supabase_migrations.schema_migrations (version, name)
      values ('${migration.version}', '${migration.name}')
      on conflict (version) do nothing;
    `,
  })

  console.log(green(`  Done: ${migration.name}`))
  return true
}

// ── Show status ──────────────────────────────────────────
async function showStatus() {
  const migrations = getMigrationFiles()
  const applied = await getAppliedVersions()

  console.log('\nMigration Status:')
  console.log('\u2500'.repeat(60))

  for (const m of migrations) {
    const isApplied = applied.includes(m.version)
    const icon = isApplied ? green('[applied]') : yellow('[pending]')
    console.log(`  ${icon}  ${m.filename}`)
  }

  const pending = migrations.filter((m) => !applied.includes(m.version))
  console.log(`\n${applied.length} applied, ${pending.length} pending\n`)
}

// ── Main ─────────────────────────────────────────────────
async function main() {
  const args = process.argv.slice(2)
  const isStatus = args.includes('--status')
  const isFresh = args.includes('--fresh')
  const runIndex = args.indexOf('--run')
  const runTarget = runIndex !== -1 ? args[runIndex + 1] : null

  console.log(cyan('\nSpa Gamify \u2014 Supabase Migration Runner'))
  console.log(`Database: ${supabaseUrl}\n`)

  await ensureExecSql()
  await ensureMigrationsTable()

  if (isStatus) {
    await showStatus()
    return
  }

  const migrations = getMigrationFiles()
  const applied = await getAppliedVersions()

  if (isFresh) {
    console.log(yellow('Fresh mode: re-running all migrations...\n'))
    await supabase.rpc('exec_sql', {
      query: 'delete from supabase_migrations.schema_migrations;',
    })
    let success = 0
    for (const m of migrations) {
      const ok = await runMigration(m)
      if (ok) success++
      else break
    }
    console.log(`\n${success}/${migrations.length} migrations applied.\n`)
    return
  }

  if (runTarget) {
    const target = migrations.find(
      (m) => m.version.startsWith(runTarget) || m.filename.startsWith(runTarget)
    )
    if (!target) {
      console.error(red(`No migration found matching "${runTarget}"`))
      process.exit(1)
    }
    console.log(`Running specific migration: ${target.filename}\n`)
    await runMigration(target)
    return
  }

  // Run pending
  const pending = migrations.filter((m) => !applied.includes(m.version))

  if (pending.length === 0) {
    console.log(green('All migrations are up to date!\n'))
    return
  }

  console.log(`Running ${pending.length} pending migration(s)...\n`)
  let success = 0
  for (const m of pending) {
    const ok = await runMigration(m)
    if (ok) success++
    else {
      console.error('\nStopping due to error. Fix the issue and re-run.')
      break
    }
  }
  console.log(`\n${success}/${pending.length} migrations applied.\n`)
}

main().catch((err) => {
  console.error(red('Fatal error:'), err)
  process.exit(1)
})
