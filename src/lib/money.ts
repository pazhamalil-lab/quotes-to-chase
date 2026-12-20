export function formatMinor(minor: number, currency = 'AUD'): string {
  const whole = minor % 100 === 0
  return new Intl.NumberFormat('en-AU', {
    style: 'currency',
    currency,
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: whole ? 0 : 2,
  }).format(minor / 100)
}

/**
 * Parse a typed dollar amount into whole minor units.
 * Accepts "$1,250", "1250.50", "0.99"; refuses anything else.
 */
export function parseAmountToMinor(input: string): number | null {
  const cleaned = input.trim().replace(/^\$/, '').replace(/,/g, '')
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null
  const value = Number(cleaned)
  if (!Number.isFinite(value) || value <= 0) return null
  const minor = Math.round(value * 100)
  return minor > 0 ? minor : null
}

export function pluralDays(days: number): string {
  return days === 1 ? '1 day' : `${days} days`
}
