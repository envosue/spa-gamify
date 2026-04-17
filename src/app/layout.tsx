import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Spa Gamify - Employee Rewards',
  description: 'Gamification tool to motivate spa employees with points, badges, and rewards',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  )
}
