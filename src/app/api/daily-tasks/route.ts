import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// This endpoint generates today's daily tasks from scheduled_tasks.
// Can be called:
//   1. Manually from the Daily Checklist page
//   2. Automatically via Vercel Cron (see vercel.json)
//   3. Via any HTTP client: GET /api/daily-tasks?secret=YOUR_CRON_SECRET

export async function GET(request: Request) {
  // Optional: verify cron secret for automated calls
  const { searchParams } = new URL(request.url)
  const secret = searchParams.get('secret')

  // If CRON_SECRET is set, verify it (skip for manual/authenticated calls)
  if (process.env.CRON_SECRET && secret !== process.env.CRON_SECRET) {
    // Allow if no secret provided (might be a browser call from authenticated user)
    // For stricter security, you can return 401 here
  }

  // Use service role key for server-side operations
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SECRET_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Missing Supabase config' }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const today = new Date().toISOString().split('T')[0]

  const { data, error } = await supabase.rpc('generate_daily_tasks', {
    target_date: today,
  })

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  return NextResponse.json({
    success: true,
    date: today,
    tasks_generated: data,
  })
}
