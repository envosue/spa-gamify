'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'

const navItems = [
  { href: '/dashboard', label: 'Home', icon: '\u{1F3E0}' },
  { href: '/daily', label: 'Daily', icon: '\u{1F4CB}' },
  { href: '/tasks', label: 'Tasks', icon: '\u{2705}' },
  { href: '/verify', label: 'Verify', icon: '\u{1F50D}' },
  { href: '/leaderboard', label: 'Ranks', icon: '\u{1F3C6}' },
]

export default function BottomNav() {
  const pathname = usePathname()

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 z-50">
      <div className="max-w-lg mx-auto flex justify-around">
        {navItems.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex flex-col items-center py-2 px-3 text-xs transition-all ${
                isActive
                  ? 'text-green-600 font-semibold'
                  : 'text-gray-400 hover:text-gray-600'
              }`}
            >
              <span className="text-xl mb-0.5">{item.icon}</span>
              <span>{item.label}</span>
              {isActive && (
                <div className="w-1 h-1 bg-green-500 rounded-full mt-0.5" />
              )}
            </Link>
          )
        })}
      </div>
    </nav>
  )
}
