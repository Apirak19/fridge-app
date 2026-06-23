import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchInventory, fetchRecipes } from '../lib/data'
import type { InventoryItem, RecipeWithIngredients } from '../lib/types'
import { daysUntil } from '../lib/format'
import { almostCookable, matchRecipes, rankUseItUp, type RecipeMatch } from '../lib/recipes'
import { supabase } from '../lib/supabase'
import { Button, Card, EmptyState, PageHeader, Spinner } from '../components/ui'

export default function Menus() {
  const [recipes, setRecipes] = useState<RecipeWithIngredients[]>([])
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [addedFor, setAddedFor] = useState<string | null>(null)

  async function load() {
    setLoading(true)
    const [r, inv] = await Promise.all([fetchRecipes(), fetchInventory()])
    setRecipes(r)
    setInventory(inv)
    setLoading(false)
  }

  useEffect(() => {
    load()
  }, [])

  const matches = matchRecipes(recipes, inventory, (item) => daysUntil(item.expiry_date))
  const cookNow = rankUseItUp(matches)
  const almost = almostCookable(matches)

  async function addMissing(m: RecipeMatch) {
    const rows = m.missing.map((x) => ({
      item_name: x.name,
      quantity: x.quantity,
      unit: x.unit,
      source: 'recipe' as const,
    }))
    if (rows.length) await supabase.from('shopping_list').insert(rows)
    setAddedFor(m.recipe.id)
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
        title="Menus"
        subtitle="What you can cook right now"
        action={
          <Link to="/menus/new">
            <Button>+ Recipe</Button>
          </Link>
        }
      />

      {recipes.length === 0 ? (
        <EmptyState
          emoji="🍳"
          title="No recipes yet"
          hint="Add a recipe and we'll tell you when you can cook it from what's in your fridge."
          action={
            <Link to="/menus/new">
              <Button>Add a recipe</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-6">
          <section>
            <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
              Cook now ({cookNow.length})
            </h2>
            {cookNow.length === 0 ? (
              <p className="text-sm text-slate-500">Nothing fully cookable yet — see “almost” below.</p>
            ) : (
              <ul className="space-y-2">
                {cookNow.map((m) => (
                  <RecipeRow key={m.recipe.id} m={m} />
                ))}
              </ul>
            )}
          </section>

          {almost.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-400">
                Almost — buy a couple things
              </h2>
              <ul className="space-y-2">
                {almost.map((m) => (
                  <li key={m.recipe.id}>
                    <Card>
                      <div className="flex items-center justify-between gap-2">
                        <Link to={`/menus/${m.recipe.id}`} className="font-semibold">
                          {m.recipe.name}
                        </Link>
                        <Button
                          variant="secondary"
                          className="px-2 py-1 text-xs"
                          disabled={addedFor === m.recipe.id}
                          onClick={() => addMissing(m)}
                        >
                          {addedFor === m.recipe.id ? 'Added ✓' : '+ Shopping'}
                        </Button>
                      </div>
                      <p className="mt-1 text-sm text-amber-700">
                        Missing: {m.missing.map((x) => x.name).join(', ')}
                      </p>
                    </Card>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  )
}

function RecipeRow({ m }: { m: RecipeMatch }) {
  return (
    <li>
      <Link to={`/menus/${m.recipe.id}`}>
        <Card className="flex items-center justify-between gap-3 border-l-4 border-l-emerald-500">
          <div>
            <p className="font-semibold">{m.recipe.name}</p>
            <p className="text-sm text-slate-500">
              {m.caloriesPerServing != null
                ? `${Math.round(m.caloriesPerServing)} kcal/serving`
                : 'calories n/a'}
              {m.soonestExpiryDays != null && m.soonestExpiryDays <= 3 ? ' · uses items expiring soon' : ''}
            </p>
          </div>
          <span className="text-slate-300">›</span>
        </Card>
      </Link>
    </li>
  )
}
