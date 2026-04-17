'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { TaskCompletion, DailyTaskInstance } from '@/types/database'
import { timeAgo } from '@/lib/utils'

type VerifyTab = 'all' | 'bonus' | 'daily'

export default function VerifyPage() {
  const [bonusPending, setBonusPending] = useState<TaskCompletion[]>([])
  const [dailyPending, setDailyPending] = useState<DailyTaskInstance[]>([])
  const [processing, setProcessing] = useState<string | null>(null)
  const [userId, setUserId] = useState<string | null>(null)
  const [tab, setTab] = useState<VerifyTab>('all')
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    setUserId(user.id)

    // Load pending bonus task completions
    const { data: bonus } = await supabase
      .from('task_completions')
      .select(`
        *,
        tasks(*, task_categories(*)),
        completer:completed_by(full_name, badge_tier)
      `)
      .eq('status', 'pending')
      .neq('completed_by', user.id)
      .order('completed_at', { ascending: false })
    setBonusPending(bonus || [])

    // Load pending daily task instances
    const { data: daily } = await supabase
      .from('daily_task_instances')
      .select(`
        *,
        tasks(*, task_categories(*)),
        completer:completed_by(full_name, badge_tier)
      `)
      .eq('status', 'pending_verification')
      .neq('completed_by', user.id)
      .order('completed_at', { ascending: false })
    setDailyPending(daily || [])
  }

  // Bonus task verify/reject
  async function handleVerifyBonus(completionId: string) {
    if (!userId) return
    setProcessing(completionId)

    const { error } = await supabase.rpc('verify_task_completion', {
      completion_id: completionId,
      verifier_id: userId,
    })

    if (error) {
      alert('Error: ' + error.message)
    } else {
      setBonusPending((prev) => prev.filter((p) => p.id !== completionId))
    }
    setProcessing(null)
  }

  async function handleRejectBonus(completionId: string) {
    if (!userId) return
    setProcessing(completionId)

    const { error } = await supabase
      .from('task_completions')
      .update({ status: 'rejected', verified_by: userId, verified_at: new Date().toISOString() })
      .eq('id', completionId)

    if (error) {
      alert('Error: ' + error.message)
    } else {
      setBonusPending((prev) => prev.filter((p) => p.id !== completionId))
    }
    setProcessing(null)
  }

  // Daily task verify
  async function handleVerifyDaily(instanceId: string) {
    if (!userId) return
    setProcessing(instanceId)

    const { error } = await supabase.rpc('verify_daily_task', {
      instance_id: instanceId,
      verifier_id: userId,
    })

    if (error) {
      alert('Error: ' + error.message)
    } else {
      setDailyPending((prev) => prev.filter((p) => p.id !== instanceId))
    }
    setProcessing(null)
  }

  const totalPending = bonusPending.length + dailyPending.length
  const showBonus = tab === 'all' || tab === 'bonus'
  const showDaily = tab === 'all' || tab === 'daily'

  return (
    <AppShell>
      <h1 className="text-xl font-bold text-gray-900 mb-1">Verify Tasks</h1>
      <p className="text-sm text-gray-500 mb-4">
        Confirm your teammates&apos; completed tasks. You earn 2 bonus points per verification!
      </p>

      {/* Filter Tabs */}
      {totalPending > 0 && (
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setTab('all')}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
              tab === 'all' ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
            }`}
          >
            All ({totalPending})
          </button>
          {bonusPending.length > 0 && (
            <button
              onClick={() => setTab('bonus')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                tab === 'bonus' ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
              }`}
            >
              {'\u{2B50}'} Bonus ({bonusPending.length})
            </button>
          )}
          {dailyPending.length > 0 && (
            <button
              onClick={() => setTab('daily')}
              className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                tab === 'daily' ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
              }`}
            >
              {'\u{1F4CB}'} Daily ({dailyPending.length})
            </button>
          )}
        </div>
      )}

      {totalPending === 0 ? (
        <div className="bg-white rounded-xl p-12 text-center shadow-sm">
          <div className="text-4xl mb-3">{'\u{1F389}'}</div>
          <p className="text-gray-500 font-medium">All caught up!</p>
          <p className="text-sm text-gray-400 mt-1">No tasks waiting for verification</p>
        </div>
      ) : (
        <div className="space-y-3">
          {/* Bonus Tasks */}
          {showBonus && bonusPending.length > 0 && (
            <>
              {tab === 'all' && bonusPending.length > 0 && dailyPending.length > 0 && (
                <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-2">
                  {'\u{2B50}'} Bonus Tasks
                </h2>
              )}
              {bonusPending.map((item) => (
                <div key={item.id} className="bg-white rounded-xl shadow-sm p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
                      {(item.completer as any)?.full_name?.charAt(0) || '?'}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-800">
                        {(item.completer as any)?.full_name || 'Unknown'}
                      </p>
                      <p className="text-xs text-gray-400">{timeAgo(item.completed_at)}</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-purple-100 text-purple-600 font-medium">
                      Bonus
                    </span>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-3 mb-3">
                    <h3 className="font-semibold text-gray-800">{item.tasks?.title}</h3>
                    {item.tasks?.description && (
                      <p className="text-sm text-gray-500 mt-0.5">{item.tasks.description}</p>
                    )}
                    <p className="text-sm font-semibold text-green-600 mt-1">+{item.tasks?.points} points</p>
                    {item.note && (
                      <p className="text-sm text-gray-500 mt-1 italic">Note: {item.note}</p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleVerifyBonus(item.id)}
                      disabled={processing === item.id}
                      className="flex-1 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-xl hover:bg-green-700 disabled:opacity-50 transition-all"
                    >
                      {processing === item.id ? 'Processing...' : '\u{2705} Verify'}
                    </button>
                    <button
                      onClick={() => handleRejectBonus(item.id)}
                      disabled={processing === item.id}
                      className="px-4 py-2.5 bg-red-50 text-red-600 text-sm font-semibold rounded-xl hover:bg-red-100 disabled:opacity-50 transition-all"
                    >
                      {'\u{274C}'} Reject
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* Daily Tasks */}
          {showDaily && dailyPending.length > 0 && (
            <>
              {tab === 'all' && bonusPending.length > 0 && dailyPending.length > 0 && (
                <h2 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4">
                  {'\u{1F4CB}'} Daily Tasks
                </h2>
              )}
              {dailyPending.map((item) => (
                <div key={item.id} className="bg-white rounded-xl shadow-sm p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center text-white text-sm font-bold">
                      {(item.completer as any)?.full_name?.charAt(0) || '?'}
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-800">
                        {(item.completer as any)?.full_name || 'Unknown'}
                      </p>
                      <p className="text-xs text-gray-400">{timeAgo(item.completed_at || item.created_at)}</p>
                    </div>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-600 font-medium">
                      Daily
                    </span>
                  </div>

                  <div className="bg-gray-50 rounded-lg p-3 mb-3">
                    <h3 className="font-semibold text-gray-800">{item.tasks?.title}</h3>
                    {item.tasks?.description && (
                      <p className="text-sm text-gray-500 mt-0.5">{item.tasks.description}</p>
                    )}
                    <p className="text-sm font-semibold text-green-600 mt-1">+{item.tasks?.points} points</p>
                    {item.note && (
                      <p className="text-sm text-gray-500 mt-1 italic">Note: {item.note}</p>
                    )}
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => handleVerifyDaily(item.id)}
                      disabled={processing === item.id}
                      className="flex-1 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-xl hover:bg-green-700 disabled:opacity-50 transition-all"
                    >
                      {processing === item.id ? 'Processing...' : '\u{2705} Verify'}
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </AppShell>
  )
}
