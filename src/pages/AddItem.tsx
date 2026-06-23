import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { fetchCategories } from '../lib/data'
import { supabase } from '../lib/supabase'
import type { Category } from '../lib/types'
import { todayISO } from '../lib/format'
import { estimateExpiry, shelfLifeFor } from '../lib/expiry'
import { lookupBarcode } from '../lib/openfoodfacts'
import BarcodeScanner from '../components/BarcodeScanner'
import { Button, Card, Label, PageHeader, Select, TextInput } from '../components/ui'

const UNITS = ['pcs', 'g', 'kg', 'ml', 'L', 'pack', 'bottle', 'can']

export default function AddItem() {
  const navigate = useNavigate()
  const [categories, setCategories] = useState<Category[]>([])
  const [scanning, setScanning] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)

  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [quantity, setQuantity] = useState('1')
  const [unit, setUnit] = useState('pcs')
  const [purchaseDate, setPurchaseDate] = useState(todayISO())
  const [expiryDate, setExpiryDate] = useState('')
  const [expiryTouched, setExpiryTouched] = useState(false)
  const [barcode, setBarcode] = useState<string | null>(null)
  const [calories, setCalories] = useState('')
  const [notes, setNotes] = useState('')

  const [logPurchase, setLogPurchase] = useState(false)
  const [price, setPrice] = useState('')
  const [store, setStore] = useState('')

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {})
  }, [])

  // Auto-estimate expiry from category + purchase date, unless the user set it.
  useEffect(() => {
    if (expiryTouched) return
    const shelf = shelfLifeFor(category || null, categories)
    if (shelf != null && purchaseDate) setExpiryDate(estimateExpiry(purchaseDate, shelf))
  }, [category, purchaseDate, categories, expiryTouched])

  async function onDetected(code: string) {
    setScanning(false)
    setBarcode(code)
    const info = await lookupBarcode(code)
    if (info?.name) setName(info.name)
    if (info?.caloriesPer100g != null) setCalories(String(info.caloriesPer100g))
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      const qty = Number(quantity) || 1
      const isEstimated = !expiryTouched && !!expiryDate
      const { data: inserted, error } = await supabase
        .from('inventory_items')
        .insert({
          name,
          category: category || null,
          quantity: qty,
          unit,
          purchase_date: purchaseDate,
          expiry_date: expiryDate || null,
          is_estimated_expiry: isEstimated,
          barcode,
          calories_per_100g: calories ? Number(calories) : null,
          notes: notes || null,
        })
        .select('id')
        .single()
      if (error) throw error

      if (logPurchase && price) {
        const total = Number(price)
        await supabase.from('purchases').insert({
          item_name: name,
          barcode,
          quantity: qty,
          unit,
          total_price: total,
          unit_price: qty ? total / qty : total,
          store: store || null,
          purchase_date: purchaseDate,
          inventory_item_id: inserted?.id ?? null,
        })
      }
      navigate('/')
    } catch (e: any) {
      setErr(e.message ?? 'Could not save the item.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {scanning && <BarcodeScanner onDetected={onDetected} onClose={() => setScanning(false)} />}
      <PageHeader title="Add item" subtitle="What did you put in the fridge?" />

      <form onSubmit={submit} className="space-y-4">
        <Card className="space-y-3">
          <Button type="button" variant="secondary" className="w-full" onClick={() => setScanning(true)}>
            📷 Scan barcode
          </Button>
          {barcode && <p className="text-xs text-slate-400">Barcode: {barcode}</p>}
          <div>
            <Label>Name</Label>
            <TextInput required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Milk" />
          </div>
          <div>
            <Label>Category</Label>
            <Select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">— Select —</option>
              {categories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.icon} {c.name}
                </option>
              ))}
            </Select>
          </div>
          <div className="flex gap-3">
            <div className="flex-1">
              <Label>Quantity</Label>
              <TextInput
                type="number"
                min="0"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>
            <div className="flex-1">
              <Label>Unit</Label>
              <Select value={unit} onChange={(e) => setUnit(e.target.value)}>
                {UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </Select>
            </div>
          </div>
        </Card>

        <Card className="space-y-3">
          <div>
            <Label>Purchase date</Label>
            <TextInput type="date" value={purchaseDate} onChange={(e) => setPurchaseDate(e.target.value)} />
          </div>
          <div>
            <Label>Expiry date {!expiryTouched && expiryDate ? '(estimated)' : ''}</Label>
            <TextInput
              type="date"
              value={expiryDate}
              onChange={(e) => {
                setExpiryDate(e.target.value)
                setExpiryTouched(true)
              }}
            />
            <p className="mt-1 text-xs text-slate-400">Pick a category and we'll estimate this for you.</p>
          </div>
          <div>
            <Label>Calories (per 100g)</Label>
            <TextInput
              type="number"
              min="0"
              step="any"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              placeholder="optional"
            />
          </div>
          <div>
            <Label>Notes</Label>
            <TextInput value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="optional" />
          </div>
        </Card>

        <Card className="space-y-3">
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={logPurchase}
              onChange={(e) => setLogPurchase(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            Also record what I paid
          </label>
          {logPurchase && (
            <div className="flex gap-3">
              <div className="flex-1">
                <Label>Total price</Label>
                <TextInput
                  type="number"
                  min="0"
                  step="any"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="0.00"
                />
              </div>
              <div className="flex-1">
                <Label>Store</Label>
                <TextInput value={store} onChange={(e) => setStore(e.target.value)} placeholder="optional" />
              </div>
            </div>
          )}
        </Card>

        {err && <p className="text-sm text-red-600">{err}</p>}
        <div className="flex gap-3">
          <Button type="button" variant="secondary" className="flex-1" onClick={() => navigate(-1)}>
            Cancel
          </Button>
          <Button type="submit" className="flex-1" disabled={busy}>
            {busy ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </form>
    </div>
  )
}
