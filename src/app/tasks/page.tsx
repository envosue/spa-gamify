'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { Task, TaskCategory } from '@/types/database'
import { getCategoryIcon } from '@/lib/utils'

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([])
  const [categories, setCategories] = useState<TaskCategory[]>([])
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [showNoteFor, setShowNoteFor] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState('')
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const { data: cats } = await supabase
      .from('task_categories')
      .select('*')
      .order('name')
    setCategories(cats || [])

    const { data: taskList } = await supabase
      .from('tasks')
      .select('*, task_categories(*)')
      .eq('is_active', true)
      .order('points', { ascending: false })
    setTasks(taskList || [])
  }

  async function handleComplete(taskId: string) {
    setSubmitting(taskId)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { error } = await supabase.from('task_completions').insert({
      task_id: taskId,
      completed_by: user.id,
      note: note || null,
    })

    if (error) {
      alert('Error: ' + error.message)
    } else {
      setSuccessMsg('Task submitted for verification!')
      setShowNoteFor(null)
      setNote('')
      setTimeout(() => setSuccessMsg(''), 3000)
    }
    setSubmitting(null)
  }

  const filteredTasks = selectedCategory
    ? tasks.filter((t) => t.category_id === selectedCategory)
    : tasks

  return (
    <AppShell>
      <h1 className="text-xl font-bold text-gray-900 mb-1">Available Tasks</h1>
      <p className="text-sm text-gray-500 mb-4">Complete a task and a teammate will verify it</p>

      {successMsg && (
        <div className="bg-green-100 text-green-700 px-4 py-3 rounded-xl text-sm font-medium mb-4 animate-pulse">
          {'\u{2705}'} {successMsg}
        </div>
      )}

      {/* Category Filter */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-4">
        <button
          onClick={() => setSelectedCategory(null)}
          className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all ${
            !selectedCategory ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
          }`}
        >
          All
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => setSelectedCategory(cat.id)}
            className={`flex-shrink-0 px-4 py-2 rounded-full text-sm font-medium transition-all flex items-center gap-1 ${
              selectedCategory === cat.id ? 'bg-green-600 text-white shadow' : 'bg-white text-gray-600'
            }`}
          >
            <span>{getCategoryIcon(cat.icon)}</span>
            {cat.name}
          </button>
        ))}
      </div>

      {/* Task List */}
      <div className="space-y-3">
        {filteredTasks.map((task) => (
          <div key={task.id} className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {task.task_categories && (
                      <span
                        className="text-xs px-2 py-0.5 rounded-full font-medium"
                        style={{
                          backgroundColor: task.task_categories.color + '20',
                          color: task.task_categories.color,
                        }}
                      >
                        {getCategoryIcon(task.task_categories.icon)} {task.task_categories.name}
                      </span>
                    )}
                    {task.is_recurring && (
                      <span className="text-xs text-gray-400">{'\u{1F504}'} Recurring</span>
                    )}
                  </div>
                  <h3 className="font-semibold text-gray-800">{task.title}</h3>
                  {task.description && (
                    <p className="text-sm text-gray-500 mt-0.5">{task.description}</p>
                  )}
                </div>
                <div className="text-right flex-shrink-0">
                  <span className="text-lg font-bold text-green-600">+{task.points}</span>
                  <p className="text-xs text-gray-400">points</p>
                </div>
              </div>

              {showNoteFor === task.id ? (
                <div className="mt-3 space-y-2">
                  <input
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Optional: Add a note (e.g., client name)"
                    className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none"
                  />
                  <div className="flex gap-2">
                    <button
                      onClick={() => handleComplete(task.id)}
                      disabled={submitting === task.id}
                      className="flex-1 py-2 bg-green-600 text-white text-sm font-semibold rounded-lg hover:bg-green-700 disabled:opacity-50 transition-all"
                    >
                      {submitting === task.id ? 'Submitting...' : 'Submit'}
                    </button>
                    <button
                      onClick={() => { setShowNoteFor(null); setNote('') }}
                      className="px-4 py-2 bg-gray-100 text-gray-600 text-sm rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setShowNoteFor(task.id)}
                  className="mt-3 w-full py-2.5 bg-gradient-to-r from-green-500 to-emerald-600 text-white text-sm font-semibold rounded-xl hover:from-green-600 hover:to-emerald-700 transition-all shadow-sm"
                >
                  I Completed This {'\u{2705}'}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </AppShell>
  )
}
