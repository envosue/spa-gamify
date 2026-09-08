'use client'

import { useEffect, useState, useCallback } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { DailyTaskInstance, TaskSubtask, DailySubtaskCompletion } from '@/types/database'
import { timeAgo } from '@/lib/utils'

type TimeSlot = 'morning' | 'midday' | 'evening' | 'anytime'

const TIME_SLOT_CONFIG: Record<TimeSlot, { label: string; icon: string; range: string }> = {
  morning: { label: 'Morning', icon: '\u{1F305}', range: 'Opening' },
  midday: { label: 'Midday', icon: '\u{2600}\u{FE0F}', range: 'Afternoon' },
  evening: { label: 'Evening', icon: '\u{1F307}', range: 'Closing' },
  anytime: { label: 'Anytime', icon: '\u{1F552}', range: 'Flexible' },
}

const STATUS_CONFIG = {
  open: { label: 'Open', color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' },
  claimed: { label: 'In Progress', color: 'bg-yellow-100 text-yellow-700', dot: 'bg-yellow-500' },
  pending_verification: { label: 'Awaiting Verify', color: 'bg-orange-100 text-orange-700', dot: 'bg-orange-500' },
  verified: { label: 'Done', color: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
  missed: { label: 'Missed', color: 'bg-red-100 text-red-700', dot: 'bg-red-500' },
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`
  const mins = Math.floor(seconds / 60)
  const secs = seconds % 60
  if (mins < 60) return `${mins}m ${secs}s`
  const hrs = Math.floor(mins / 60)
  const remainMins = mins % 60
  return `${hrs}h ${remainMins}m`
}

function ElapsedTimer({ startedAt }: { startedAt: string }) {
  const [elapsed, setElapsed] = useState(0)

  useEffect(() => {
    const start = new Date(startedAt).getTime()
    const tick = () => setElapsed(Math.floor((Date.now() - start) / 1000))
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [startedAt])

  return (
    <span className="inline-flex items-center gap-1 text-xs font-mono bg-yellow-50 text-yellow-700 px-2 py-0.5 rounded-full">
      <span className="w-1.5 h-1.5 bg-yellow-500 rounded-full animate-pulse" />
      {formatDuration(elapsed)}
    </span>
  )
}

export default function DailyChecklistPage() {
  const [instances, setInstances] = useState<DailyTaskInstance[]>([])
  const [userId, setUserId] = useState<string | null>(null)
  const [generating, setGenerating] = useState(false)
  const [processing, setProcessing] = useState<string | null>(null)
  const [noteInput, setNoteInput] = useState<Record<string, string>>({})
  const [showNoteFor, setShowNoteFor] = useState<string | null>(null)
  const [filter, setFilter] = useState<'all' | TimeSlot>('all')

  // Subtask state
  const [expandedTask, setExpandedTask] = useState<string | null>(null)
  const [subtasksByTask, setSubtasksByTask] = useState<Record<string, TaskSubtask[]>>({})
  const [subtaskCompletions, setSubtaskCompletions] = useState<Record<string, Set<string>>>({})
  const [togglingSubtask, setTogglingSubtask] = useState<string | null>(null)

  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }
    setUserId(user.id)

    const today = new Date().toISOString().split('T')[0]

    // Load daily instances
    const { data } = await supabase
      .from('daily_task_instances')
      .select(`
        *,
        tasks(*, task_categories(*)),
        completer:completed_by(full_name, badge_tier)
      `)
      .eq('task_date', today)
      .order('time_slot')
      .order('created_at')
    setInstances(data || [])

    // Load all subtasks for tasks that appear today
    const taskIds = Array.from(new Set((data || []).map((d: any) => d.task_id)))
    if (taskIds.length > 0) {
      const { data: subtasks } = await supabase
        .from('task_subtasks')
        .select('*')
        .in('task_id', taskIds)
        .eq('is_active', true)
        .order('sort_order')

      const grouped: Record<string, TaskSubtask[]> = {}
      for (const st of (subtasks || [])) {
        if (!grouped[st.task_id]) grouped[st.task_id] = []
        grouped[st.task_id].push(st)
      }
      setSubtasksByTask(grouped)

      const instanceIds = (data || []).map((d: any) => d.id)
      if (instanceIds.length > 0) {
        const { data: completions } = await supabase
          .from('daily_subtask_completions')
          .select('*')
          .in('daily_instance_id', instanceIds)

        const compMap: Record<string, Set<string>> = {}
        for (const c of (completions || [])) {
          if (!compMap[c.daily_instance_id]) compMap[c.daily_instance_id] = new Set()
          compMap[c.daily_instance_id].add(c.subtask_id)
        }
        setSubtaskCompletions(compMap)
      }
    }
  }

  async function generateToday() {
    setGenerating(true)
    const today = new Date().toISOString().split('T')[0]
    const { error } = await supabase.rpc('generate_daily_tasks', { target_date: today })
    if (error) {
      alert('Error generating tasks: ' + error.message)
    } else {
      loadData()
    }
    setGenerating(false)
  }

  async function handleStart(instanceId: string) {
    if (!userId) return
    setProcessing(instanceId)

    const { error } = await supabase.rpc('start_daily_task', {
      instance_id: instanceId,
      starter_id: userId,
    })

    if (error) {
      alert('Error: ' + error.message)
    } else {
      loadData()
    }
    setProcessing(null)
  }

  async function toggleSubtask(instanceId: string, subtaskId: string) {
    if (!userId) return
    setTogglingSubtask(subtaskId)

    const isCompleted = subtaskCompletions[instanceId]?.has(subtaskId)

    if (isCompleted) {
      await supabase
        .from('daily_subtask_completions')
        .delete()
        .eq('daily_instance_id', instanceId)
        .eq('subtask_id', subtaskId)

      // Log subtask uncompleted
      await supabase.rpc('log_subtask_activity', {
        p_actor_id: userId,
        p_action: 'subtask_uncompleted',
        p_daily_instance_id: instanceId,
        p_subtask_id: subtaskId,
      })

      setSubtaskCompletions((prev) => {
        const next = { ...prev }
        const set = new Set(next[instanceId])
        set.delete(subtaskId)
        next[instanceId] = set
        return next
      })
    } else {
      await supabase.from('daily_subtask_completions').insert({
        daily_instance_id: instanceId,
        subtask_id: subtaskId,
        completed_by: userId,
      })

      // Log subtask completed
      await supabase.rpc('log_subtask_activity', {
        p_actor_id: userId,
        p_action: 'subtask_completed',
        p_daily_instance_id: instanceId,
        p_subtask_id: subtaskId,
      })

      setSubtaskCompletions((prev) => {
        const next = { ...prev }
        if (!next[instanceId]) next[instanceId] = new Set()
        const set = new Set(next[instanceId])
        set.add(subtaskId)
        next[instanceId] = set
        return next
      })
    }
    setTogglingSubtask(null)
  }

  async function handleComplete(instanceId: string) {
    if (!userId) return
    setProcessing(instanceId)

    const { error } = await supabase.rpc('complete_daily_task', {
      instance_id: instanceId,
      completer_id: userId,
      completion_note: noteInput[instanceId] || null,
    })

    if (error) {
      alert('Error: ' + error.message)
    } else {
      setShowNoteFor(null)
      setNoteInput((prev) => ({ ...prev, [instanceId]: '' }))
      setExpandedTask(null)
      loadData()
    }
    setProcessing(null)
  }

  async function handleVerify(instanceId: string) {
    if (!userId) return
    setProcessing(instanceId)

    const { error } = await supabase.rpc('verify_daily_task', {
      instance_id: instanceId,
      verifier_id: userId,
    })

    if (error) {
      alert('Error: ' + error.message)
    } else {
      loadData()
    }
    setProcessing(null)
  }

  function getSubtaskProgress(instanceId: string, taskId: string): { done: number; total: number } {
    const subtasks = subtasksByTask[taskId] || []
    const completions = subtaskCompletions[instanceId] || new Set()
    return { done: completions.size, total: subtasks.length }
  }

  const filtered = filter === 'all'
    ? instances
    : instances.filter((i) => i.time_slot === filter)

  const grouped = filtered.reduce<Record<string, DailyTaskInstance[]>>((acc, item) => {
    const slot = item.time_slot || 'anytime'
    if (!acc[slot]) acc[slot] = []
    acc[slot].push(item)
    return acc
  }, {})

  const completedCount = instances.filter((i) => i.status === 'verified').length
  const totalCount = instances.length
  const progressPercent = totalCount > 0 ? (completedCount / totalCount) * 100 : 0

  const today = new Date()
  const dateStr = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })

  return (
    <AppShell>
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900">Daily Checklist</h1>
        <p className="text-sm text-gray-500">{dateStr}</p>
      </div>

      {/* Progress Bar */}
      <div className="bg-white rounded-xl p-4 shadow-sm mb-4">
        <div className="flex justify-between items-center mb-2">
          <span className="text-sm font-medium text-gray-700">Today&apos;s Progress</span>
          <span className="text-sm font-bold text-green-600">{completedCount}/{totalCount}</span>
        </div>
        <div className="w-full bg-gray-100 rounded-full h-3">
          <div
            className="bg-gradient-to-r from-green-400 to-emerald-500 rounded-full h-3 transition-all duration-700"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        {completedCount === totalCount && totalCount > 0 && (
          <p className="text-center text-sm font-medium text-green-600 mt-2">
            {'\u{1F389}'} All tasks completed! Great job team!
          </p>
        )}
      </div>

      {/* Generate button if no tasks */}
      {instances.length === 0 && (
        <div className="bg-white rounded-xl p-8 text-center shadow-sm mb-4">
          <div className="text-4xl mb-3">{'\u{1F4CB}'}</div>
          <p className="text-gray-600 font-medium mb-2">No daily tasks generated yet</p>
          <p className="text-sm text-gray-400 mb-4">Tap below to create today&apos;s checklist from your scheduled tasks</p>
          <button
            onClick={generateToday}
            disabled={generating}
            className="px-6 py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-600 hover:to-emerald-700 disabled:opacity-50 transition-all shadow-lg shadow-green-200"
          >
            {generating ? 'Generating...' : '\u{26A1} Generate Today\'s Tasks'}
          </button>
        </div>
      )}

      {/* Time Slot Filter */}
      {instances.length > 0 && (
        <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
          <button
            onClick={() => setFilter('all')}
            className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              filter === 'all' ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
            }`}
          >
            All ({instances.length})
          </button>
          {(['morning', 'midday', 'evening', 'anytime'] as TimeSlot[]).map((slot) => {
            const count = instances.filter((i) => i.time_slot === slot).length
            if (count === 0) return null
            const config = TIME_SLOT_CONFIG[slot]
            return (
              <button
                key={slot}
                onClick={() => setFilter(slot)}
                className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  filter === slot ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
                }`}
              >
                {config.icon} {config.label} ({count})
              </button>
            )
          })}
        </div>
      )}

      {/* Task Groups */}
      {(['morning', 'midday', 'evening', 'anytime'] as TimeSlot[]).map((slot) => {
        const items = grouped[slot]
        if (!items || items.length === 0) return null
        const config = TIME_SLOT_CONFIG[slot]
        const slotDone = items.filter((i) => i.status === 'verified').length

        return (
          <div key={slot} className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                {config.icon} {config.label} — {config.range}
              </h2>
              <span className="text-xs text-gray-400">{slotDone}/{items.length} done</span>
            </div>

            <div className="space-y-2">
              {items.map((instance) => {
                const status = STATUS_CONFIG[instance.status]
                const isMyTask = instance.completed_by === userId
                const isStarted = !!instance.started_at
                const isClaimed = instance.status === 'claimed'
                const canStart = instance.status === 'open' && !isStarted
                const canComplete = (instance.status === 'open' && !isStarted) || (isClaimed && isMyTask)
                const canVerify = instance.status === 'pending_verification' && instance.completed_by !== userId
                const isExpanded = expandedTask === instance.id
                const subtasks = subtasksByTask[instance.task_id] || []
                const hasSubtasks = subtasks.length > 0
                const subtaskProgress = getSubtaskProgress(instance.id, instance.task_id)
                const allSubtasksDone = hasSubtasks && subtaskProgress.done === subtaskProgress.total

                return (
                  <div
                    key={instance.id}
                    className={`bg-white rounded-xl shadow-sm overflow-hidden transition-all ${
                      instance.status === 'verified' ? 'opacity-60' : ''
                    }`}
                  >
                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        {/* Status indicator */}
                        <div className={`w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 mt-0.5 ${
                          instance.status === 'verified'
                            ? 'border-green-500 bg-green-500'
                            : instance.status === 'pending_verification'
                            ? 'border-orange-400 bg-orange-50'
                            : isClaimed
                            ? 'border-yellow-400 bg-yellow-50'
                            : 'border-gray-300'
                        }`}>
                          {instance.status === 'verified' && (
                            <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                            </svg>
                          )}
                          {instance.status === 'pending_verification' && (
                            <span className="text-[10px]">{'\u{23F3}'}</span>
                          )}
                          {isClaimed && (
                            <span className="text-[10px]">{'\u{25B6}\u{FE0F}'}</span>
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          {/* Task title */}
                          <button
                            onClick={() => hasSubtasks ? setExpandedTask(isExpanded ? null : instance.id) : null}
                            className="text-left w-full"
                          >
                            <h3 className={`font-medium text-sm ${
                              instance.status === 'verified' ? 'text-gray-400 line-through' : 'text-gray-800'
                            }`}>
                              {instance.tasks?.title}
                              {hasSubtasks && (
                                <span className="ml-1.5 text-gray-400 text-xs">
                                  {isExpanded ? '\u{25B2}' : '\u{25BC}'}
                                </span>
                              )}
                            </h3>
                          </button>

                          {instance.tasks?.description && !hasSubtasks && (
                            <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">
                              {instance.tasks.description}
                            </p>
                          )}

                          {/* Timer display for in-progress tasks */}
                          {isClaimed && isStarted && instance.started_at && (
                            <div className="mt-1">
                              <ElapsedTimer startedAt={instance.started_at} />
                            </div>
                          )}

                          {/* Completed duration display */}
                          {(instance.status === 'pending_verification' || instance.status === 'verified') &&
                            instance.started_at && instance.completed_at && (
                            <span className="inline-flex items-center gap-1 text-xs text-gray-400 mt-1">
                              {'\u{23F1}\u{FE0F}'} {formatDuration(
                                Math.floor((new Date(instance.completed_at).getTime() - new Date(instance.started_at).getTime()) / 1000)
                              )}
                            </span>
                          )}

                          {/* Subtask progress bar */}
                          {hasSubtasks && !isExpanded && (
                            <button
                              onClick={() => setExpandedTask(instance.id)}
                              className="w-full text-left mt-1.5"
                            >
                              <div className="flex items-center gap-2">
                                <div className="flex-1 bg-gray-100 rounded-full h-1.5">
                                  <div
                                    className={`rounded-full h-1.5 transition-all duration-300 ${
                                      allSubtasksDone ? 'bg-green-500' : 'bg-blue-400'
                                    }`}
                                    style={{ width: `${subtaskProgress.total > 0 ? (subtaskProgress.done / subtaskProgress.total) * 100 : 0}%` }}
                                  />
                                </div>
                                <span className="text-[10px] text-gray-400 flex-shrink-0">
                                  {subtaskProgress.done}/{subtaskProgress.total} steps
                                </span>
                              </div>
                            </button>
                          )}

                          {/* Status labels */}
                          {instance.status === 'pending_verification' && (
                            <p className="text-xs text-orange-500 mt-1">
                              {'\u{23F3}'} Done by {(instance.completer as any)?.full_name || 'someone'} — needs verification
                            </p>
                          )}
                          {instance.status === 'verified' && (
                            <p className="text-xs text-green-500 mt-1">
                              {'\u{2705}'} Completed by {(instance.completer as any)?.full_name}
                            </p>
                          )}
                          {instance.note && (
                            <p className="text-xs text-gray-400 mt-0.5 italic">Note: {instance.note}</p>
                          )}
                        </div>

                        <div className="text-right flex-shrink-0">
                          <span className="text-sm font-bold text-green-600">+{instance.tasks?.points}</span>
                          <div className="mt-1">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${status.color}`}>
                              {status.label}
                            </span>
                          </div>
                        </div>
                      </div>

                      {/* Expanded Subtasks Checklist */}
                      {isExpanded && hasSubtasks && (
                        <div className="mt-3 ml-8 border-l-2 border-gray-100 pl-3">
                          <div className="space-y-1.5">
                            {subtasks.map((subtask) => {
                              const isChecked = subtaskCompletions[instance.id]?.has(subtask.id)
                              const isToggling = togglingSubtask === subtask.id
                              return (
                                <button
                                  key={subtask.id}
                                  onClick={() => toggleSubtask(instance.id, subtask.id)}
                                  disabled={isToggling || instance.status === 'verified'}
                                  className="flex items-center gap-2.5 w-full text-left py-1 group"
                                >
                                  <div className={`w-4 h-4 rounded border flex-shrink-0 flex items-center justify-center transition-all ${
                                    isChecked
                                      ? 'bg-green-500 border-green-500'
                                      : 'border-gray-300 group-hover:border-green-400'
                                  } ${isToggling ? 'opacity-50' : ''}`}>
                                    {isChecked && (
                                      <svg className="w-2.5 h-2.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                                      </svg>
                                    )}
                                  </div>
                                  <span className={`text-sm transition-all ${
                                    isChecked ? 'text-gray-400 line-through' : 'text-gray-700'
                                  }`}>
                                    {subtask.title}
                                  </span>
                                </button>
                              )
                            })}
                          </div>

                          <div className="mt-2 pt-2 border-t border-gray-50 flex items-center justify-between">
                            <span className="text-xs text-gray-400">
                              {subtaskProgress.done}/{subtaskProgress.total} completed
                            </span>
                            {allSubtasksDone && canComplete && (
                              <span className="text-xs text-green-600 font-medium">{'\u{2705}'} All steps done!</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Action buttons */}
                      {canStart && (
                        <button
                          onClick={() => handleStart(instance.id)}
                          disabled={processing === instance.id}
                          className="mt-3 w-full py-2.5 bg-gradient-to-r from-blue-500 to-cyan-600 text-white text-sm font-semibold rounded-xl hover:from-blue-600 hover:to-cyan-700 disabled:opacity-50 transition-all shadow-sm"
                        >
                          {processing === instance.id ? 'Starting...' : '\u{25B6}\u{FE0F} Start Task'}
                        </button>
                      )}

                      {isClaimed && isMyTask && (
                        <>
                          {showNoteFor === instance.id ? (
                            <div className="mt-3 space-y-2">
                              <input
                                type="text"
                                value={noteInput[instance.id] || ''}
                                onChange={(e) => setNoteInput((prev) => ({ ...prev, [instance.id]: e.target.value }))}
                                placeholder="Optional note (e.g., what was restocked)"
                                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                              />
                              <div className="flex gap-2">
                                <button
                                  onClick={() => handleComplete(instance.id)}
                                  disabled={processing === instance.id}
                                  className="flex-1 py-2 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50 transition-all"
                                >
                                  {processing === instance.id ? 'Submitting...' : '\u{2705} Mark Done'}
                                </button>
                                <button
                                  onClick={() => setShowNoteFor(null)}
                                  className="px-4 py-2 bg-gray-100 text-gray-600 text-sm rounded-lg"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <button
                              onClick={() => setShowNoteFor(instance.id)}
                              className={`mt-3 w-full py-2.5 text-sm font-semibold rounded-xl transition-all shadow-sm ${
                                hasSubtasks && !allSubtasksDone
                                  ? 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                                  : 'bg-gradient-to-r from-green-500 to-emerald-600 text-white hover:from-green-600 hover:to-emerald-700'
                              }`}
                            >
                              {hasSubtasks && !allSubtasksDone
                                ? `Complete ${subtaskProgress.total - subtaskProgress.done} remaining steps first`
                                : 'All Done \u{2705}'}
                            </button>
                          )}
                        </>
                      )}

                      {canVerify && (
                        <button
                          onClick={() => handleVerify(instance.id)}
                          disabled={processing === instance.id}
                          className="mt-3 w-full py-2.5 bg-gradient-to-r from-blue-500 to-indigo-600 text-white text-sm font-semibold rounded-xl hover:from-blue-600 hover:to-indigo-700 disabled:opacity-50 transition-all shadow-sm"
                        >
                          {processing === instance.id ? 'Verifying...' : '\u{1F50D} Verify This Task (+2 pts)'}
                        </button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })}
    </AppShell>
  )
}
