'use client'

import { useEffect, useState, useMemo } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { Profile, Task, TaskCategory, Reward, Redemption, ScheduledTask, TaskSubtask, ActivityLog } from '@/types/database'

type Tab = 'overview' | 'tasks' | 'schedules' | 'rewards' | 'team' | 'redemptions' | 'activity'

const RECURRENCE_LABELS: Record<string, string> = {
  daily: 'Every Day',
  weekdays: 'Weekdays (Mon-Fri)',
  weekends: 'Weekends (Sat-Sun)',
  weekly: 'Specific Days',
  monthly: 'First of Month',
}

const TIME_SLOT_LABELS: Record<string, string> = {
  morning: '\u{1F305} Morning (Opening)',
  midday: '\u{2600}\u{FE0F} Midday',
  evening: '\u{1F307} Evening (Closing)',
  anytime: '\u{1F552} Anytime',
}

const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const ACTION_CONFIG: Record<string, { label: string; icon: string; color: string; dotColor: string }> = {
  task_started:        { label: 'Started',          icon: '\u{25B6}\u{FE0F}', color: 'bg-blue-100 text-blue-700',    dotColor: 'bg-blue-400' },
  task_completed:      { label: 'Completed',        icon: '\u{2705}',         color: 'bg-green-100 text-green-700',  dotColor: 'bg-green-500' },
  task_verified:       { label: 'Verified',         icon: '\u{1F50D}',        color: 'bg-purple-100 text-purple-700',dotColor: 'bg-purple-400' },
  subtask_completed:   { label: 'Step done',        icon: '\u{2611}\u{FE0F}', color: 'bg-teal-100 text-teal-700',    dotColor: 'bg-teal-400' },
  subtask_uncompleted: { label: 'Step undone',      icon: '\u{2716}',         color: 'bg-gray-100 text-gray-600',    dotColor: 'bg-gray-400' },
  bonus_submitted:     { label: 'Bonus submitted',  icon: '\u{1F4E4}',        color: 'bg-yellow-100 text-yellow-700',dotColor: 'bg-yellow-400' },
  bonus_verified:      { label: 'Bonus verified',   icon: '\u{2B50}',         color: 'bg-yellow-100 text-yellow-700',dotColor: 'bg-yellow-500' },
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

function formatTime(dateStr: string): string {
  return new Date(dateStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
}

function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}

type SpeedFlag = 'normal' | 'warning' | 'suspicious'

function getSpeedFlag(
  log: ActivityLog,
  tasksMap: Record<string, Task>,
  subtasksMap: Record<string, TaskSubtask[]>
): { flag: SpeedFlag; reason: string } {
  if (log.action !== 'task_completed' || log.duration_seconds == null) {
    return { flag: 'normal', reason: '' }
  }

  const dur = log.duration_seconds
  const task = log.task_id ? tasksMap[log.task_id] : null
  const subtasks = log.task_id ? (subtasksMap[log.task_id] || []) : []

  // Check against admin-set estimate
  if (task?.estimated_minutes) {
    const expectedSec = task.estimated_minutes * 60
    if (dur < expectedSec * 0.25) {
      return { flag: 'suspicious', reason: `${formatDuration(dur)} vs ${task.estimated_minutes}m expected` }
    }
    if (dur < expectedSec * 0.5) {
      return { flag: 'warning', reason: `${formatDuration(dur)} vs ${task.estimated_minutes}m expected` }
    }
  }

  // Heuristic: if task has subtasks, check seconds-per-step
  if (subtasks.length >= 2) {
    const secsPerStep = dur / subtasks.length
    if (secsPerStep < 10) {
      return { flag: 'suspicious', reason: `${Math.round(secsPerStep)}s per step (${subtasks.length} steps)` }
    }
    if (secsPerStep < 25) {
      return { flag: 'warning', reason: `${Math.round(secsPerStep)}s per step (${subtasks.length} steps)` }
    }
  }

  // Absolute minimum: any task done in under 15 seconds
  if (dur < 15) {
    return { flag: 'suspicious', reason: `Only ${dur}s total` }
  }

  return { flag: 'normal', reason: '' }
}

const FLAG_STYLES: Record<SpeedFlag, { bg: string; text: string; label: string; icon: string }> = {
  suspicious: { bg: 'bg-red-100', text: 'text-red-700', label: 'Suspicious', icon: '\u{1F6A8}' },
  warning:    { bg: 'bg-amber-100', text: 'text-amber-700', label: 'Fast', icon: '\u{26A0}\u{FE0F}' },
  normal:     { bg: '', text: '', label: '', icon: '' },
}

export default function AdminPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [activeTab, setActiveTab] = useState<Tab>('overview')
  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<TaskCategory[]>([])
  const [rewards, setRewards] = useState<Reward[]>([])
  const [team, setTeam] = useState<Profile[]>([])
  const [redemptions, setRedemptions] = useState<Redemption[]>([])
  const [scheduledTasks, setScheduledTasks] = useState<ScheduledTask[]>([])
  const [stats, setStats] = useState({ totalCompletions: 0, pendingVerifications: 0, totalPointsAwarded: 0, dailyToday: 0, dailyDone: 0 })

  // Form states
  const [showTaskForm, setShowTaskForm] = useState(false)
  const [showRewardForm, setShowRewardForm] = useState(false)
  const [showScheduleForm, setShowScheduleForm] = useState(false)
  const [taskForm, setTaskForm] = useState({ title: '', description: '', category_id: '', points: 10, is_recurring: false, estimated_minutes: '' })
  const [rewardForm, setRewardForm] = useState({ title: '', description: '', points_cost: 100 })
  const [scheduleForm, setScheduleForm] = useState({ task_id: '', recurrence: 'daily', time_slot: 'morning', days_of_week: '' })

  // Subtask state
  const [subtasksByTask, setSubtasksByTask] = useState<Record<string, TaskSubtask[]>>({})
  const [editingSubtasksFor, setEditingSubtasksFor] = useState<string | null>(null)
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('')

  // Password reset state
  const [resetPasswordFor, setResetPasswordFor] = useState<string | null>(null)
  const [newPasswordInput, setNewPasswordInput] = useState('')
  const [resettingPassword, setResettingPassword] = useState(false)

  // Enhanced activity state
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([])
  const [activityEmployee, setActivityEmployee] = useState<string>('all')
  const [activityAction, setActivityAction] = useState<string>('all')
  const [activityDateFilter, setActivityDateFilter] = useState<string>('today')
  const [activityView, setActivityView] = useState<'timeline' | 'flags'>('timeline')
  const [expandedEmployee, setExpandedEmployee] = useState<string | null>(null)

  // Editing estimated_minutes
  const [editingEstimate, setEditingEstimate] = useState<string | null>(null)
  const [estimateInput, setEstimateInput] = useState('')

  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (activeTab === 'activity') loadActivityLogs()
  }, [activeTab, activityEmployee, activityAction, activityDateFilter])

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    if (!prof || prof.role !== 'admin') {
      router.push('/dashboard')
      return
    }
    setProfile(prof)

    const { data: t } = await supabase.from('tasks').select('*, task_categories(*)').order('created_at', { ascending: false })
    setTasks(t || [])

    const { data: c } = await supabase.from('task_categories').select('*').order('name')
    setCategories(c || [])

    const { data: r } = await supabase.from('rewards').select('*').order('points_cost')
    setRewards(r || [])

    const { data: tm } = await supabase.from('profiles').select('*').order('total_points', { ascending: false })
    setTeam(tm || [])

    const { data: rd } = await supabase
      .from('redemptions')
      .select('*, rewards(*), redeemer:redeemed_by(full_name)')
      .order('redeemed_at', { ascending: false })
      .limit(50)
    setRedemptions(rd || [])

    const { data: st } = await supabase
      .from('scheduled_tasks')
      .select('*, tasks(*, task_categories(*))')
      .order('time_slot')
      .order('created_at')
    setScheduledTasks(st || [])

    const { data: allSubtasks } = await supabase
      .from('task_subtasks')
      .select('*')
      .order('sort_order')
    const stMap: Record<string, TaskSubtask[]> = {}
    for (const s of (allSubtasks || [])) {
      if (!stMap[s.task_id]) stMap[s.task_id] = []
      stMap[s.task_id].push(s)
    }
    setSubtasksByTask(stMap)

    const { count: totalC } = await supabase
      .from('task_completions').select('*', { count: 'exact', head: true }).eq('status', 'verified')
    const { count: pendingC } = await supabase
      .from('task_completions').select('*', { count: 'exact', head: true }).eq('status', 'pending')

    const today = new Date().toISOString().split('T')[0]
    const { data: dailyToday } = await supabase
      .from('daily_task_instances').select('status').eq('task_date', today)
    const dailyTodayArr = dailyToday || []

    setStats({
      totalCompletions: totalC || 0,
      pendingVerifications: pendingC || 0,
      totalPointsAwarded: tm?.reduce((sum, p) => sum + p.total_points, 0) || 0,
      dailyToday: dailyTodayArr.length,
      dailyDone: dailyTodayArr.filter((d: any) => d.status === 'verified').length,
    })
  }

  async function loadActivityLogs() {
    let query = supabase
      .from('activity_logs')
      .select('*, actor:actor_id(id, full_name, badge_tier)')
      .order('created_at', { ascending: false })
      .limit(500)

    // Date filter
    const now = new Date()
    if (activityDateFilter === 'today') {
      query = query.gte('created_at', new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString())
    } else if (activityDateFilter === '7d') {
      const d = new Date(now); d.setDate(d.getDate() - 7)
      query = query.gte('created_at', d.toISOString())
    } else if (activityDateFilter === '30d') {
      const d = new Date(now); d.setDate(d.getDate() - 30)
      query = query.gte('created_at', d.toISOString())
    }

    // Employee filter
    if (activityEmployee !== 'all') {
      query = query.eq('actor_id', activityEmployee)
    }

    // Action filter
    if (activityAction !== 'all') {
      query = query.eq('action', activityAction)
    }

    const { data } = await query
    setActivityLogs(data || [])
  }

  // Memoized data structures for the enhanced activity view
  const tasksMap = useMemo(() => {
    const m: Record<string, Task> = {}
    for (const t of tasks) m[t.id] = t
    return m
  }, [tasks])

  const logsByEmployee = useMemo(() => {
    const grouped: Record<string, { name: string; id: string; logs: ActivityLog[] }> = {}
    for (const log of activityLogs) {
      const key = log.actor_id || 'system'
      const actorData = log.actor as any
      if (!grouped[key]) {
        grouped[key] = { name: actorData?.full_name || 'System', id: key, logs: [] }
      }
      grouped[key].logs.push(log)
    }
    return grouped
  }, [activityLogs])

  const flaggedLogs = useMemo(() => {
    return activityLogs
      .filter(l => l.action === 'task_completed' && l.duration_seconds != null)
      .map(l => ({ log: l, ...getSpeedFlag(l, tasksMap, subtasksByTask) }))
      .filter(f => f.flag !== 'normal')
      .sort((a, b) => (a.flag === 'suspicious' ? -1 : 1) - (b.flag === 'suspicious' ? -1 : 1))
  }, [activityLogs, tasksMap, subtasksByTask])

  // Employee summary stats
  const employeeStats = useMemo(() => {
    const stats: Record<string, { completed: number; flagged: number; avgDuration: number }> = {}
    for (const [empId, { logs }] of Object.entries(logsByEmployee)) {
      const completions = logs.filter(l => l.action === 'task_completed')
      const durations = completions.filter(l => l.duration_seconds != null).map(l => l.duration_seconds!)
      const flags = completions.filter(l => getSpeedFlag(l, tasksMap, subtasksByTask).flag !== 'normal')
      stats[empId] = {
        completed: completions.length,
        flagged: flags.length,
        avgDuration: durations.length > 0 ? Math.round(durations.reduce((a, b) => a + b, 0) / durations.length) : 0,
      }
    }
    return stats
  }, [logsByEmployee, tasksMap, subtasksByTask])

  async function createTask() {
    const { error } = await supabase.from('tasks').insert({
      title: taskForm.title,
      description: taskForm.description || null,
      category_id: taskForm.category_id || null,
      points: taskForm.points,
      is_recurring: taskForm.is_recurring,
      estimated_minutes: taskForm.estimated_minutes ? parseInt(taskForm.estimated_minutes) : null,
    })
    if (error) alert(error.message)
    else {
      setShowTaskForm(false)
      setTaskForm({ title: '', description: '', category_id: '', points: 10, is_recurring: false, estimated_minutes: '' })
      loadData()
    }
  }

  async function toggleTask(id: string, isActive: boolean) {
    await supabase.from('tasks').update({ is_active: !isActive }).eq('id', id)
    loadData()
  }

  async function saveEstimate(taskId: string) {
    const val = estimateInput ? parseInt(estimateInput) : null
    await supabase.from('tasks').update({ estimated_minutes: val }).eq('id', taskId)
    setEditingEstimate(null)
    setEstimateInput('')
    loadData()
  }

  async function createReward() {
    const { error } = await supabase.from('rewards').insert({
      title: rewardForm.title,
      description: rewardForm.description || null,
      points_cost: rewardForm.points_cost,
    })
    if (error) alert(error.message)
    else {
      setShowRewardForm(false)
      setRewardForm({ title: '', description: '', points_cost: 100 })
      loadData()
    }
  }

  async function toggleAdmin(userId: string, currentRole: string) {
    const newRole = currentRole === 'admin' ? 'employee' : 'admin'
    await supabase.from('profiles').update({ role: newRole }).eq('id', userId)
    loadData()
  }

  async function fulfillRedemption(id: string) {
    await supabase.from('redemptions').update({ status: 'fulfilled', fulfilled_at: new Date().toISOString() }).eq('id', id)
    loadData()
  }

  async function createSchedule() {
    const { error } = await supabase.from('scheduled_tasks').insert({
      task_id: scheduleForm.task_id,
      recurrence: scheduleForm.recurrence,
      time_slot: scheduleForm.time_slot,
      days_of_week: scheduleForm.recurrence === 'weekly' ? scheduleForm.days_of_week : null,
    })
    if (error) alert(error.message)
    else {
      setShowScheduleForm(false)
      setScheduleForm({ task_id: '', recurrence: 'daily', time_slot: 'morning', days_of_week: '' })
      loadData()
    }
  }

  async function toggleSchedule(id: string, isActive: boolean) {
    await supabase.from('scheduled_tasks').update({ is_active: !isActive }).eq('id', id)
    loadData()
  }

  async function deleteSchedule(id: string) {
    if (!window.confirm('Remove this scheduled task?')) return
    await supabase.from('scheduled_tasks').delete().eq('id', id)
    loadData()
  }

  async function generateTodayTasks() {
    const today = new Date().toISOString().split('T')[0]
    const { data, error } = await supabase.rpc('generate_daily_tasks', { target_date: today })
    if (error) alert(error.message)
    else {
      alert(`Generated ${data} new task instances for today!`)
      loadData()
    }
  }

  async function resetPassword(userId: string) {
    if (!newPasswordInput || newPasswordInput.length < 6) {
      alert('Password must be at least 6 characters')
      return
    }
    setResettingPassword(true)
    try {
      const res = await fetch('/api/admin/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, newPassword: newPasswordInput }),
      })
      const data = await res.json()
      if (data.error) {
        alert('Error: ' + data.error)
      } else {
        alert('Password reset successfully!')
        setResetPasswordFor(null)
        setNewPasswordInput('')
      }
    } catch (err: any) {
      alert('Error: ' + err.message)
    }
    setResettingPassword(false)
  }

  async function addSubtask(taskId: string) {
    if (!newSubtaskTitle.trim()) return
    const existing = subtasksByTask[taskId] || []
    const { error } = await supabase.from('task_subtasks').insert({
      task_id: taskId,
      title: newSubtaskTitle.trim(),
      sort_order: existing.length,
    })
    if (error) alert(error.message)
    else {
      setNewSubtaskTitle('')
      loadData()
    }
  }

  async function deleteSubtask(subtaskId: string) {
    await supabase.from('task_subtasks').delete().eq('id', subtaskId)
    loadData()
  }

  async function reorderSubtask(taskId: string, subtaskId: string, direction: 'up' | 'down') {
    const list = subtasksByTask[taskId] || []
    const idx = list.findIndex(s => s.id === subtaskId)
    if (idx < 0) return
    const swapIdx = direction === 'up' ? idx - 1 : idx + 1
    if (swapIdx < 0 || swapIdx >= list.length) return

    await Promise.all([
      supabase.from('task_subtasks').update({ sort_order: swapIdx }).eq('id', list[idx].id),
      supabase.from('task_subtasks').update({ sort_order: idx }).eq('id', list[swapIdx].id),
    ])
    loadData()
  }

  const tabs: { key: Tab; label: string; icon: string }[] = [
    { key: 'overview', label: 'Overview', icon: '\u{1F4CA}' },
    { key: 'schedules', label: 'Daily', icon: '\u{1F4CB}' },
    { key: 'tasks', label: 'Tasks', icon: '\u{2705}' },
    { key: 'rewards', label: 'Rewards', icon: '\u{1F381}' },
    { key: 'team', label: 'Team', icon: '\u{1F465}' },
    { key: 'redemptions', label: 'Redeem', icon: '\u{1F4E6}' },
    { key: 'activity', label: 'Activity', icon: '\u{1F6A8}' },
  ]

  return (
    <AppShell>
      <h1 className="text-xl font-bold text-gray-900 mb-4">Admin Panel</h1>

      {/* Tabs */}
      <div className="flex gap-1 overflow-x-auto pb-3 mb-4">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex-shrink-0 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
              activeTab === tab.key ? 'bg-purple-600 text-white' : 'bg-white text-gray-600'
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white rounded-xl p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-green-600">{stats.totalCompletions}</p>
              <p className="text-xs text-gray-500">Tasks Verified</p>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-yellow-600">{stats.pendingVerifications}</p>
              <p className="text-xs text-gray-500">Pending</p>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-purple-600">{stats.totalPointsAwarded}</p>
              <p className="text-xs text-gray-500">Total Points</p>
            </div>
            <div className="bg-white rounded-xl p-4 shadow-sm text-center">
              <p className="text-2xl font-bold text-blue-600">{team.length}</p>
              <p className="text-xs text-gray-500">Team Members</p>
            </div>
          </div>
          {stats.dailyToday > 0 && (
            <div className="bg-white rounded-xl p-4 shadow-sm mt-4">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-medium text-gray-700">{'\u{1F4CB}'} Today&apos;s Daily Tasks</span>
                <span className="text-sm font-bold text-green-600">{stats.dailyDone}/{stats.dailyToday}</span>
              </div>
              <div className="w-full bg-gray-100 rounded-full h-2.5">
                <div
                  className="bg-gradient-to-r from-green-400 to-emerald-500 rounded-full h-2.5 transition-all"
                  style={{ width: `${stats.dailyToday > 0 ? (stats.dailyDone / stats.dailyToday) * 100 : 0}%` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Schedules Tab */}
      {activeTab === 'schedules' && (
        <div>
          <div className="flex gap-2 mb-4">
            <button
              onClick={() => setShowScheduleForm(!showScheduleForm)}
              className="flex-1 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-xl hover:bg-green-700 transition-all"
            >
              + Schedule Recurring Task
            </button>
            <button
              onClick={generateTodayTasks}
              className="px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 transition-all"
            >
              {'\u{26A1}'} Generate Today
            </button>
          </div>

          {showScheduleForm && (
            <div className="bg-white rounded-xl p-4 shadow-sm mb-4 space-y-3">
              <div>
                <label className="text-xs text-gray-500 block mb-1">Select Task</label>
                <select
                  value={scheduleForm.task_id}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, task_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
                >
                  <option value="">Choose a task...</option>
                  {tasks.filter(t => t.is_recurring).map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.points} pts) — {t.task_categories?.name || 'No category'}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs text-gray-500 block mb-1">Recurrence</label>
                <select
                  value={scheduleForm.recurrence}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, recurrence: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
                >
                  {Object.entries(RECURRENCE_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>

              {scheduleForm.recurrence === 'weekly' && (
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Days (select which days)</label>
                  <div className="flex gap-1">
                    {DAY_LABELS.map((day, idx) => {
                      const selected = scheduleForm.days_of_week.split(',').includes(idx.toString())
                      return (
                        <button
                          key={day}
                          type="button"
                          onClick={() => {
                            const current = scheduleForm.days_of_week ? scheduleForm.days_of_week.split(',') : []
                            const idxStr = idx.toString()
                            const updated = selected
                              ? current.filter(d => d !== idxStr)
                              : [...current, idxStr]
                            setScheduleForm({ ...scheduleForm, days_of_week: updated.filter(Boolean).join(',') })
                          }}
                          className={`flex-1 py-2 rounded-lg text-xs font-medium transition-all ${
                            selected ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-600'
                          }`}
                        >
                          {day}
                        </button>
                      )
                    })}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs text-gray-500 block mb-1">Time Slot</label>
                <select
                  value={scheduleForm.time_slot}
                  onChange={(e) => setScheduleForm({ ...scheduleForm, time_slot: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
                >
                  {Object.entries(TIME_SLOT_LABELS).map(([key, label]) => (
                    <option key={key} value={key}>{label}</option>
                  ))}
                </select>
              </div>

              <button
                onClick={createSchedule}
                disabled={!scheduleForm.task_id}
                className="w-full py-2 bg-green-600 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
              >
                Save Schedule
              </button>
            </div>
          )}

          {scheduledTasks.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center shadow-sm">
              <p className="text-gray-400">No recurring tasks scheduled yet</p>
              <p className="text-xs text-gray-300 mt-1">Add your first schedule above</p>
            </div>
          ) : (
            <div className="space-y-2">
              {scheduledTasks.map((st) => (
                <div key={st.id} className={`bg-white rounded-xl px-4 py-3 shadow-sm ${!st.is_active ? 'opacity-50' : ''}`}>
                  <div className="flex items-start gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800 truncate">
                        {st.tasks?.title || 'Unknown Task'}
                      </p>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 text-blue-600 font-medium">
                          {RECURRENCE_LABELS[st.recurrence] || st.recurrence}
                        </span>
                        {st.time_slot && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-purple-50 text-purple-600 font-medium">
                            {TIME_SLOT_LABELS[st.time_slot] || st.time_slot}
                          </span>
                        )}
                        {st.recurrence === 'weekly' && st.days_of_week && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                            {st.days_of_week.split(',').map(d => DAY_LABELS[parseInt(d)] || d).join(', ')}
                          </span>
                        )}
                        <span className="text-xs text-green-600 font-semibold">
                          +{st.tasks?.points || 0} pts
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1 flex-shrink-0">
                      <button
                        onClick={() => toggleSchedule(st.id, st.is_active)}
                        className={`text-xs px-2 py-1 rounded-lg font-medium ${
                          st.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {st.is_active ? 'On' : 'Off'}
                      </button>
                      <button
                        onClick={() => deleteSchedule(st.id)}
                        className="text-xs px-2 py-1 rounded-lg bg-red-50 text-red-500"
                      >
                        {'\u{1F5D1}'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tasks Tab */}
      {activeTab === 'tasks' && (
        <div>
          <button
            onClick={() => setShowTaskForm(!showTaskForm)}
            className="w-full mb-4 py-2.5 bg-green-600 text-white text-sm font-semibold rounded-xl hover:bg-green-700 transition-all"
          >
            + Add New Task
          </button>

          {showTaskForm && (
            <div className="bg-white rounded-xl p-4 shadow-sm mb-4 space-y-3">
              <input
                type="text"
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                placeholder="Task title"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
              />
              <input
                type="text"
                value={taskForm.description}
                onChange={(e) => setTaskForm({ ...taskForm, description: e.target.value })}
                placeholder="Description (optional)"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
              />
              <select
                value={taskForm.category_id}
                onChange={(e) => setTaskForm({ ...taskForm, category_id: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-xs text-gray-500">Points</label>
                  <input
                    type="number"
                    value={taskForm.points}
                    onChange={(e) => setTaskForm({ ...taskForm, points: parseInt(e.target.value) || 0 })}
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
                <div className="flex-1">
                  <label className="text-xs text-gray-500">Est. Minutes</label>
                  <input
                    type="number"
                    value={taskForm.estimated_minutes}
                    onChange={(e) => setTaskForm({ ...taskForm, estimated_minutes: e.target.value })}
                    placeholder="e.g. 15"
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-green-500"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm text-gray-600">
                <input
                  type="checkbox"
                  checked={taskForm.is_recurring}
                  onChange={(e) => setTaskForm({ ...taskForm, is_recurring: e.target.checked })}
                  className="rounded"
                />
                Recurring
              </label>
              <button
                onClick={createTask}
                disabled={!taskForm.title}
                className="w-full py-2 bg-green-600 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
              >
                Save Task
              </button>
            </div>
          )}

          <div className="space-y-2">
            {tasks.map((task) => {
              const taskSubtasks = subtasksByTask[task.id] || []
              const isEditing = editingSubtasksFor === task.id
              const isEditingEst = editingEstimate === task.id
              return (
                <div key={task.id} className={`bg-white rounded-xl shadow-sm overflow-hidden ${!task.is_active ? 'opacity-50' : ''}`}>
                  <div className="px-4 py-3 flex items-center gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-800">{task.title}</p>
                      <p className="text-xs text-gray-400">
                        {task.task_categories?.name} &middot; {task.points} pts
                        {taskSubtasks.length > 0 && (
                          <span className="text-blue-500 ml-1">&middot; {taskSubtasks.length} subtasks</span>
                        )}
                        {task.estimated_minutes ? (
                          <span className="text-purple-500 ml-1">&middot; ~{task.estimated_minutes}m</span>
                        ) : (
                          <span className="text-orange-400 ml-1">&middot; no time est.</span>
                        )}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        if (isEditingEst) { setEditingEstimate(null) }
                        else { setEditingEstimate(task.id); setEstimateInput(task.estimated_minutes?.toString() || '') }
                      }}
                      className="text-xs px-2 py-1 rounded-lg bg-purple-50 text-purple-600 font-medium"
                    >
                      {'\u{23F1}\u{FE0F}'}
                    </button>
                    <button
                      onClick={() => setEditingSubtasksFor(isEditing ? null : task.id)}
                      className="text-xs px-2 py-1 rounded-lg bg-blue-50 text-blue-600 font-medium"
                    >
                      {isEditing ? 'Close' : `${'\u{1F4DD}'} Steps`}
                    </button>
                    <button
                      onClick={() => toggleTask(task.id, task.is_active)}
                      className={`text-xs px-3 py-1 rounded-full font-medium ${
                        task.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {task.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </div>

                  {/* Estimated minutes editor */}
                  {isEditingEst && (
                    <div className="px-4 pb-3 border-t border-gray-50">
                      <p className="text-xs text-gray-500 mt-3 mb-2 font-medium">
                        Expected completion time (minutes)
                      </p>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          value={estimateInput}
                          onChange={(e) => setEstimateInput(e.target.value)}
                          placeholder="e.g. 15"
                          className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                        />
                        <button
                          onClick={() => saveEstimate(task.id)}
                          className="px-4 py-2 bg-purple-600 text-white text-sm font-medium rounded-lg"
                        >
                          Save
                        </button>
                      </div>
                      <p className="text-[10px] text-gray-400 mt-1">
                        Used for speed-flag detection. Completions under 25% of this time are flagged as suspicious.
                      </p>
                    </div>
                  )}

                  {isEditing && (
                    <div className="px-4 pb-4 border-t border-gray-50">
                      <p className="text-xs text-gray-500 mt-3 mb-2 font-medium">
                        Checklist steps for &ldquo;{task.title}&rdquo;
                      </p>

                      {taskSubtasks.length > 0 ? (
                        <div className="space-y-1 mb-3">
                          {taskSubtasks.map((st, idx) => (
                            <div key={st.id} className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
                              <span className="text-xs text-gray-400 w-5">{idx + 1}.</span>
                              <span className="text-sm text-gray-700 flex-1">{st.title}</span>
                              <button
                                onClick={() => reorderSubtask(task.id, st.id, 'up')}
                                disabled={idx === 0}
                                className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs"
                              >
                                {'\u{25B2}'}
                              </button>
                              <button
                                onClick={() => reorderSubtask(task.id, st.id, 'down')}
                                disabled={idx === taskSubtasks.length - 1}
                                className="text-gray-400 hover:text-gray-600 disabled:opacity-30 text-xs"
                              >
                                {'\u{25BC}'}
                              </button>
                              <button
                                onClick={() => deleteSubtask(st.id)}
                                className="text-red-400 hover:text-red-600 text-xs"
                              >
                                {'\u{2716}'}
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-gray-400 mb-3 italic">No steps yet — add some below</p>
                      )}

                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editingSubtasksFor === task.id ? newSubtaskTitle : ''}
                          onChange={(e) => setNewSubtaskTitle(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') addSubtask(task.id) }}
                          placeholder="Add a step (e.g., Turn on lights)"
                          className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          onClick={() => addSubtask(task.id)}
                          disabled={!newSubtaskTitle.trim()}
                          className="px-3 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg disabled:opacity-50"
                        >
                          + Add
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Rewards Tab */}
      {activeTab === 'rewards' && (
        <div>
          <button
            onClick={() => setShowRewardForm(!showRewardForm)}
            className="w-full mb-4 py-2.5 bg-purple-600 text-white text-sm font-semibold rounded-xl hover:bg-purple-700 transition-all"
          >
            + Add New Reward
          </button>

          {showRewardForm && (
            <div className="bg-white rounded-xl p-4 shadow-sm mb-4 space-y-3">
              <input
                type="text"
                value={rewardForm.title}
                onChange={(e) => setRewardForm({ ...rewardForm, title: e.target.value })}
                placeholder="Reward title"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-purple-500"
              />
              <input
                type="text"
                value={rewardForm.description}
                onChange={(e) => setRewardForm({ ...rewardForm, description: e.target.value })}
                placeholder="Description (optional)"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-purple-500"
              />
              <div>
                <label className="text-xs text-gray-500">Points Cost</label>
                <input
                  type="number"
                  value={rewardForm.points_cost}
                  onChange={(e) => setRewardForm({ ...rewardForm, points_cost: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>
              <button
                onClick={createReward}
                disabled={!rewardForm.title}
                className="w-full py-2 bg-purple-600 text-white text-sm font-semibold rounded-lg disabled:opacity-50"
              >
                Save Reward
              </button>
            </div>
          )}

          <div className="space-y-2">
            {rewards.map((reward) => (
              <div key={reward.id} className={`bg-white rounded-xl px-4 py-3 shadow-sm ${!reward.is_active ? 'opacity-50' : ''}`}>
                <div className="flex items-center gap-3">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-800">{reward.title}</p>
                    <p className="text-xs text-gray-400">
                      {reward.points_cost} points
                      {reward.description && <span> &middot; {reward.description}</span>}
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await supabase.from('rewards').update({ is_active: !reward.is_active }).eq('id', reward.id)
                      loadData()
                    }}
                    className={`text-xs px-2 py-1 rounded-full font-medium ${
                      reward.is_active ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'
                    }`}
                  >
                    {reward.is_active ? 'Active' : 'Hidden'}
                  </button>
                  <button
                    onClick={async () => {
                      if (!window.confirm(`Delete "${reward.title}"? This cannot be undone.`)) return
                      await supabase.from('rewards').delete().eq('id', reward.id)
                      loadData()
                    }}
                    className="text-xs px-2 py-1 rounded-lg bg-red-50 text-red-500 hover:bg-red-100"
                  >
                    {'\u{1F5D1}'} Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Team Tab */}
      {activeTab === 'team' && (
        <div className="space-y-2">
          {team.map((member) => (
            <div key={member.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
              <div className="px-4 py-3 flex items-center gap-3">
                <div className="w-10 h-10 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center text-white font-bold">
                  {member.full_name.charAt(0)}
                </div>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">{member.full_name}</p>
                  <p className="text-xs text-gray-400">{member.total_points} pts &middot; {member.badge_tier}</p>
                </div>
                <button
                  onClick={() => setResetPasswordFor(resetPasswordFor === member.id ? null : member.id)}
                  className="text-xs px-2 py-1 rounded-lg bg-orange-50 text-orange-600 font-medium"
                >
                  {'\u{1F510}'} Reset
                </button>
                <button
                  onClick={() => toggleAdmin(member.id, member.role)}
                  className={`text-xs px-3 py-1 rounded-full font-medium ${
                    member.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-gray-100 text-gray-500'
                  }`}
                >
                  {member.role === 'admin' ? 'Admin' : 'Employee'}
                </button>
              </div>

              {/* Inline password reset */}
              {resetPasswordFor === member.id && (
                <div className="px-4 pb-4 border-t border-gray-50">
                  <p className="text-xs text-gray-500 mt-3 mb-2 font-medium">
                    Set new password for {member.full_name}
                  </p>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newPasswordInput}
                      onChange={(e) => setNewPasswordInput(e.target.value)}
                      placeholder="New password (min 6 chars)"
                      className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none focus:ring-2 focus:ring-orange-500"
                    />
                    <button
                      onClick={() => resetPassword(member.id)}
                      disabled={resettingPassword || newPasswordInput.length < 6}
                      className="px-4 py-2 bg-orange-600 text-white text-sm font-medium rounded-lg disabled:opacity-50"
                    >
                      {resettingPassword ? '...' : 'Set'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Redemptions Tab */}
      {activeTab === 'redemptions' && (
        <div className="space-y-2">
          {redemptions.length === 0 ? (
            <div className="bg-white rounded-xl p-8 text-center shadow-sm">
              <p className="text-gray-400">No redemptions yet</p>
            </div>
          ) : redemptions.map((r) => (
            <div key={r.id} className="bg-white rounded-xl px-4 py-3 shadow-sm">
              <div className="flex items-center gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">{r.rewards?.title}</p>
                  <p className="text-xs text-gray-400">
                    by {(r as any).redeemer?.full_name} &middot; {r.points_spent} pts
                  </p>
                </div>
                {r.status === 'pending' ? (
                  <button
                    onClick={() => fulfillRedemption(r.id)}
                    className="text-xs px-3 py-1.5 bg-green-600 text-white rounded-lg font-medium"
                  >
                    Fulfill
                  </button>
                ) : (
                  <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                    r.status === 'fulfilled' ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                  }`}>
                    {r.status}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ============================================ */}
      {/* ENHANCED ACTIVITY DASHBOARD                  */}
      {/* ============================================ */}
      {activeTab === 'activity' && (
        <div>
          {/* Filters */}
          <div className="bg-white rounded-xl p-3 shadow-sm mb-4 space-y-2">
            <div className="flex gap-2">
              {['today', '7d', '30d', 'all'].map((d) => (
                <button
                  key={d}
                  onClick={() => setActivityDateFilter(d)}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
                    activityDateFilter === d ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-600'
                  }`}
                >
                  {d === 'today' ? 'Today' : d === '7d' ? '7 Days' : d === '30d' ? '30 Days' : 'All'}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <select
                value={activityEmployee}
                onChange={(e) => setActivityEmployee(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none"
              >
                <option value="all">All Employees</option>
                {team.map((m) => (
                  <option key={m.id} value={m.id}>{m.full_name}</option>
                ))}
              </select>
              <select
                value={activityAction}
                onChange={(e) => setActivityAction(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-gray-200 text-sm outline-none"
              >
                <option value="all">All Actions</option>
                <option value="task_started">Started</option>
                <option value="task_completed">Completed</option>
                <option value="task_verified">Verified</option>
                <option value="subtask_completed">Step Done</option>
                <option value="bonus_submitted">Bonus Submitted</option>
                <option value="bonus_verified">Bonus Verified</option>
              </select>
            </div>
            {/* View toggle */}
            <div className="flex gap-2">
              <button
                onClick={() => setActivityView('timeline')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  activityView === 'timeline' ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600'
                }`}
              >
                {'\u{1F4C5}'} Timeline
              </button>
              <button
                onClick={() => setActivityView('flags')}
                className={`flex-1 py-1.5 text-xs font-medium rounded-lg transition-all ${
                  activityView === 'flags' ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-600'
                }`}
              >
                {'\u{1F6A8}'} Flags {flaggedLogs.length > 0 && `(${flaggedLogs.length})`}
              </button>
            </div>
          </div>

          {/* ====== FLAGGED COMPLETIONS ALERT ====== */}
          {flaggedLogs.length > 0 && activityView === 'timeline' && (
            <div className="bg-red-50 border border-red-200 rounded-xl p-4 mb-4">
              <div className="flex items-center gap-2 mb-2">
                <span className="text-lg">{'\u{1F6A8}'}</span>
                <h3 className="text-sm font-bold text-red-800">
                  {flaggedLogs.length} Flagged Completion{flaggedLogs.length > 1 ? 's' : ''}
                </h3>
              </div>
              <div className="space-y-1.5">
                {flaggedLogs.slice(0, 3).map(({ log, flag, reason }) => {
                  const style = FLAG_STYLES[flag]
                  return (
                    <div key={log.id} className="flex items-center gap-2 text-xs">
                      <span>{style.icon}</span>
                      <span className="font-medium text-gray-800">{(log.actor as any)?.full_name}</span>
                      <span className="text-gray-400">—</span>
                      <span className="text-gray-600 truncate flex-1">{log.task_title}</span>
                      <span className={`px-1.5 py-0.5 rounded ${style.bg} ${style.text} font-medium`}>
                        {reason}
                      </span>
                    </div>
                  )
                })}
                {flaggedLogs.length > 3 && (
                  <button
                    onClick={() => setActivityView('flags')}
                    className="text-xs text-red-600 font-medium mt-1"
                  >
                    View all {flaggedLogs.length} flagged items →
                  </button>
                )}
              </div>
            </div>
          )}

          {/* ====== TIMELINE VIEW ====== */}
          {activityView === 'timeline' && (
            <div className="space-y-4">
              {Object.keys(logsByEmployee).length === 0 ? (
                <div className="bg-white rounded-xl p-8 text-center shadow-sm">
                  <div className="text-3xl mb-2">{'\u{1F4DD}'}</div>
                  <p className="text-gray-400">No activity logged yet</p>
                  <p className="text-xs text-gray-300 mt-1">Activity will appear here as employees start and complete tasks</p>
                </div>
              ) : (
                Object.entries(logsByEmployee).map(([empId, { name, logs }]) => {
                  const empStat = employeeStats[empId]
                  const isExpanded = expandedEmployee === empId || activityEmployee !== 'all'
                  const displayLogs = isExpanded ? logs : logs.slice(0, 5)

                  return (
                    <div key={empId} className="bg-white rounded-xl shadow-sm overflow-hidden">
                      {/* Employee header */}
                      <button
                        onClick={() => setExpandedEmployee(expandedEmployee === empId ? null : empId)}
                        className="w-full px-4 py-3 bg-gray-50 flex items-center gap-3 text-left"
                      >
                        <div className="w-8 h-8 bg-gradient-to-br from-blue-400 to-indigo-500 rounded-full flex items-center justify-center text-white font-bold text-sm">
                          {name.charAt(0)}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800">{name}</p>
                          <p className="text-xs text-gray-500">
                            {empStat?.completed || 0} completed
                            {empStat?.avgDuration ? ` · avg ${formatDuration(empStat.avgDuration)}` : ''}
                          </p>
                        </div>
                        {empStat?.flagged ? (
                          <span className="text-xs px-2 py-1 rounded-full bg-red-100 text-red-700 font-bold">
                            {'\u{1F6A8}'} {empStat.flagged}
                          </span>
                        ) : (
                          <span className="text-xs px-2 py-1 rounded-full bg-green-100 text-green-700 font-medium">
                            {'\u{2705}'}
                          </span>
                        )}
                        <span className="text-gray-400 text-xs">{isExpanded ? '\u{25B2}' : '\u{25BC}'}</span>
                      </button>

                      {/* Timeline entries */}
                      <div className="px-4 py-3">
                        {displayLogs.map((log, i) => {
                          const config = ACTION_CONFIG[log.action] || { label: log.action, icon: '\u{2022}', color: 'bg-gray-100 text-gray-600', dotColor: 'bg-gray-400' }
                          const { flag, reason } = getSpeedFlag(log, tasksMap, subtasksByTask)
                          const flagStyle = FLAG_STYLES[flag]
                          const isLast = i === displayLogs.length - 1

                          return (
                            <div key={log.id} className="flex gap-3">
                              {/* Time column */}
                              <div className="w-14 text-right flex-shrink-0 pt-0.5">
                                <span className="text-[11px] text-gray-400 leading-none">{formatTime(log.created_at)}</span>
                              </div>

                              {/* Timeline connector */}
                              <div className="flex flex-col items-center flex-shrink-0">
                                <div className={`w-2.5 h-2.5 rounded-full ${flag !== 'normal' ? (flag === 'suspicious' ? 'bg-red-500 ring-2 ring-red-200' : 'bg-amber-500 ring-2 ring-amber-200') : config.dotColor} mt-1.5`} />
                                {!isLast && <div className="w-0.5 flex-1 bg-gray-200 min-h-[20px]" />}
                              </div>

                              {/* Content */}
                              <div className={`flex-1 min-w-0 pb-3 ${isLast ? '' : ''}`}>
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-medium ${config.color}`}>
                                    {config.label}
                                  </span>
                                  {flag !== 'normal' && (
                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${flagStyle.bg} ${flagStyle.text}`}>
                                      {flagStyle.icon} {flagStyle.label}
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-gray-700 mt-0.5 truncate">{log.task_title}</p>
                                {log.subtask_title && (
                                  <p className="text-[10px] text-gray-400 truncate">Step: {log.subtask_title}</p>
                                )}
                                {log.duration_seconds != null && (
                                  <p className={`text-[10px] mt-0.5 ${flag === 'suspicious' ? 'text-red-600 font-bold' : flag === 'warning' ? 'text-amber-600 font-medium' : 'text-blue-600'}`}>
                                    {'\u{23F1}\u{FE0F}'} {formatDuration(log.duration_seconds)}
                                    {reason && <span className="text-gray-400 font-normal"> — {reason}</span>}
                                  </p>
                                )}
                              </div>

                              {/* Date (if multi-day view) */}
                              {activityDateFilter !== 'today' && (
                                <span className="text-[10px] text-gray-400 flex-shrink-0 pt-1">
                                  {formatDate(log.created_at)}
                                </span>
                              )}
                            </div>
                          )
                        })}

                        {/* Show more button */}
                        {!isExpanded && logs.length > 5 && (
                          <button
                            onClick={() => setExpandedEmployee(empId)}
                            className="w-full text-xs text-blue-600 font-medium py-2 hover:text-blue-700"
                          >
                            Show {logs.length - 5} more entries →
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })
              )}
            </div>
          )}

          {/* ====== FLAGS VIEW (detailed table) ====== */}
          {activityView === 'flags' && (
            <div className="space-y-4">
              {/* Summary stats */}
              <div className="grid grid-cols-3 gap-2">
                <div className="bg-white rounded-xl p-3 shadow-sm text-center">
                  <p className="text-xl font-bold text-red-600">{flaggedLogs.filter(f => f.flag === 'suspicious').length}</p>
                  <p className="text-[10px] text-gray-500">{'\u{1F6A8}'} Suspicious</p>
                </div>
                <div className="bg-white rounded-xl p-3 shadow-sm text-center">
                  <p className="text-xl font-bold text-amber-600">{flaggedLogs.filter(f => f.flag === 'warning').length}</p>
                  <p className="text-[10px] text-gray-500">{'\u{26A0}\u{FE0F}'} Fast</p>
                </div>
                <div className="bg-white rounded-xl p-3 shadow-sm text-center">
                  <p className="text-xl font-bold text-green-600">
                    {activityLogs.filter(l => l.action === 'task_completed').length - flaggedLogs.length}
                  </p>
                  <p className="text-[10px] text-gray-500">{'\u{2705}'} Normal</p>
                </div>
              </div>

              {/* Flagged items list */}
              {flaggedLogs.length === 0 ? (
                <div className="bg-white rounded-xl p-8 text-center shadow-sm">
                  <div className="text-3xl mb-2">{'\u{2705}'}</div>
                  <p className="text-gray-500 font-medium">No suspicious completions</p>
                  <p className="text-xs text-gray-400 mt-1">All task completions look normal for this period</p>
                </div>
              ) : (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Flagged Completions</h3>
                  {flaggedLogs.map(({ log, flag, reason }) => {
                    const style = FLAG_STYLES[flag]
                    const task = log.task_id ? tasksMap[log.task_id] : null
                    const subtasks = log.task_id ? (subtasksByTask[log.task_id] || []) : []

                    return (
                      <div key={log.id} className={`bg-white rounded-xl shadow-sm overflow-hidden border-l-4 ${flag === 'suspicious' ? 'border-red-500' : 'border-amber-400'}`}>
                        <div className="px-4 py-3">
                          <div className="flex items-start gap-3">
                            <span className="text-xl flex-shrink-0">{style.icon}</span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-sm font-bold text-gray-800">{(log.actor as any)?.full_name}</span>
                                <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${style.bg} ${style.text}`}>
                                  {style.label}
                                </span>
                              </div>
                              <p className="text-sm text-gray-700">{log.task_title}</p>

                              {/* Detail breakdown */}
                              <div className="mt-2 space-y-1 bg-gray-50 rounded-lg p-2.5">
                                <div className="flex justify-between text-xs">
                                  <span className="text-gray-500">Actual time</span>
                                  <span className={`font-bold ${flag === 'suspicious' ? 'text-red-600' : 'text-amber-600'}`}>
                                    {log.duration_seconds != null ? formatDuration(log.duration_seconds) : 'N/A'}
                                  </span>
                                </div>
                                {task?.estimated_minutes && (
                                  <div className="flex justify-between text-xs">
                                    <span className="text-gray-500">Expected time</span>
                                    <span className="text-gray-700">{task.estimated_minutes}m</span>
                                  </div>
                                )}
                                {subtasks.length > 0 && (
                                  <div className="flex justify-between text-xs">
                                    <span className="text-gray-500">Steps in task</span>
                                    <span className="text-gray-700">{subtasks.length} steps</span>
                                  </div>
                                )}
                                {subtasks.length > 0 && log.duration_seconds != null && (
                                  <div className="flex justify-between text-xs">
                                    <span className="text-gray-500">Time per step</span>
                                    <span className={`font-medium ${flag === 'suspicious' ? 'text-red-600' : 'text-amber-600'}`}>
                                      {formatDuration(Math.round(log.duration_seconds / subtasks.length))}
                                    </span>
                                  </div>
                                )}
                                <div className="flex justify-between text-xs">
                                  <span className="text-gray-500">Flag reason</span>
                                  <span className="text-gray-700">{reason}</span>
                                </div>
                              </div>
                            </div>
                            <div className="text-right flex-shrink-0">
                              <p className="text-[10px] text-gray-400">{formatTime(log.created_at)}</p>
                              <p className="text-[10px] text-gray-400">{formatDate(log.created_at)}</p>
                            </div>
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              {/* Tasks missing estimates */}
              {(() => {
                const missingEstimates = tasks.filter(t => t.is_active && !t.estimated_minutes)
                if (missingEstimates.length === 0) return null
                return (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-4">
                    <h3 className="text-xs font-bold text-amber-800 mb-2">
                      {'\u{26A0}\u{FE0F}'} {missingEstimates.length} tasks without time estimates
                    </h3>
                    <p className="text-xs text-amber-700 mb-2">
                      Set expected times in the Tasks tab to improve flag accuracy.
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {missingEstimates.slice(0, 5).map(t => (
                        <span key={t.id} className="text-[10px] px-2 py-0.5 bg-white rounded-full text-amber-700 border border-amber-200">
                          {t.title}
                        </span>
                      ))}
                      {missingEstimates.length > 5 && (
                        <span className="text-[10px] px-2 py-0.5 text-amber-600">+{missingEstimates.length - 5} more</span>
                      )}
                    </div>
                  </div>
                )
              })()}
            </div>
          )}
        </div>
      )}
    </AppShell>
  )
}
