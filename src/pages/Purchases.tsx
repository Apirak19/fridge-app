import { useEffect, useState } from 'react'
import { fetchProfile, fetchPurchases } from '../lib/data'
import { supabase } from '../lib/supabase'
import type { Purchase } from '../lib/types'
import { formatDate, formatMoney, monthKey, todayISO } from '../lib/format'
import { Button, Card, EmptyState, Label, PageHeader, Spinner, Stat, TextInput } from '../components/ui'

export default function Purchases() {
  const [rows, setRows] = useState<Purchase[]>([])
  const [currency, setCurrency] = useState('THB')
  const [loading, setLoading] = useState(true)
  const [showAdd, setShowAdd] = useState(false)

  const [itemName, setItemName] = useState('')
  const [price, setPrice] = useState('')
  const [store, setStore] = useState('')
  const [date, setDate] = useState(todayISO())
  const [busy, setBusy] = useState(false)

  async function load() {
    setLoading(true)
    const [p, profile] = await Promise.all([fetchPurchases(), fetchProfile()])
    setRows(p)
    if (profile?.currency) setCurrency(profile.currency)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const thisMonth = monthKey(todayISO())
  const monthTotal = rows
    .filter((r) => monthKey(r.purchase_date) === thisMonth)
    .reduce((s, r) => s + Number(r.total_price ?? 0), 0)
  const allTotal = rows.reduce((s, r) => s + Number(r.total_price ?? 0), 0)

  async function add(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    try {
      await supabase.from('purchases').insert({
        item_name: itemName,
        total_price: price ? Number(price) : null,
        unit_price: price ? Number(price) : null,
        store: store || null,
        purchase_date: date,
        currency,
      })
      setItemName('')
      setPrice('')
      setStore('')
      setShowAdd(false)
      await load()
    } finally {
      setBusy(false)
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
      <PageHeader
        title="Spending"
        subtitle="What your groceries cost"
        action={<Button onClick={() => setShowAdd((s) => !s)}>{showAdd ? 'Close' : '+ Buy'}</Button>}
      />

      <div className="mb-4 flex gap-3">
        <Stat label="This month" value={formatMoney(monthTotal, currency)} />
        <Stat label="All time" value={formatMoney(allTotal, currency)} />
      </div>

      {showAdd && (
        <Card className="mb-4">
          <form onSubmit={add} className="space-y-3">
            <div>
              <Label>Item</Label>
              <TextInput required value={itemName} onChange={(e) => setItemName(e.target.value)} placeholder="e.g. Eggs" />
            </div>
            <div className="flex gap-3">
              <div className="flex-1">
                <Label>Price</Label>
                <TextInput type="number" step="any" min="0" value={price} onChange={(e) => setPrice(e.target.value)} />
              </div>
              <div className="flex-1">
                <Label>Store</Label>
                <TextInput value={store} onChange={(e) => setStore(e.target.value)} />
              </div>
            </div>
            <div>
              <Label>Date</Label>
              <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? 'Saving…' : 'Add purchase'}
            </Button>
          </form>
        </Card>
      )}

      {rows.length === 0 ? (
        <EmptyState emoji="💸" title="No purchases logged" hint="Record what you buy to see where your grocery money goes." />
      ) : (
        <ul className="space-y-2">
          {rows.map((r) => (
            <li key={r.id}>
              <Card className="flex items-center justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.item_name}</p>
                  <p className="text-sm text-slate-500">
                    {formatDate(r.purchase_date)}
                    {r.store ? ` · ${r.store}` : ''}
                  </p>
                </div>
                <span className="font-semibold">{formatMoney(r.total_price, r.currency || currency)}</span>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
