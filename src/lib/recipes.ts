import type { InventoryItem, RecipeWithIngredients } from './types'

export function normalizeName(s: string): string {
  return s.trim().toLowerCase()
}

export interface RecipeMatch {
  recipe: RecipeWithIngredients
  available: boolean
  missing: { name: string; quantity: number; unit: string }[]
  /** earliest "days left" among inventory items this recipe would use (null if none dated) */
  soonestExpiryDays: number | null
  caloriesPerServing: number | null
}

/**
 * Match recipes against current inventory by normalized ingredient name.
 * Quantity is only enforced when units match, to avoid false negatives across
 * unit systems (e.g. "g" vs "pcs"); otherwise presence counts as available.
 */
export function matchRecipes(
  recipes: RecipeWithIngredients[],
  inventory: InventoryItem[],
  daysLeftFor: (item: InventoryItem) => number | null,
): RecipeMatch[] {
  const byName = new Map<string, InventoryItem[]>()
  for (const item of inventory) {
    const k = normalizeName(item.name)
    const arr = byName.get(k) ?? []
    arr.push(item)
    byName.set(k, arr)
  }

  return recipes.map((recipe) => {
    const missing: RecipeMatch['missing'] = []
    let computedCalories = 0
    let hasAllCalories = true
    let soonest: number | null = null

    for (const ing of recipe.recipe_ingredients) {
      const matches = byName.get(normalizeName(ing.ingredient_name)) ?? []
      const sameUnitQty = matches
        .filter((m) => !m.unit || !ing.unit || m.unit === ing.unit)
        .reduce((s, m) => s + Number(m.quantity), 0)
      const present = matches.length > 0
      const enough = present && (sameUnitQty === 0 ? true : sameUnitQty >= Number(ing.quantity))

      if (enough) {
        for (const m of matches) {
          const d = daysLeftFor(m)
          if (d != null) soonest = soonest == null ? d : Math.min(soonest, d)
        }
      } else {
        missing.push({ name: ing.ingredient_name, quantity: ing.quantity, unit: ing.unit })
      }

      if (ing.calories != null) computedCalories += Number(ing.calories)
      else hasAllCalories = false
    }

    const servings = Math.max(1, recipe.servings)
    const caloriesPerServing =
      recipe.total_calories != null
        ? recipe.total_calories / servings
        : hasAllCalories && recipe.recipe_ingredients.length > 0
          ? computedCalories / servings
          : null

    return {
      recipe,
      available: missing.length === 0 && recipe.recipe_ingredients.length > 0,
      missing,
      soonestExpiryDays: soonest,
      caloriesPerServing,
    }
  })
}

/** Cookable recipes, ordered so those using soonest-to-expire items come first. */
export function rankUseItUp(matches: RecipeMatch[]): RecipeMatch[] {
  return matches
    .filter((m) => m.available)
    .sort((a, b) => (a.soonestExpiryDays ?? Infinity) - (b.soonestExpiryDays ?? Infinity))
}

/** Recipes you could make by buying just a few more items. */
export function almostCookable(matches: RecipeMatch[], maxMissing = 2): RecipeMatch[] {
  return matches
    .filter((m) => !m.available && m.missing.length > 0 && m.missing.length <= maxMissing)
    .sort((a, b) => a.missing.length - b.missing.length)
}
