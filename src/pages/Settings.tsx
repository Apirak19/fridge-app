import { useEffect, useState } from 'react'
import { useAuth } from '../lib/auth'
import { supabase } from '../lib/supabase'
import { fetchProfile } from '../lib/data'
import { disablePush, enablePush, isPushEnabled, pushSupported } from '../lib/push'
import { Button, Card, Label, PageHeader, Select, Spinner, TextInput } from '../components/ui'

const CURRENCIES = ['THB', 'USD', 'EUR', 'GBP', 'JPY', 'SGD', 'AUD']

export default function Settings() {
  const { user, signOut } = useAuth()
  const [displayName, setDisplayName] = useState('')
  const [currency, setCurrency] = useState('THB')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [savedMsg, setSavedMsg] = useState<string | null>(null)

  const [pushOn, setPushOn] = useState(false)
  const [pushBusy, setPushBusy] = useState(false)
  const [pushMsg, setPushMsg] = useState<string | null>(null)

  useEffect(() => {
    ;(async () => {
      const p = await fetchProfile()
      if (p) {
        setDisplayName(p.display_name ?? '')
        setCurrency(p.currency)
      }
      setPushOn(await isPushEnabled())
      setLoading(false)
    })()
  }, [])

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    setSavedMsg(null)
    try {
      await supabase
        .from('profiles')
        .update({ display_name: displayName || null, currency })
        .eq('id', user!.id)
      setSavedMsg('Saved.')
    } finally {
      setSaving(false)
    }
  }

  async function togglePush() {
    setPushBusy(true)
    setPushMsg(null)
    try {
      if (pushOn) {
        await disablePush()
        setPushOn(false)
      } else {
        const res = await enablePush()
        if (res.ok) setPushOn(true)
        else setPushMsg(res.reason ?? 'Could not enable notifications.')
      }
    } finally {
      setPushBusy(false)
    }
  }

  if (loading)
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-8 w-8" />
      </div>
    )

  return (
    <div>
      <PageHeader title="Settings" />

      <Card className="mb-4">
        <form onSubmit={saveProfile} className="space-y-3">
          <div>
            <Label>Signed in as</Label>
            <p className="text-sm text-slate-600">{user?.email}</p>
          </div>
          <div>
            <Label>Display name</Label>
            <TextInput value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
          </div>
          <div>
            <Label>Currency</Label>
            <Select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </Select>
          </div>
          {savedMsg && <p className="text-sm text-emerald-700">{savedMsg}</p>}
          <Button type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </form>
      </Card>

      <Card className="mb-4">
        <h2 className="font-semibold">Expiry reminders</h2>
        <p className="mt-1 text-sm text-slate-500">Get a push notification when items are about to expire.</p>
        {!pushSupported() ? (
          <p className="mt-2 text-sm text-amber-700">Not supported on this browser/device.</p>
        ) : (
          <Button variant={pushOn ? 'secondary' : 'primary'} className="mt-3" disabled={pushBusy} onClick={togglePush}>
            {pushBusy ? 'Please wait…' : pushOn ? 'Turn off notifications' : 'Turn on notifications'}
          </Button>
        )}
        {pushMsg && <p className="mt-2 text-sm text-red-600">{pushMsg}</p>}
      </Card>

      <Button variant="danger" className="w-full" onClick={signOut}>
        Sign out
      </Button>
    </div>
  )
}
