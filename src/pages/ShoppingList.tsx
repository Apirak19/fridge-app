import { useEffect, useState } from 'react'
import { fetchInventory, fetchRecipes, fetchShoppingList } from '../lib/data'
import { supabase } from '../lib/supabase'
import type { InventoryItem, RecipeWithIngredients, ShoppingListItem } from '../lib/types'
import { daysUntil } from '../lib/format'
import { matchRecipes, normalizeName } from '../lib/recipes'
import { buildSuggestions, type Suggestion } from '../lib/shoppingList'
import { Button, Card, EmptyState, PageHeader, Spinner, TextInput } from '../components/ui'

export default function ShoppingList() {
  const [list, setList] = useState<ShoppingListItem[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [recipes, setRecipes] = useState<RecipeWithIngredients[]>([])
  const [loading, setLoading] = useState(true)
  const [newItem, setNewItem] = useState('')

  async function load() {
    setLoading(true)
    const [l, inv, r] = await Promise.all([fetchShoppingList(), fetchInventory(), fetchRecipes()])
    setList(l)
    setInventory(inv)
    setRecipes(r)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const matches = matchRecipes(recipes, inventory, (i) => daysUntil(i.expiry_date))
  const onList = new Set(list.map((x) => normalizeName(x.item_name)))
  const suggestions = buildSuggestions(inventory, matches).filter(
    (s) => !onList.has(normalizeName(s.item_name)),
  )

  async function addSuggestion(s: Suggestion) {
    await supabase
      .from('shopping_list')
      .insert({ item_name: s.item_name, quantity: s.quantity, unit: s.unit, source: s.source })
    await load()
  }

  async function addManual(e: React.FormEvent) {
    e.preventDefault()
    if (!newItem.trim()) return
    await supabase.from('shopping_list').insert({ item_name: newItem.trim(), source: 'manual' })
    setNewItem('')
    await load()
  }

  async function toggle(item: ShoppingListItem) {
    await supabase.from('shopping_list').update({ is_checked: !item.is_checked }).eq('id', item.id)
    await load()
  }

  async function clearChecked() {
    await supabase.from('shopping_list').delete().eq('is_checked', true)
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
      <PageHeader title="Shopping" subtitle="Smart list — never re-buy what you own" />

      <form onSubmit={addManual} className="mb-4 flex gap-2">
        <TextInput value={newItem} onChange={(e) => setNewItem(e.target.value)} placeholder="Add an item…" />
        <Button type="submit">Add</Button>
      </form>

      {suggestions.length > 0 && (
        <section className="mb-5">
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">Suggested</h2>
          <ul className="space-y-2">
            {suggestions.map((s) => (
              <li key={s.item_name}>
                <Card className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold">{s.item_name}</p>
                    <p className="text-xs text-slate-500">{s.reason}</p>
                  </div>
                  <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => addSuggestion(s)}>
                    + Add
                  </Button>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-400">My list ({list.length})</h2>
          {list.some((x) => x.is_checked) && (
            <button onClick={clearChecked} className="text-xs text-brand">
              Clear checked
            </button>
          )}
        </div>
        {list.length === 0 ? (
          <EmptyState emoji="🛒" title="Your list is empty" hint="Add items above, or pull from the suggestions." />
        ) : (
          <ul className="space-y-2">
            {list.map((item) => (
              <li key={item.id}>
                <Card className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={item.is_checked}
                    onChange={() => toggle(item)}
                    className="h-5 w-5 rounded"
                  />
                  <span className={`flex-1 ${item.is_checked ? 'text-slate-400 line-through' : ''}`}>
                    {item.item_name}
                  </span>
                  <span className="text-xs text-slate-400">
                    {Number(item.quantity)} {item.unit}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
