'use client'

import { Suspense, useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter, useSearchParams } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { Profile } from '@/types/database'
import { getBadgeEmoji } from '@/lib/utils'

function ProfileContent() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [fullName, setFullName] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [needsNameFix, setNeedsNameFix] = useState(false)
  const supabase = createClient()
  const router = useRouter()
  const searchParams = useSearchParams()

  useEffect(() => {
    loadProfile()
    if (searchParams.get('fix') === 'name') {
      setNeedsNameFix(true)
    }
  }, [])

  async function loadProfile() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .single()

    if (data) {
      setProfile(data)
      setFullName(data.full_name.includes('@') ? '' : data.full_name)
      if (data.full_name.includes('@')) {
        setNeedsNameFix(true)
      }
    }
  }

  async function handleSave() {
    if (!profile || !fullName.trim()) return
    setSaving(true)

    const { error } = await supabase
      .from('profiles')
      .update({ full_name: fullName.trim() })
      .eq('id', profile.id)

    if (error) {
      alert('Error: ' + error.message)
    } else {
      setSaved(true)
      setNeedsNameFix(false)
      setProfile({ ...profile, full_name: fullName.trim() })
      setTimeout(() => setSaved(false), 3000)
    }
    setSaving(false)
  }

  if (!profile) {
    return (
      <AppShell>
        <div className="animate-pulse space-y-4">
          <div className="h-32 bg-white/50 rounded-2xl" />
        </div>
      </AppShell>
    )
  }

  return (
    <AppShell>
      <h1 className="text-xl font-bold text-gray-900 mb-1">Your Profile</h1>
      <p className="text-sm text-gray-500 mb-6">Manage your account settings</p>

      {needsNameFix && (
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4 mb-6">
          <p className="text-sm font-medium text-yellow-800">
            {'\u{1F44B}'} Welcome! Please set your display name so your teammates can see who you are.
          </p>
        </div>
      )}

      {saved && (
        <div className="bg-green-100 text-green-700 px-4 py-3 rounded-xl text-sm font-medium mb-4">
          {'\u{2705}'} Profile updated!
        </div>
      )}

      {/* Profile Card */}
      <div className="bg-white rounded-xl shadow-sm p-6 mb-6">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-16 h-16 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center text-white text-2xl font-bold">
            {(fullName || profile.full_name).charAt(0).toUpperCase()}
          </div>
          <div>
            <p className="font-semibold text-gray-800 text-lg">
              {profile.full_name.includes('@') ? 'Set your name below' : profile.full_name}
            </p>
            <p className="text-sm text-gray-400">
              {getBadgeEmoji(profile.badge_tier)}{' '}
              {profile.badge_tier === 'none' ? 'Newbie' : profile.badge_tier.charAt(0).toUpperCase() + profile.badge_tier.slice(1)}
              {' '}&middot; {profile.total_points} points
            </p>
          </div>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Display Name
            </label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none transition-all"
              placeholder="Your full name"
            />
            <p className="text-xs text-gray-400 mt-1">This is how you appear on the leaderboard and in task verifications</p>
          </div>

          <button
            onClick={handleSave}
            disabled={saving || !fullName.trim()}
            className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-600 hover:to-emerald-700 transition-all disabled:opacity-50 shadow-lg shadow-green-200"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="bg-white rounded-xl shadow-sm p-4">
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Your Stats</h2>
        <div className="grid grid-cols-3 gap-3">
          <div className="text-center">
            <p className="text-xl font-bold text-green-600">{profile.total_points}</p>
            <p className="text-xs text-gray-400">Points</p>
          </div>
          <div className="text-center">
            <p className="text-xl">{getBadgeEmoji(profile.badge_tier)}</p>
            <p className="text-xs text-gray-400 capitalize">{profile.badge_tier === 'none' ? 'Newbie' : profile.badge_tier}</p>
          </div>
          <div className="text-center">
            <p className="text-xl font-bold text-blue-600">{profile.current_streak}</p>
            <p className="text-xs text-gray-400">Streak</p>
          </div>
        </div>
      </div>
    </AppShell>
  )
}

export default function ProfilePage() {
  return (
    <Suspense fallback={
      <AppShell>
        <div className="animate-pulse space-y-4">
          <div className="h-32 bg-white/50 rounded-2xl" />
        </div>
      </AppShell>
    }>
      <ProfileContent />
    </Suspense>
  )
}
