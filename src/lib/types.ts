// Row shapes that mirror supabase/schema.sql.

export interface Profile {
  id: string
  display_name: string | null
  currency: string
  created_at: string
}

export interface Category {
  name: string
  default_shelf_life_days: number
  icon: string | null
}

export interface InventoryItem {
  id: string
  user_id: string
  name: string
  category: string | null
  quantity: number
  unit: string
  purchase_date: string // ISO date
  expiry_date: string | null
  is_estimated_expiry: boolean
  barcode: string | null
  calories_per_100g: number | null
  notes: string | null
  created_at: string
  updated_at: string
}

export interface Purchase {
  id: string
  user_id: string
  item_name: string
  barcode: string | null
  quantity: number
  unit: string
  unit_price: number | null
  total_price: number | null
  currency: string
  store: string | null
  purchase_date: string
  inventory_item_id: string | null
  created_at: string
}

export interface Recipe {
  id: string
  user_id: string
  name: string
  instructions: string | null
  servings: number
  source: 'own' | 'api'
  external_id: string | null
  image_url: string | null
  total_calories: number | null
  created_at: string
}

export interface RecipeIngredient {
  id: string
  recipe_id: string
  ingredient_name: string
  quantity: number
  unit: string
  calories: number | null
}

export interface RecipeWithIngredients extends Recipe {
  recipe_ingredients: RecipeIngredient[]
}

export interface WasteLogEntry {
  id: string
  user_id: string
  item_name: string
  quantity: number
  unit: string
  estimated_cost: number | null
  reason: 'expired' | 'spoiled' | 'other'
  wasted_at: string
  inventory_item_id: string | null
  created_at: string
}

export interface ShoppingListItem {
  id: string
  user_id: string
  item_name: string
  quantity: number
  unit: string
  source: 'low_stock' | 'recipe' | 'manual'
  is_checked: boolean
  created_at: string
}
