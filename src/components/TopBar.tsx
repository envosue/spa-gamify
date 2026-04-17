'use client'

import Link from 'next/link'
import { createClient } from '@/lib/supabase-browser'
import { useRouter } from 'next/navigation'
import { Profile } from '@/types/database'
import { getBadgeEmoji } from '@/lib/utils'

export default function TopBar({ profile }: { profile: Profile | null }) {
  const supabase = createClient()
  const router = useRouter()

  async function handleSignOut() {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <header className="sticky top-0 z-40 glass">
      <div className="max-w-lg mx-auto flex items-center justify-between px-4 py-3">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="text-2xl">{'\u{1F9D6}\u{200D}\u{2640}\u{FE0F}'}</span>
          <span className="font-bold text-lg text-gray-900">Spa Gamify</span>
        </Link>
        <div className="flex items-center gap-3">
          {profile && (
            <>
              <Link
                href="/profile"
                className="flex items-center gap-1.5 text-sm font-semibold text-green-600 hover:text-green-700 transition-colors"
              >
                <span className="w-6 h-6 bg-gradient-to-br from-green-400 to-emerald-500 rounded-full flex items-center justify-center text-white text-[10px] font-bold">
                  {profile.full_name.charAt(0).toUpperCase()}
                </span>
                {profile.monthly_points || 0} pts {getBadgeEmoji(profile.badge_tier)}
              </Link>
              {profile.role === 'admin' && (
                <Link
                  href="/admin"
                  className="text-xs bg-purple-100 text-purple-700 px-2 py-1 rounded-full font-medium"
                >
                  Admin
                </Link>
              )}
            </>
          )}
          <button
            onClick={handleSignOut}
            className="text-xs text-gray-400 hover:text-red-500 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </div>
    </header>
  )
}
