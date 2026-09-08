export type Profile = {
  id: string
  full_name: string
  avatar_url: string | null
  role: 'employee' | 'admin'
  total_points: number
  monthly_points: number
  all_time_points: number
  current_streak: number
  badge_tier: 'none' | 'bronze' | 'silver' | 'gold' | 'platinum'
  created_at: string
}

export type MonthlyLeaderboard = {
  id: string
  year: number
  month: number
  profile_id: string
  full_name: string
  points_earned: number
  tasks_completed: number
  tasks_verified: number
  rank: number | null
  badge_tier: string | null
  created_at: string
}

export type TaskCategory = {
  id: string
  name: string
  icon: string
  color: string
  created_at: string
}

export type Task = {
  id: string
  title: string
  description: string | null
  category_id: string | null
  points: number
  is_active: boolean
  is_recurring: boolean
  estimated_minutes: number | null
  created_at: string
  task_categories?: TaskCategory
}

export type TaskCompletion = {
  id: string
  task_id: string
  completed_by: string
  verified_by: string | null
  status: 'pending' | 'verified' | 'rejected'
  note: string | null
  points_awarded: number
  completed_at: string
  verified_at: string | null
  tasks?: Task
  completer?: Profile
  verifier?: Profile
}

export type Reward = {
  id: string
  title: string
  description: string | null
  points_cost: number
  icon: string
  is_active: boolean
  quantity_available: number | null
  created_at: string
}

export type Redemption = {
  id: string
  reward_id: string
  redeemed_by: string
  points_spent: number
  status: 'pending' | 'fulfilled' | 'cancelled'
  redeemed_at: string
  fulfilled_at: string | null
  rewards?: Reward
}

export type Badge = {
  id: string
  name: string
  description: string | null
  tier: 'bronze' | 'silver' | 'gold' | 'platinum'
  points_required: number
  icon: string
  created_at: string
}

export type ScheduledTask = {
  id: string
  task_id: string
  recurrence: 'daily' | 'weekdays' | 'weekends' | 'weekly' | 'monthly'
  days_of_week: string | null
  time_slot: 'morning' | 'midday' | 'evening' | 'anytime' | null
  is_active: boolean
  created_at: string
  tasks?: Task
}

export type TaskSubtask = {
  id: string
  task_id: string
  title: string
  sort_order: number
  is_active: boolean
  created_at: string
}

export type DailySubtaskCompletion = {
  id: string
  daily_instance_id: string
  subtask_id: string
  completed_by: string | null
  completed_at: string
}

export type DailyTaskInstance = {
  id: string
  scheduled_task_id: string
  task_id: string
  task_date: string
  time_slot: 'morning' | 'midday' | 'evening' | 'anytime' | null
  completed_by: string | null
  verified_by: string | null
  status: 'open' | 'claimed' | 'pending_verification' | 'verified' | 'missed'
  note: string | null
  points_awarded: number
  started_at: string | null
  completed_at: string | null
  verified_at: string | null
  created_at: string
  tasks?: Task
  completer?: Profile
  verifier?: Profile
}

export type ActivityLog = {
  id: string
  actor_id: string | null
  action: 'task_started' | 'task_completed' | 'task_verified' | 'subtask_completed' | 'subtask_uncompleted' | 'bonus_submitted' | 'bonus_verified'
  daily_instance_id: string | null
  task_id: string | null
  subtask_id: string | null
  task_title: string | null
  subtask_title: string | null
  time_slot: string | null
  duration_seconds: number | null
  metadata: Record<string, any>
  created_at: string
  actor?: Profile
}
