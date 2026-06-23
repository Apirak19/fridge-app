import { useEffect, useState } from 'react'
import { fetchProfile, fetchWaste } from '../lib/data'
import { supabase } from '../lib/supabase'
import type { WasteLogEntry } from '../lib/types'
import { formatDate, formatMoney, monthKey, todayISO } from '../lib/format'
import { Card, EmptyState, PageHeader, Spinner, Stat } from '../components/ui'

export default function WasteLog() {
  const [rows, setRows] = useState<WasteLogEntry[]>([])
  const [currency, setCurrency] = useState('THB')
  const [loading, setLoading] = useState(true)

  async function load() {
    setLoading(true)
    const [w, profile] = await Promise.all([fetchWaste(), fetchProfile()])
    setRows(w)
    if (profile?.currency) setCurrency(profile.currency)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const thisMonth = monthKey(todayISO())
  const monthRows = rows.filter((r) => monthKey(r.wasted_at) === thisMonth)
  const monthCost = monthRows.reduce((s, r) => s + Number(r.estimated_cost ?? 0), 0)

  async function remove(id: string) {
    await supabase.from('waste_log').delete().eq('id', id)
    await load()
  }

  if (loading)
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-8 w-8" />
      </div>
    )

  return (
    <div>
      <PageHeader title="Waste log" subtitle="Food thrown away = money lost" />

      <div className="mb-4 flex gap-3">
        <Stat label="Wasted this month" value={formatMoney(monthCost, currency)} tone={monthCost > 0 ? 'bad' : 'good'} />
        <Stat label="Items this month" value={String(monthRows.length)} />
      </div>

      {rows.length === 0 ? (
        <EmptyState
          emoji="🗑️"
          title="Nothing wasted yet"
          hint="When you toss something from your fridge, it shows up here with its cost."
        />
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Card className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.item_name}</p>
                  <p className="text-sm text-slate-500">
                    {Number(r.quantity)} {r.unit} · {r.reason} · {formatDate(r.wasted_at)}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-semibold text-red-600">{formatMoney(r.estimated_cost, currency)}</span>
                  <button onClick={() => remove(r.id)} aria-label="Delete" className="text-slate-400 hover:text-red-600">
                    ✕
                  </button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
