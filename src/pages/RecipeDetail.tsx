import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { fetchInventory } from '../lib/data'
import type { InventoryItem, RecipeWithIngredients } from '../lib/types'
import { normalizeName } from '../lib/recipes'
import { Button, Card, Label, PageHeader, Spinner, TextInput } from '../components/ui'

export default function RecipeDetail() {
  const { id } = useParams()
  if (id === 'new') return <NewRecipe />
  return <ViewRecipe id={id!} />
}

function ViewRecipe({ id }: { id: string }) {
  const navigate = useNavigate()
  const [recipe, setRecipe] = useState<RecipeWithIngredients | null>(null)
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    ;(async () => {
      const [{ data }, inv] = await Promise.all([
        supabase.from('recipes').select('*, recipe_ingredients(*)').eq('id', id).single(),
        fetchInventory(),
      ])
      setRecipe((data as RecipeWithIngredients) ?? null)
      setInventory(inv)
      setLoading(false)
    })()
  }, [id])

  async function remove() {
    if (!confirm('Delete this recipe?')) return
    await supabase.from('recipes').delete().eq('id', id)
    navigate('/menus')
  }

  if (loading)
    return (
      <div className="flex justify-center py-16">
        <Spinner className="h-8 w-8" />
      </div>
    )
  if (!recipe) return <p className="text-sm text-slate-500">Recipe not found.</p>

  const inStock = new Set(inventory.map((i) => normalizeName(i.name)))
  const servings = Math.max(1, recipe.servings)
  const ingredients = recipe.recipe_ingredients
  const perServing =
    recipe.total_calories != null
      ? Math.round(recipe.total_calories / servings)
      : ingredients.length > 0 && ingredients.every((i) => i.calories != null)
        ? Math.round(ingredients.reduce((s, i) => s + Number(i.calories), 0) / servings)
        : null

  return (
    <div>
      <PageHeader
        title={recipe.name}
        subtitle={`${servings} serving${servings === 1 ? '' : 's'}${
          perServing != null ? ` · ${perServing} kcal each` : ''
        }`}
      />
      <Card className="space-y-2">
        <h2 className="font-semibold">Ingredients</h2>
        <ul className="space-y-1 text-sm">
          {ingredients.map((ing) => {
            const have = inStock.has(normalizeName(ing.ingredient_name))
            return (
              <li key={ing.id} className="flex items-center justify-between">
                <span>
                  {have ? '✅' : '🛒'} {ing.ingredient_name}
                </span>
                <span className="text-slate-500">
                  {Number(ing.quantity)} {ing.unit}
                </span>
              </li>
            )
          })}
          {ingredients.length === 0 && <li className="text-slate-400">No ingredients listed.</li>}
        </ul>
      </Card>

      {recipe.instructions && (
        <Card className="mt-3">
          <h2 className="mb-1 font-semibold">Instructions</h2>
          <p className="whitespace-pre-wrap text-sm text-slate-700">{recipe.instructions}</p>
        </Card>
      )}

      <div className="mt-4 flex gap-3">
        <Button variant="secondary" className="flex-1" onClick={() => navigate('/menus')}>
          Back
        </Button>
        <Button variant="danger" className="flex-1" onClick={remove}>
          Delete
        </Button>
      </div>
    </div>
  )
}

interface DraftIng {
  ingredient_name: string
  quantity: string
  unit: string
  calories: string
}

const emptyIng = (): DraftIng => ({ ingredient_name: '', quantity: '1', unit: 'pcs', calories: '' })

function NewRecipe() {
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [servings, setServings] = useState('1')
  const [instructions, setInstructions] = useState('')
  const [ings, setIngs] = useState<DraftIng[]>([emptyIng()])
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  function setIng(i: number, patch: Partial<DraftIng>) {
    setIngs((prev) => prev.map((x, idx) => (idx === i ? { ...x, ...patch } : x)))
  }

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      const clean = ings.filter((x) => x.ingredient_name.trim())
      const total = clean.reduce((s, x) => s + (x.calories ? Number(x.calories) : 0), 0)
      const hasAllCals = clean.length > 0 && clean.every((x) => x.calories)
      const { data, error } = await supabase
        .from('recipes')
        .insert({
          name,
          servings: Number(servings) || 1,
          instructions: instructions || null,
          source: 'own',
          total_calories: hasAllCals ? total : null,
        })
        .select('id')
        .single()
      if (error) throw error

      if (clean.length) {
        const rows = clean.map((x) => ({
          recipe_id: data!.id,
          ingredient_name: x.ingredient_name,
          quantity: Number(x.quantity) || 1,
          unit: x.unit || 'pcs',
          calories: x.calories ? Number(x.calories) : null,
        }))
        const { error: e2 } = await supabase.from('recipe_ingredients').insert(rows)
        if (e2) throw e2
      }
      navigate(`/menus/${data!.id}`)
    } catch (e: any) {
      setErr(e.message ?? 'Could not save the recipe.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <PageHeader title="New recipe" subtitle="Add a menu and its ingredients" />
      <form onSubmit={save} className="space-y-4">
        <Card className="space-y-3">
          <div>
            <Label>Name</Label>
            <TextInput required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Omelette" />
          </div>
          <div>
            <Label>Servings</Label>
            <TextInput type="number" min="1" value={servings} onChange={(e) => setServings(e.target.value)} />
          </div>
        </Card>

        <Card className="space-y-3">
          <Label>Ingredients</Label>
          {ings.map((ing, i) => (
            <div key={i} className="flex gap-2">
              <TextInput
                className="flex-[2]"
                placeholder="name"
                value={ing.ingredient_name}
                onChange={(e) => setIng(i, { ingredient_name: e.target.value })}
              />
              <TextInput
                className="w-16"
                type="number"
                step="any"
                placeholder="qty"
                value={ing.quantity}
                onChange={(e) => setIng(i, { quantity: e.target.value })}
              />
              <TextInput
                className="w-20"
                type="number"
                placeholder="kcal"
                value={ing.calories}
                onChange={(e) => setIng(i, { calories: e.target.value })}
              />
            </div>
          ))}
          <Button type="button" variant="ghost" onClick={() => setIngs((p) => [...p, emptyIng()])}>
            + Add ingredient
          </Button>
        </Card>

        <Card>
          <Label>Instructions</Label>
          <textarea
            className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            rows={4}
            value={instructions}
            onChange={(e) => setInstructions(e.target.value)}
            placeholder="optional"
          />
        </Card>

        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={() => navigate('/menus')}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={busy}>
            {busy ? 'Saving…' : 'Save recipe'}
          </Button>
        </div>
      </form>
    </div>
  )
}
