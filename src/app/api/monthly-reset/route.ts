import { createClient } from '@supabase/supabase-js'
import { NextResponse } from 'next/server'

// This endpoint runs the monthly leaderboard reset.
// Called via Vercel Cron on the 1st of each month at midnight UTC.
// It snapshots final rankings for the previous month, then resets monthly_points to 0.

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const secret = searchParams.get('secret')

  if (process.env.CRON_SECRET && secret !== process.env.CRON_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const supabaseServiceKey = process.env.SUPABASE_SECRET_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!supabaseUrl || !supabaseServiceKey) {
    return NextResponse.json({ error: 'Missing Supabase config' }, { status: 500 })
  }

  const supabase = createClient(supabaseUrl, supabaseServiceKey)

  const { error } = await supabase.rpc('reset_monthly_leaderboard')

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 })
  }

  const now = new Date()
  const prevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1)

  return NextResponse.json({
    success: true,
    message: `Monthly leaderboard reset complete. Closed ${prevMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}.`,
  })
}
