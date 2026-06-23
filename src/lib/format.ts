import { differenceInCalendarDays, format, parseISO } from 'date-fns'

export function formatMoney(amount: number | null | undefined, currency = 'THB'): string {
  if (amount == null) return '—'
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount)
  } catch {
    return `${amount.toFixed(2)} ${currency}`
  }
}

export function daysUntil(dateStr: string | null): number | null {
  if (!dateStr) return null
  return differenceInCalendarDays(parseISO(dateStr), new Date())
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return format(parseISO(dateStr), 'd MMM yyyy')
}

export function todayISO(): string {
  return format(new Date(), 'yyyy-MM-dd')
}

export function monthKey(dateStr: string): string {
  return format(parseISO(dateStr), 'yyyy-MM')
}
