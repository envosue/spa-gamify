'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import Link from 'next/link'
import { Profile, TaskCompletion, Badge, DailyTaskInstance } from '@/types/database'
import { getBadgeColor, getBadgeEmoji, getNextTier, timeAgo } from '@/lib/utils'

export default function DashboardPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [recentActivity, setRecentActivity] = useState<TaskCompletion[]>([])
  const [pendingVerifications, setPendingVerifications] = useState(0)
  const [badges, setBadges] = useState<Badge[]>([])
  const [leaderboard, setLeaderboard] = useState<Profile[]>([])
  const [dailyStats, setDailyStats] = useState({ total: 0, completed: 0, pending: 0 })
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    // Load profile
    const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    setProfile(prof)

    // Load recent completions for this user
    const { data: activity } = await supabase
      .from('task_completions')
      .select('*, tasks(*)')
      .eq('completed_by', user.id)
      .order('completed_at', { ascending: false })
      .limit(5)
    setRecentActivity(activity || [])

    // Count pending verifications from BOTH bonus tasks and daily tasks
    const { count: bonusCount } = await supabase
      .from('task_completions')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending')
      .neq('completed_by', user.id)

    const { count: dailyCount } = await supabase
      .from('daily_task_instances')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'pending_verification')
      .neq('completed_by', user.id)

    setPendingVerifications((bonusCount || 0) + (dailyCount || 0))

    // Load badges
    const { data: bdg } = await supabase.from('badges').select('*').order('points_required')
    setBadges(bdg || [])

    // Leaderboard top 5
    const { data: lb } = await supabase
      .from('profiles')
      .select('*')
      .order('total_points', { ascending: false })
      .limit(5)
    setLeaderboard(lb || [])

    // Daily task stats for today
    const today = new Date().toISOString().split('T')[0]
    const { data: dailyTasks } = await supabase
      .from('daily_task_instances')
      .select('status')
      .eq('task_date', today)
    if (dailyTasks) {
      setDailyStats({
        total: dailyTasks.length,
        completed: dailyTasks.filter((d: any) => d.status === 'verified').length,
        pending: dailyTasks.filter((d: any) => d.status === 'pending_verification').length,
      })
    }
  }

  if (!profile) {
    return (
      <AppShell>
        <div className="animate-pulse space-y-4">
          <div className="h-32 bg-white/50 rounded-2xl" />
          <div className="h-24 bg-white/50 rounded-2xl" />
        </div>
      </AppShell>
    )
  }

  const nextTier = getNextTier(profile.badge_tier)
  const progressPercent = nextTier
    ? Math.min(100, (profile.total_points / nextTier.pointsNeeded) * 100)
    : 100

  return (
    <AppShell>
      {/* Welcome Card */}
      <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-2xl p-6 text-white shadow-lg shadow-green-200 mb-6">
        <p className="text-green-100 text-sm">Welcome back,</p>
        <h1 className="text-2xl font-bold mt-1">{profile.full_name}</h1>
        <div className="flex items-center gap-4 mt-4">
          <div className="bg-white/20 rounded-xl px-4 py-2">
            <p className="text-2xl font-bold">{profile.monthly_points || 0}</p>
            <p className="text-xs text-green-100">This Month</p>
          </div>
          <div className="bg-white/20 rounded-xl px-4 py-2">
            <p className="text-2xl font-bold">{profile.all_time_points || 0}</p>
            <p className="text-xs text-green-100">All Time</p>
          </div>
          <div className="bg-white/20 rounded-xl px-4 py-2">
            <p className="text-2xl font-bold">{getBadgeEmoji(profile.badge_tier)}</p>
            <p className="text-xs text-green-100 capitalize">{profile.badge_tier === 'none' ? 'Newbie' : profile.badge_tier}</p>
          </div>
        </div>
        {nextTier && (
          <div className="mt-4">
            <div className="flex justify-between text-xs text-green-100 mb-1">
              <span>Progress to {nextTier.name}</span>
              <span>{profile.total_points}/{nextTier.pointsNeeded}</span>
            </div>
            <div className="w-full bg-white/20 rounded-full h-2">
              <div
                className="bg-white rounded-full h-2 transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Daily Checklist Card */}
      {dailyStats.total > 0 && (
        <Link href="/daily" className="block mb-6">
          <div className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-gray-700">{'\u{1F4CB}'} Today&apos;s Daily Checklist</h2>
              <span className="text-sm font-bold text-green-600">{dailyStats.completed}/{dailyStats.total}</span>
            </div>
            <div className="w-full bg-gray-100 rounded-full h-2.5 mb-2">
              <div
                className="bg-gradient-to-r from-green-400 to-emerald-500 rounded-full h-2.5 transition-all duration-500"
                style={{ width: `${dailyStats.total > 0 ? (dailyStats.completed / dailyStats.total) * 100 : 0}%` }}
              />
            </div>
            <div className="flex gap-3 text-xs text-gray-500">
              <span>{dailyStats.total - dailyStats.completed - dailyStats.pending} open</span>
              {dailyStats.pending > 0 && (
                <span className="text-orange-500">{dailyStats.pending} awaiting verification</span>
              )}
              {dailyStats.completed === dailyStats.total && (
                <span className="text-green-600 font-medium">{'\u{1F389}'} All done!</span>
              )}
            </div>
          </div>
        </Link>
      )}

      {/* Quick Actions */}
      <div className="grid grid-cols-3 gap-3 mb-6">
        <Link
          href="/daily"
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all text-center"
        >
          <span className="text-2xl">{'\u{1F4CB}'}</span>
          <p className="text-sm font-medium text-gray-700 mt-1">Daily</p>
        </Link>
        <Link
          href="/tasks"
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all text-center"
        >
          <span className="text-2xl">{'\u{2705}'}</span>
          <p className="text-sm font-medium text-gray-700 mt-1">Bonus</p>
        </Link>
        <Link
          href="/verify"
          className="bg-white rounded-xl p-4 shadow-sm hover:shadow-md transition-all text-center relative"
        >
          <span className="text-2xl">{'\u{1F50D}'}</span>
          <p className="text-sm font-medium text-gray-700 mt-1">Verify</p>
          {pendingVerifications > 0 && (
            <span className="absolute top-2 right-2 bg-red-500 text-white text-xs w-5 h-5 flex items-center justify-center rounded-full font-bold">
              {pendingVerifications}
            </span>
          )}
        </Link>
      </div>

      {/* Badge Progress */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Badges</h2>
        <div className="flex gap-3 overflow-x-auto pb-2">
          {badges.map((badge) => {
            const earned = profile.total_points >= badge.points_required
            return (
              <div
                key={badge.id}
                className={`flex-shrink-0 w-20 text-center p-3 rounded-xl transition-all ${
                  earned ? 'bg-white shadow-md' : 'bg-gray-100 opacity-50'
                }`}
              >
                <div className="text-2xl">{getBadgeEmoji(badge.tier)}</div>
                <p className="text-xs font-medium text-gray-700 mt-1">{badge.name}</p>
                <p className="text-[10px] text-gray-400">{badge.points_required} pts</p>
              </div>
            )
          })}
        </div>
      </div>

      {/* Mini Leaderboard (Monthly) */}
      <div className="mb-6">
        <div className="flex justify-between items-center mb-3">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">This Month&apos;s Top</h2>
          <Link href="/leaderboard" className="text-xs text-green-600 font-medium">See All</Link>
        </div>
        <div className="bg-white rounded-xl shadow-sm overflow-hidden">
          {[...leaderboard].sort((a, b) => (b.monthly_points || 0) - (a.monthly_points || 0)).map((person, i) => (
            <div
              key={person.id}
              className={`flex items-center gap-3 px-4 py-3 ${
                i !== leaderboard.length - 1 ? 'border-b border-gray-50' : ''
              } ${person.id === profile.id ? 'bg-green-50' : ''}`}
            >
              <span className="text-lg font-bold text-gray-300 w-6">
                {i === 0 ? '\u{1F947}' : i === 1 ? '\u{1F948}' : i === 2 ? '\u{1F949}' : `${i + 1}`}
              </span>
              <div className="flex-1">
                <p className="text-sm font-medium text-gray-800">
                  {person.full_name}
                  {person.id === profile.id && <span className="text-green-600 text-xs ml-1">(you)</span>}
                </p>
              </div>
              <span className="text-sm font-semibold text-green-600">
                {person.monthly_points || 0} pts
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Recent Activity */}
      <div className="mb-6">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Your Recent Activity</h2>
        {recentActivity.length === 0 ? (
          <div className="bg-white rounded-xl p-8 text-center shadow-sm">
            <p className="text-gray-400">No tasks completed yet.</p>
            <Link href="/tasks" className="text-green-600 text-sm font-medium mt-2 inline-block">
              Complete your first task!
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {recentActivity.map((item) => (
              <div key={item.id} className="bg-white rounded-xl px-4 py-3 shadow-sm flex items-center gap-3">
                <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                  item.status === 'verified' ? 'bg-green-500' :
                  item.status === 'rejected' ? 'bg-red-500' : 'bg-yellow-500'
                }`} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800 truncate">
                    {item.tasks?.title || 'Unknown Task'}
                  </p>
                  <p className="text-xs text-gray-400">{timeAgo(item.completed_at)}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  {item.status === 'verified' ? (
                    <span className="text-sm font-semibold text-green-600">+{item.points_awarded}</span>
                  ) : (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      item.status === 'pending' ? 'bg-yellow-100 text-yellow-700' : 'bg-red-100 text-red-700'
                    }`}>
                      {item.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  )
}
