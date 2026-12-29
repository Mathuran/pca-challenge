const DAY = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

export function formatDay(day: string): string {
  return DAY.format(Date.parse(`${day.slice(0, 10)}T00:00:00Z`))
}
