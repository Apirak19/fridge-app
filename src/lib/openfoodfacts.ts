import { supabase } from './supabase'

export interface ProductInfo {
  barcode: string
  name: string | null
  caloriesPer100g: number | null
}

/**
 * Look up a barcode. Checks our shared `food_nutrition` cache first, then falls
 * back to the free Open Food Facts API and caches the result.
 */
export async function lookupBarcode(barcode: string): Promise<ProductInfo | null> {
  // 1) cache
  const { data: cached } = await supabase
    .from('food_nutrition')
    .select('barcode,name,calories_per_100g')
    .eq('barcode', barcode)
    .maybeSingle()
  if (cached) {
    return { barcode, name: cached.name, caloriesPer100g: cached.calories_per_100g }
  }

  // 2) Open Food Facts (free, no key)
  try {
    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
        barcode,
      )}.json?fields=product_name,nutriments`,
    )
    if (!res.ok) return { barcode, name: null, caloriesPer100g: null }
    const json = await res.json()
    if (json.status !== 1 || !json.product) {
      return { barcode, name: null, caloriesPer100g: null }
    }
    const p = json.product
    const name: string | null = p.product_name || null
    const kcal = p.nutriments?.['energy-kcal_100g']
    const caloriesPer100g = typeof kcal === 'number' ? kcal : null

    // 3) cache (ignore dup races)
    await supabase
      .from('food_nutrition')
      .insert({ barcode, name, calories_per_100g: caloriesPer100g })

    return { barcode, name, caloriesPer100g }
  } catch {
    return null
  }
}
