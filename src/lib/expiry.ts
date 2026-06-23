import { addDays, format, parseISO } from 'date-fns'
import type { Category } from './types'

export type ExpiryStatus = 'expired' | 'critical' | 'soon' | 'fresh' | 'unknown'

/** purchase_date + shelf life (days) -> estimated expiry ISO date. */
export function estimateExpiry(purchaseDateISO: string, shelfLifeDays: number): string {
  return format(addDays(parseISO(purchaseDateISO), shelfLifeDays), 'yyyy-MM-dd')
}

export function shelfLifeFor(categoryName: string | null, categories: Category[]): number | null {
  if (!categoryName) return null
  const c = categories.find((x) => x.name === categoryName)
  return c ? c.default_shelf_life_days : null
}

export function expiryStatus(daysLeft: number | null): ExpiryStatus {
  if (daysLeft == null) return 'unknown'
  if (daysLeft < 0) return 'expired'
  if (daysLeft <= 1) return 'critical'
  if (daysLeft <= 3) return 'soon'
  return 'fresh'
}

export const statusStyles: Record<
  ExpiryStatus,
  { label: string; badge: string; dot: string; border: string }
> = {
  expired: {
    label: 'Expired',
    badge: 'bg-red-100 text-red-700',
    dot: 'bg-red-500',
    border: 'border-l-red-500',
  },
  critical: {
    label: 'Today / tomorrow',
    badge: 'bg-orange-100 text-orange-700',
    dot: 'bg-orange-500',
    border: 'border-l-orange-500',
  },
  soon: {
    label: 'Use soon',
    badge: 'bg-amber-100 text-amber-700',
    dot: 'bg-amber-500',
    border: 'border-l-amber-500',
  },
  fresh: {
    label: 'Fresh',
    badge: 'bg-emerald-100 text-emerald-700',
    dot: 'bg-emerald-500',
    border: 'border-l-emerald-500',
  },
  unknown: {
    label: 'No date',
    badge: 'bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
    border: 'border-l-slate-300',
  },
}

export function daysLeftLabel(daysLeft: number | null): string {
  if (daysLeft == null) return 'No expiry set'
  if (daysLeft < 0) return `${Math.abs(daysLeft)}d ago`
  if (daysLeft === 0) return 'Today'
  if (daysLeft === 1) return 'Tomorrow'
  return `${daysLeft} days`
}
