import type { InventoryItem } from './types'
import type { RecipeMatch } from './recipes'
import { normalizeName } from './recipes'

export interface Suggestion {
  item_name: string
  quantity: number
  unit: string
  source: 'low_stock' | 'recipe'
  reason: string
}

/**
 * Build smart shopping suggestions:
 *  - staples at/below a low-stock threshold, plus
 *  - ingredients missing from "almost cookable" recipes,
 *  - MINUS anything already in inventory (never re-buy what you own).
 */
export function buildSuggestions(
  inventory: InventoryItem[],
  matches: RecipeMatch[],
  opts: { lowStockThreshold?: number; almostMissingMax?: number } = {},
): Suggestion[] {
  const lowStockThreshold = opts.lowStockThreshold ?? 1
  const almostMissingMax = opts.almostMissingMax ?? 2

  const inStock = new Set(inventory.map((i) => normalizeName(i.name)))
  const out = new Map<string, Suggestion>()

  // 1) low-stock staples
  for (const item of inventory) {
    if (Number(item.quantity) <= lowStockThreshold) {
      out.set(normalizeName(item.name), {
        item_name: item.name,
        quantity: 1,
        unit: item.unit,
        source: 'low_stock',
        reason: `Only ${item.quantity} ${item.unit} left`,
      })
    }
  }

  // 2) ingredients missing from almost-cookable recipes
  for (const m of matches) {
    if (m.available || m.missing.length === 0 || m.missing.length > almostMissingMax) continue
    for (const miss of m.missing) {
      const key = normalizeName(miss.name)
      if (inStock.has(key)) continue // never list what we already own
      const existing = out.get(key)
      if (existing && existing.source === 'low_stock') continue
      out.set(key, {
        item_name: miss.name,
        quantity: miss.quantity,
        unit: miss.unit,
        source: 'recipe',
        reason: `Needed for "${m.recipe.name}"`,
      })
    }
  }

  return [...out.values()]
}
