import { useState } from 'react'
import { Navigate, useLocation } from 'react-router'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/button'
import { usePageMeta } from '@/lib/seo'
import { getSupabase } from '@/lib/supabase'
import { errorText, useSession } from './session'
import { Field, inputClass, Notice } from './ui'

export function LoginPage() {
  const session = useSession()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [mode, setMode] = useState<'login' | 'forgot'>('login')
  const [sent, setSent] = useState(false)
  usePageMeta('Admin sign in')

  if (session) return <Navigate to={(location.state as { from?: string } | null)?.from ?? '/admin'} replace />

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError(null)
    const sb = getSupabase()
    if (mode === 'login') {
      const { error: err } = await sb.auth.signInWithPassword({ email: email.trim(), password })
      if (err) setError(/invalid/i.test(err.message) ? 'Wrong email or password.' : errorText(err))
    } else {
      const { error: err } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/admin/reset-password` })
      if (err) setError(errorText(err))
      else setSent(true)
    }
    setBusy(false)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ivory p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-lg border border-line bg-paper p-6 shadow-sm">
        <Logo className="mx-auto w-48" />
        <h1 className="text-center font-sans text-lg font-semibold">{mode === 'login' ? 'Shop admin' : 'Reset your password'}</h1>
        <Field label="Email">
          <input type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} className={inputClass} />
        </Field>
        {mode === 'login' && (
          <Field label="Password">
            <input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
          </Field>
        )}
        {error && <Notice kind="error">{error}</Notice>}
        {sent && <Notice kind="success">If this email has an admin account, a reset link is on its way. Check your inbox.</Notice>}
        <Button type="submit" size="xl" className="w-full" disabled={busy}>
          {busy ? 'Please wait…' : mode === 'login' ? 'Sign in' : 'Send reset link'}
        </Button>
        <button type="button" onClick={() => {
            setError(null)
            setMode(mode === 'login' ? 'forgot' : 'login')
          }} className="block w-full text-center text-sm text-brand underline underline-offset-4">
          {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
        </button>
      </form>
    </div>
  )
}

/** Landing page for the password-reset email link. */
export function ResetPasswordPage() {
  const session = useSession()
  const [password, setPassword] = useState('')
  const [done, setDone] = useState(false)
  const [error, setError] = useState<string | null>(null)
  usePageMeta('Set a new password')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (password.length < 8) return setError('Use at least 8 characters.')
    const { error: err } = await getSupabase().auth.updateUser({ password })
    if (err) setError(errorText(err))
    else setDone(true)
  }

  return (
    <div className="flex min-h-dvh items-center justify-center bg-ivory p-4">
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-lg border border-line bg-paper p-6 shadow-sm">
        <Logo className="mx-auto w-48" />
        <h1 className="text-center font-sans text-lg font-semibold">Set a new password</h1>
        {session === null ? (
          <Notice kind="error">This reset link has expired. Please ask for a new one from the sign-in page.</Notice>
        ) : done ? (
          <>
            <Notice kind="success">Password changed.</Notice>
            <Button asChild size="xl" className="w-full">
              <a href="/admin">Go to admin</a>
            </Button>
          </>
        ) : (
          <>
            <Field label="New password" hint="At least 8 characters.">
              <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
            </Field>
            {error && <Notice kind="error">{error}</Notice>}
            <Button type="submit" size="xl" className="w-full">
              Save password
            </Button>
          </>
        )}
      </form>
    </div>
  )
}
