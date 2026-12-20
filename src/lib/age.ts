export const OLD_QUOTE_DAYS = 10

export function isOld(daysSinceSent: number): boolean {
  return daysSinceSent >= OLD_QUOTE_DAYS
}

export function quoteAgeLabel(days: number): string {
  if (days === 0) return 'Sent today'
  return `${days}d since quote`
}

export function lastContactLabel(days: number | null): string {
  if (days === null) return 'No chase logged yet'
  if (days === 0) return 'Last chased today'
  return `Last chased ${days}d ago`
}
