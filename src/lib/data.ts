import { supabase } from './supabase'
import type {
  Category,
  InventoryItem,
  Profile,
  Purchase,
  RecipeWithIngredients,
  ShoppingListItem,
  WasteLogEntry,
} from './types'

export async function fetchProfile(): Promise<Profile | null> {
  const { data, error } = await supabase.from('profiles').select('*').maybeSingle()
  if (error) throw error
  return data ?? null
}

export async function fetchCategories(): Promise<Category[]> {
  const { data, error } = await supabase.from('categories').select('*').order('name')
  if (error) throw error
  return data ?? []
}

export async function fetchInventory(): Promise<InventoryItem[]> {
  const { data, error } = await supabase
    .from('inventory_items')
    .select('*')
    .order('expiry_date', { ascending: true, nullsFirst: false })
  if (error) throw error
  return data ?? []
}

export async function fetchRecipes(): Promise<RecipeWithIngredients[]> {
  const { data, error } = await supabase
    .from('recipes')
    .select('*, recipe_ingredients(*)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return (data ?? []) as RecipeWithIngredients[]
}

export async function fetchPurchases(): Promise<Purchase[]> {
  const { data, error } = await supabase
    .from('purchases')
    .select('*')
    .order('purchase_date', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchWaste(): Promise<WasteLogEntry[]> {
  const { data, error } = await supabase
    .from('waste_log')
    .select('*')
    .order('wasted_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function fetchShoppingList(): Promise<ShoppingListItem[]> {
  const { data, error } = await supabase
    .from('shopping_list')
    .select('*')
    .order('is_checked')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

/** Most recent unit price paid for an item name (used to estimate waste cost). */
export async function latestPriceFor(itemName: string): Promise<number | null> {
  const { data } = await supabase
    .from('purchases')
    .select('unit_price,total_price,quantity,purchase_date')
    .ilike('item_name', itemName)
    .order('purchase_date', { ascending: false })
    .limit(1)
  const row = data?.[0]
  if (!row) return null
  if (row.unit_price != null) return Number(row.unit_price)
  if (row.total_price != null && row.quantity) return Number(row.total_price) / Number(row.quantity)
  return null
}
