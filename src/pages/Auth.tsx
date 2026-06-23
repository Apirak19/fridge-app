import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { Button, Card, Label, TextInput } from '../components/ui'

type Mode = 'signin' | 'signup' | 'magic'

export default function Auth() {
  const [mode, setMode] = useState<Mode>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    setMsg(null)
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
      } else if (mode === 'signup') {
        const { error } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { display_name: name || email.split('@')[0] } },
        })
        if (error) throw error
        setMsg('Account created. If email confirmation is on, check your inbox, then sign in.')
        setMode('signin')
      } else {
        const { error } = await supabase.auth.signInWithOtp({
          email,
          options: { emailRedirectTo: window.location.origin },
        })
        if (error) throw error
        setMsg('Magic link sent — check your email on this device.')
      }
    } catch (e: any) {
      setErr(e.message ?? 'Something went wrong')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-sm flex-col justify-center px-6 py-10">
      <div className="mb-6 text-center">
        <div className="text-5xl">🧊</div>
        <h1 className="mt-2 text-2xl font-bold">Fridge Tracker</h1>
        <p className="text-sm text-slate-500">Track food, cut waste, save money.</p>
      </div>

      <Card>
        <form onSubmit={submit} className="space-y-3">
          {mode === 'signup' && (
            <div>
              <Label>Display name</Label>
              <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" />
            </div>
          )}
          <div>
            <Label>Email</Label>
            <TextInput
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>
          {mode !== 'magic' && (
            <div>
              <Label>Password</Label>
              <TextInput
                type="password"
                required
                minLength={6}
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
          )}

          {err && <p className="text-sm text-red-600">{err}</p>}
          {msg && <p className="text-sm text-emerald-700">{msg}</p>}

          <Button type="submit" disabled={busy} className="w-full">
            {busy
              ? 'Please wait…'
              : mode === 'signin'
                ? 'Sign in'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Send magic link'}
          </Button>
        </form>

        <div className="mt-4 space-y-1 text-center text-sm text-slate-500">
          {mode === 'signin' && (
            <>
              <button className="text-brand" onClick={() => setMode('signup')}>
                Create an account
              </button>
              <span className="px-2">·</span>
              <button className="text-brand" onClick={() => setMode('magic')}>
                Email me a magic link
              </button>
            </>
          )}
          {mode !== 'signin' && (
            <button className="text-brand" onClick={() => setMode('signin')}>
              ← Back to sign in
            </button>
          )}
        </div>
      </Card>
    </div>
  )
}
