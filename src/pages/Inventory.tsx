import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchCategories, fetchInventory, latestPriceFor } from '../lib/data'
import { supabase } from '../lib/supabase'
import type { Category, InventoryItem } from '../lib/types'
import { daysUntil } from '../lib/format'
import { daysLeftLabel, expiryStatus, statusStyles } from '../lib/expiry'
import { Button, Card, EmptyState, PageHeader, Spinner, Stat } from '../components/ui'

export default function Inventory() {
  const [items, setItems] = useState<InventoryItem[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busyId, setBusyId] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    try {
      const [inv, cats] = await Promise.all([fetchInventory(), fetchCategories()])
      setItems(inv)
      setCategories(cats)
      setError(null)
    } catch (e: any) {
      setError(e.message ?? 'Could not load your fridge.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const iconFor = (name: string | null) => categories.find((c) => c.name === name)?.icon ?? '📦'

  async function consume(item: InventoryItem) {
    setBusyId(item.id)
    const next = Number(item.quantity) - 1
    try {
      if (next > 0) {
        await supabase.from('inventory_items').update({ quantity: next }).eq('id', item.id)
      } else {
        await supabase.from('inventory_items').delete().eq('id', item.id)
      }
      await load()
    } finally {
      setBusyId(null)
    }
  }

  async function toss(item: InventoryItem) {
    if (!confirm(`Throw out ${item.name}?`)) return
    setBusyId(item.id)
    try {
      const unitPrice = await latestPriceFor(item.name)
      const estimated_cost = unitPrice != null ? unitPrice * Number(item.quantity) : null
      await supabase.from('waste_log').insert({
        item_name: item.name,
        quantity: item.quantity,
        unit: item.unit,
        estimated_cost,
        reason: 'expired',
        inventory_item_id: item.id,
      })
      await supabase.from('inventory_items').delete().eq('id', item.id)
      await load()
    } finally {
      setBusyId(null)
    }
  }

  const expiringSoon = items.filter((i) => {
    const d = daysUntil(i.expiry_date)
    return d != null && d >= 0 && d <= 3
  }).length
  const expired = items.filter((i) => {
    const d = daysUntil(i.expiry_date)
    return d != null && d < 0
  }).length

  if (loading)
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-8 w-8" />
      </div>
    )

  return (
    <div>
      <PageHeader
        title="My Fridge"
        subtitle={`${items.length} item${items.length === 1 ? '' : 's'}`}
        action={
          <Link to="/add">
            <Button>+ Add</Button>
          </Link>
        }
      />
      {error && <p className="mb-3 text-sm text-red-600">{error}</p>}

      <div className="mb-4 flex gap-3">
        <Stat label="Items" value={String(items.length)} />
        <Stat label="Use soon" value={String(expiringSoon)} tone={expiringSoon ? 'bad' : 'default'} />
        <Stat label="Expired" value={String(expired)} tone={expired ? 'bad' : 'good'} />
      </div>

      {items.length === 0 ? (
        <EmptyState
          emoji="🧊"
          title="Your fridge is empty"
          hint="Add what you bought and we'll track its expiry for you."
          action={
            <Link to="/add">
              <Button>Add an item</Button>
            </Link>
          }
        />
      ) : (
        <ul className="space-y-2">
          {items.map((item) => {
            const d = daysUntil(item.expiry_date)
            const status = expiryStatus(d)
            const s = statusStyles[status]
            return (
              <li key={item.id}>
                <Card className={`border-l-4 ${s.border}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold">
                        {iconFor(item.category)} {item.name}
                      </p>
                      <p className="text-sm text-slate-500">
                        {Number(item.quantity)} {item.unit}
                        {item.category ? ` · ${item.category}` : ''}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${s.badge}`}>
                          {s.label}
                        </span>
                        <span className="text-xs text-slate-400">
                          {item.is_estimated_expiry && d != null ? '~' : ''}
                          {daysLeftLabel(d)}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-col gap-1">
                      <Button
                        variant="secondary"
                        className="px-2 py-1 text-xs"
                        disabled={busyId === item.id}
                        onClick={() => consume(item)}
                      >
                        Use 1
                      </Button>
                      <Button
                        variant="ghost"
                        className="px-2 py-1 text-xs text-red-600"
                        disabled={busyId === item.id}
                        onClick={() => toss(item)}
                      >
                        Toss
                      </Button>
                    </div>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
