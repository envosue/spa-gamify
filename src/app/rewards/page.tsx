'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import AppShell from '@/components/AppShell'
import { Profile, Reward, Redemption } from '@/types/database'
import { getRewardIcon, timeAgo } from '@/lib/utils'

export default function RewardsPage() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [rewards, setRewards] = useState<Reward[]>([])
  const [myRedemptions, setMyRedemptions] = useState<Redemption[]>([])
  const [redeeming, setRedeeming] = useState<string | null>(null)
  const [successMsg, setSuccessMsg] = useState('')
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) { router.push('/login'); return }

    const { data: prof } = await supabase.from('profiles').select('*').eq('id', user.id).single()
    setProfile(prof)

    const { data: rw } = await supabase.from('rewards').select('*').eq('is_active', true).order('points_cost')
    setRewards(rw || [])

    const { data: rd } = await supabase
      .from('redemptions')
      .select('*, rewards(*)')
      .eq('redeemed_by', user.id)
      .order('redeemed_at', { ascending: false })
      .limit(10)
    setMyRedemptions(rd || [])
  }

  async function handleRedeem(reward: Reward) {
    if (!profile || profile.total_points < reward.points_cost) return

    const confirmed = window.confirm(
      `Redeem "${reward.title}" for ${reward.points_cost} points?`
    )
    if (!confirmed) return

    setRedeeming(reward.id)

    // Insert redemption
    const { error: redeemError } = await supabase.from('redemptions').insert({
      reward_id: reward.id,
      redeemed_by: profile.id,
      points_spent: reward.points_cost,
    })

    if (redeemError) {
      alert('Error: ' + redeemError.message)
      setRedeeming(null)
      return
    }

    // Deduct points
    const { error: updateError } = await supabase
      .from('profiles')
      .update({ total_points: profile.total_points - reward.points_cost })
      .eq('id', profile.id)

    if (updateError) {
      alert('Error deducting points: ' + updateError.message)
    } else {
      setSuccessMsg(`You redeemed "${reward.title}"!`)
      setTimeout(() => setSuccessMsg(''), 3000)
      loadData() // Refresh
    }
    setRedeeming(null)
  }

  return (
    <AppShell>
      <h1 className="text-xl font-bold text-gray-900 mb-1">Rewards Shop</h1>
      <p className="text-sm text-gray-500 mb-2">Spend your hard-earned points!</p>

      {profile && (
        <div className="bg-gradient-to-r from-green-500 to-emerald-600 rounded-xl p-4 text-white mb-6">
          <p className="text-sm text-green-100">Your Balance</p>
          <p className="text-3xl font-bold">{profile.total_points} points</p>
        </div>
      )}

      {successMsg && (
        <div className="bg-green-100 text-green-700 px-4 py-3 rounded-xl text-sm font-medium mb-4">
          {'\u{1F389}'} {successMsg}
        </div>
      )}

      {/* Available Rewards */}
      <div className="grid grid-cols-1 gap-3 mb-8">
        {rewards.map((reward) => {
          const canAfford = profile && profile.total_points >= reward.points_cost
          return (
            <div key={reward.id} className="bg-white rounded-xl shadow-sm p-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 bg-gradient-to-br from-purple-100 to-pink-100 rounded-xl flex items-center justify-center text-2xl">
                  {getRewardIcon(reward.icon)}
                </div>
                <div className="flex-1">
                  <h3 className="font-semibold text-gray-800">{reward.title}</h3>
                  {reward.description && (
                    <p className="text-xs text-gray-500">{reward.description}</p>
                  )}
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-purple-600">{reward.points_cost}</p>
                  <p className="text-xs text-gray-400">points</p>
                </div>
              </div>
              <button
                onClick={() => handleRedeem(reward)}
                disabled={!canAfford || redeeming === reward.id}
                className={`mt-3 w-full py-2.5 text-sm font-semibold rounded-xl transition-all ${
                  canAfford
                    ? 'bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:from-purple-600 hover:to-pink-600 shadow-sm'
                    : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
              >
                {redeeming === reward.id
                  ? 'Redeeming...'
                  : canAfford
                  ? 'Redeem'
                  : `Need ${reward.points_cost - (profile?.total_points || 0)} more points`}
              </button>
            </div>
          )
        })}
      </div>

      {/* My Redemptions */}
      {myRedemptions.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">Your Redemptions</h2>
          <div className="space-y-2">
            {myRedemptions.map((r) => (
              <div key={r.id} className="bg-white rounded-xl px-4 py-3 shadow-sm flex items-center gap-3">
                <span className="text-lg">{getRewardIcon(r.rewards?.icon || 'gift')}</span>
                <div className="flex-1">
                  <p className="text-sm font-medium text-gray-800">{r.rewards?.title}</p>
                  <p className="text-xs text-gray-400">{timeAgo(r.redeemed_at)}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                  r.status === 'fulfilled' ? 'bg-green-100 text-green-700' :
                  r.status === 'cancelled' ? 'bg-red-100 text-red-700' :
                  'bg-yellow-100 text-yellow-700'
                }`}>
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </AppShell>
  )
}
