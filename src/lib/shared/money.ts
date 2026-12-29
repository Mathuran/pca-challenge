const MONEY = /^(-?)(\(?)\$?([\d,]+)\.(\d\d)(\)?)$/u

export function parseCents(text: string): number | null {
  const match = MONEY.exec(text.trim())
  if (!match) {
    return null
  }
  const [, minus = '', open = '', whole = '', fraction = '', close = ''] = match
  if ((open === '') !== (close === '')) {
    return null
  }
  const cents = Number(`${whole.replaceAll(',', '')}${fraction}`)
  return minus === '' && open === '' ? cents : 0 - cents
}

const DOLLARS = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })

export function formatCents(cents: number): string {
  return DOLLARS.format(cents / 100)
}
