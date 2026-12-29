const formatters = new Map<string, Intl.DateTimeFormat>()

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  const known = formatters.get(timeZone)
  if (known) {
    return known
  }
  const created = new Intl.DateTimeFormat('sv-SE', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  formatters.set(timeZone, created)
  return created
}

function toIso(milliseconds: number): string {
  return `${new Date(milliseconds).toISOString().slice(0, 19)}Z`
}

export function utcToLocal(utc: string, timeZone: string): string {
  return formatterFor(timeZone).format(Date.parse(utc)).replace(' ', 'T')
}

export function localToUtc(local: string, timeZone: string): string {
  const wall = Date.parse(`${local}Z`)
  const offsetAt = (instant: number) =>
    Date.parse(`${utcToLocal(toIso(instant), timeZone)}Z`) - instant
  return toIso(wall - offsetAt(wall - offsetAt(wall)))
}

export function dayOf(timestamp: string): string {
  return timestamp.slice(0, 10)
}

export function addDays(day: string, count: number): string {
  return dayOf(toIso(Date.parse(`${day}T00:00:00Z`) + count * 86_400_000))
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
}

export function minuteOfDay(local: string): number {
  return Number(local.slice(11, 13)) * 60 + Number(local.slice(14, 16))
}
