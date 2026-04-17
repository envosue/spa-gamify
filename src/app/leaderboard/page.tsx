'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { Profile, MonthlyLeaderboard } from '@/types/database'
import { getBadgeEmoji } from '@/lib/utils'

type ViewMode = 'monthly' | 'alltime' | 'history'

const MONTH_NAMES = ['', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December']

export default function LeaderboardPage() {
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [currentUserId, setCurrentUserId] = useState<string | null>(null)
  const [view, setView] = useState<ViewMode>('monthly')
  const [pastMonths, setPastMonths] = useState<{ year: number; month: number }[]>([])
  const [selectedMonth, setSelectedMonth] = useState<{ year: number; month: number } | null>(null)
  const [historyData, setHistoryData] = useState<MonthlyLeaderboard[]>([])
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    setCurrentUserId(user.id)

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .order('total_points', { ascending: false })
    setProfiles(data || [])

    // Load distinct past months from history
    const { data: months } = await supabase
      .from('monthly_leaderboards')
      .select('year, month')
      .order('year', { ascending: false })
      .order('month', { ascending: false })

    // Deduplicate
    const seen = new Set<string>()
    const unique: { year: number; month: number }[] = []
    for (const m of (months || [])) {
      const key = `${m.year}-${m.month}`
      if (!seen.has(key)) {
        seen.add(key)
        unique.push({ year: m.year, month: m.month })
      }
    }
    setPastMonths(unique)
  }

  async function loadMonthHistory(year: number, month: number) {
    setSelectedMonth({ year, month })
    const { data } = await supabase
      .from('monthly_leaderboards')
      .select('*')
      .eq('year', year)
      .eq('month', month)
      .order('points_earned', { ascending: false })
    setHistoryData(data || [])
  }

  // Sort profiles by monthly or all-time points
  const sortedProfiles = [...profiles].sort((a, b) => {
    if (view === 'monthly') return (b.monthly_points || 0) - (a.monthly_points || 0)
    return (b.all_time_points || 0) - (a.all_time_points || 0)
  })

  const getPoints = (p: Profile) => {
    if (view === 'monthly') return p.monthly_points || 0
    return p.all_time_points || 0
  }

  const now = new Date()
  const currentMonthName = MONTH_NAMES[now.getMonth() + 1]

  return (
    <AppShell>
      <h1 className="text-xl font-bold text-gray-900 mb-1">Leaderboard</h1>
      <p className="text-sm text-gray-500 mb-4">See who&apos;s leading the team!</p>

      {/* View Toggle */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-6">
        <button
          onClick={() => setView('monthly')}
          className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
            view === 'monthly' ? 'bg-white shadow text-gray-900' : 'text-gray-500'
          }`}
        >
          {'\u{1F4C5}'} This Month
        </button>
        <button
          onClick={() => setView('alltime')}
          className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
            view === 'alltime' ? 'bg-white shadow text-gray-900' : 'text-gray-500'
          }`}
        >
          {'\u{1F3C6}'} All Time
        </button>
        <button
          onClick={() => setView('history')}
          className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all ${
            view === 'history' ? 'bg-white shadow text-gray-900' : 'text-gray-500'
          }`}
        >
          {'\u{1F4DA}'} History
        </button>
      </div>

      {/* Monthly / All-Time View */}
      {(view === 'monthly' || view === 'alltime') && (
        <>
          {view === 'monthly' && (
            <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl p-3 mb-4 text-center">
              <p className="text-white text-sm font-medium">
                {'\u{1F4C5}'} {currentMonthName} {now.getFullYear()} Leaderboard
              </p>
              <p className="text-green-100 text-xs mt-0.5">Resets on the 1st of each month</p>
            </div>
          )}

          {/* Top 3 Podium */}
          {sortedProfiles.length >= 3 && getPoints(sortedProfiles[0]) > 0 && (
            <div className="flex items-end justify-center gap-3 mb-8">
              {/* 2nd place */}
              <div className="text-center">
                <div className="w-14 h-14 mx-auto bg-gradient-to-br from-gray-200 to-gray-300 rounded-full flex items-center justify-center text-xl font-bold text-white mb-2">
                  {sortedProfiles[1].full_name.charAt(0)}
                </div>
                <div className="bg-gray-100 rounded-xl px-2 py-2 h-20 flex flex-col justify-center">
                  <p className="text-[11px] font-medium text-gray-700 truncate max-w-[72px]">
                    {sortedProfiles[1].full_name}
                  </p>
                  <p className="text-sm font-bold text-gray-600">{getPoints(sortedProfiles[1])}</p>
                  <p className="text-lg leading-none">{'\u{1F948}'}</p>
                </div>
              </div>

              {/* 1st place */}
              <div className="text-center -mt-4">
                <div className="w-18 h-18 mx-auto bg-gradient-to-br from-yellow-300 to-yellow-500 rounded-full flex items-center justify-center text-2xl font-bold text-white mb-2 shadow-lg shadow-yellow-200" style={{ width: '72px', height: '72px' }}>
                  {sortedProfiles[0].full_name.charAt(0)}
                </div>
                <div className="bg-yellow-50 border border-yellow-200 rounded-xl px-2 py-2 h-24 flex flex-col justify-center">
                  <p className="text-[11px] font-medium text-gray-700 truncate max-w-[72px]">
                    {sortedProfiles[0].full_name}
                  </p>
                  <p className="text-sm font-bold text-yellow-600">{getPoints(sortedProfiles[0])}</p>
                  <p className="text-lg leading-none">{'\u{1F947}'}</p>
                </div>
              </div>

              {/* 3rd place */}
              <div className="text-center">
                <div className="w-14 h-14 mx-auto bg-gradient-to-br from-orange-200 to-orange-400 rounded-full flex items-center justify-center text-xl font-bold text-white mb-2">
                  {sortedProfiles[2].full_name.charAt(0)}
                </div>
                <div className="bg-orange-50 rounded-xl px-2 py-2 h-16 flex flex-col justify-center">
                  <p className="text-[11px] font-medium text-gray-700 truncate max-w-[72px]">
                    {sortedProfiles[2].full_name}
                  </p>
                  <p className="text-sm font-bold text-orange-600">{getPoints(sortedProfiles[2])}</p>
                  <p className="text-lg leading-none">{'\u{1F949}'}</p>
                </div>
              </div>
            </div>
          )}

          {/* Full Rankings */}
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            {sortedProfiles.map((person, i) => (
              <div
                key={person.id}
                className={`flex items-center gap-3 px-4 py-3.5 ${
                  i !== sortedProfiles.length - 1 ? 'border-b border-gray-50' : ''
                } ${person.id === currentUserId ? 'bg-green-50' : ''}`}
              >
                <span className="text-sm font-bold text-gray-300 w-6 text-center">
                  {i + 1}
                </span>
                <div className="w-9 h-9 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                  {person.full_name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-800">
                    {person.full_name}
                    {person.id === currentUserId && (
                      <span className="text-green-600 text-xs ml-1">(you)</span>
                    )}
                  </p>
                  <p className="text-xs text-gray-400">
                    {getBadgeEmoji(person.badge_tier)}{' '}
                    {person.badge_tier === 'none' ? 'Newbie' : person.badge_tier}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-green-600">{getPoints(person)}</p>
                  <p className="text-[10px] text-gray-400">
                    {view === 'monthly' ? 'this month' : 'all time'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* History View */}
      {view === 'history' && (
        <div>
          {pastMonths.length === 0 ? (
            <div className="bg-white rounded-xl p-12 text-center shadow-sm">
              <div className="text-4xl mb-3">{'\u{1F4DA}'}</div>
              <p className="text-gray-500 font-medium">No history yet</p>
              <p className="text-sm text-gray-400 mt-1">Monthly data will appear after the first month closes</p>
            </div>
          ) : (
            <>
              {/* Month Selector */}
              <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
                {pastMonths.map((m) => {
                  const isSelected = selectedMonth?.year === m.year && selectedMonth?.month === m.month
                  return (
                    <button
                      key={`${m.year}-${m.month}`}
                      onClick={() => loadMonthHistory(m.year, m.month)}
                      className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                        isSelected ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
                      }`}
                    >
                      {MONTH_NAMES[m.month]} {m.year}
                    </button>
                  )
                })}
              </div>

              {/* Selected Month Data */}
              {selectedMonth && historyData.length > 0 && (
                <div>
                  <div className="bg-gradient-to-r from-purple-500 to-indigo-600 rounded-xl p-3 mb-4 text-center">
                    <p className="text-white text-sm font-medium">
                      {'\u{1F3C6}'} {MONTH_NAMES[selectedMonth.month]} {selectedMonth.year} Results
                    </p>
                  </div>

                  <div className="bg-white rounded-xl shadow-sm overflow-hidden">
                    {historyData.map((entry, i) => {
                      const isMe = entry.profile_id === currentUserId
                      return (
                        <div
                          key={entry.id}
                          className={`flex items-center gap-3 px-4 py-3.5 ${
                            i !== historyData.length - 1 ? 'border-b border-gray-50' : ''
                          } ${isMe ? 'bg-green-50' : ''}`}
                        >
                          <span className="text-lg font-bold w-8 text-center">
                            {i === 0 ? '\u{1F947}' : i === 1 ? '\u{1F948}' : i === 2 ? '\u{1F949}' : `${i + 1}`}
                          </span>
                          <div className="w-9 h-9 bg-gradient-to-br from-purple-400 to-indigo-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                            {entry.full_name.charAt(0)}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium text-gray-800">
                              {entry.full_name}
                              {isMe && <span className="text-green-600 text-xs ml-1">(you)</span>}
                            </p>
                            <p className="text-xs text-gray-400">
                              {entry.tasks_completed} tasks &middot; {entry.tasks_verified} verified
                            </p>
                          </div>
                          <div className="text-right">
                            <p className="text-sm font-bold text-purple-600">{entry.points_earned}</p>
                            <p className="text-[10px] text-gray-400">points</p>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {selectedMonth && historyData.length === 0 && (
                <div className="bg-white rounded-xl p-8 text-center shadow-sm">
                  <p className="text-gray-400">No data for this month</p>
                </div>
              )}

              {!selectedMonth && (
                <div className="bg-white rounded-xl p-8 text-center shadow-sm">
                  <p className="text-gray-400">Select a month above to view results</p>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </AppShell>
  )
}
