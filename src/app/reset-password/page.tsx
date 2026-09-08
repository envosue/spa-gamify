'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase-browser'

export default function ResetPasswordPage() {
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [message, setMessage] = useState('')
  const [done, setDone] = useState(false)
  const [hasSession, setHasSession] = useState(false)
  const [expired, setExpired] = useState(false)

  const supabase = createClient()

  useEffect(() => {
    // Check for error in hash (e.g., otp_expired)
    const hash = window.location.hash
    if (hash.includes('error=') || hash.includes('otp_expired')) {
      setExpired(true)
      setLoading(false)
      return
    }

    // Listen for auth state changes — Supabase client SDK
    // automatically picks up recovery tokens from the URL hash
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
          if (session) {
            setHasSession(true)
            setLoading(false)
          }
        }
      }
    )

    // Also check if there's already a session (e.g., came via server callback)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        setHasSession(true)
      }
      setLoading(false)
    })

    return () => subscription.unsubscribe()
  }, [])

  async function handleReset(e: React.FormEvent) {
    e.preventDefault()
    if (password !== confirmPassword) {
      setMessage('Passwords do not match')
      return
    }
    if (password.length < 6) {
      setMessage('Password must be at least 6 characters')
      return
    }

    setSubmitting(true)
    setMessage('')

    const { error } = await supabase.auth.updateUser({ password })

    if (error) {
      setMessage(error.message)
    } else {
      setDone(true)
      setMessage('Password updated successfully!')
    }
    setSubmitting(false)
  }

  async function handleResendReset() {
    const email = window.prompt('Enter your email address:')
    if (!email) return

    setSubmitting(true)
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    })
    if (error) {
      alert(error.message)
    } else {
      alert('New reset link sent! Check your email and click the link within 1 hour.')
    }
    setSubmitting(false)
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-green-50 via-emerald-50 to-teal-50 px-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-6xl mb-4">{'\u{1F510}'}</div>
          <h1 className="text-3xl font-bold text-gray-900">Set New Password</h1>
          <p className="text-gray-500 mt-2">Choose a new password for your account</p>
        </div>

        <div className="bg-white rounded-2xl shadow-xl p-8">
          {loading ? (
            <div className="text-center py-8">
              <div className="animate-spin w-8 h-8 border-4 border-green-500 border-t-transparent rounded-full mx-auto mb-4" />
              <p className="text-gray-500 text-sm">Verifying reset link...</p>
            </div>
          ) : expired ? (
            <div className="text-center space-y-4">
              <div className="text-4xl">{'\u{23F0}'}</div>
              <p className="text-red-600 font-medium">Reset link has expired</p>
              <p className="text-sm text-gray-500">
                Password reset links are valid for 1 hour. Request a new one below.
              </p>
              <button
                onClick={handleResendReset}
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-600 hover:to-emerald-700 transition-all disabled:opacity-50 shadow-lg shadow-green-200"
              >
                {submitting ? 'Sending...' : 'Send New Reset Link'}
              </button>
              <a
                href="/login"
                className="block text-sm text-gray-500 hover:text-gray-700 transition-all"
              >
                Back to Sign In
              </a>
            </div>
          ) : !hasSession ? (
            <div className="text-center space-y-4">
              <div className="text-4xl">{'\u{26A0}\u{FE0F}'}</div>
              <p className="text-yellow-600 font-medium">Session not found</p>
              <p className="text-sm text-gray-500">
                The reset link may have been used already or opened in a different browser. Request a new one.
              </p>
              <button
                onClick={handleResendReset}
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-600 hover:to-emerald-700 transition-all disabled:opacity-50 shadow-lg shadow-green-200"
              >
                {submitting ? 'Sending...' : 'Send New Reset Link'}
              </button>
              <a
                href="/login"
                className="block text-sm text-gray-500 hover:text-gray-700 transition-all"
              >
                Back to Sign In
              </a>
            </div>
          ) : done ? (
            <div className="text-center space-y-4">
              <div className="text-4xl">{'\u{2705}'}</div>
              <p className="text-green-600 font-medium">{message}</p>
              <a
                href="/dashboard"
                className="block w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-600 hover:to-emerald-700 transition-all text-center shadow-lg shadow-green-200"
              >
                Go to Dashboard
              </a>
            </div>
          ) : (
            <form onSubmit={handleReset} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  New Password
                </label>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none transition-all"
                  placeholder="Min 6 characters"
                  minLength={6}
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Confirm Password
                </label>
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-gray-200 focus:ring-2 focus:ring-green-500 focus:border-transparent outline-none transition-all"
                  placeholder="Re-enter password"
                  minLength={6}
                  required
                />
              </div>

              {message && (
                <p className="text-sm text-red-500">{message}</p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-gradient-to-r from-green-500 to-emerald-600 text-white font-semibold rounded-xl hover:from-green-600 hover:to-emerald-700 transition-all disabled:opacity-50 shadow-lg shadow-green-200"
              >
                {submitting ? 'Updating...' : 'Update Password'}
              </button>

              <a
                href="/login"
                className="block text-center text-sm text-gray-500 hover:text-gray-700 transition-all"
              >
                Back to Sign In
              </a>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
