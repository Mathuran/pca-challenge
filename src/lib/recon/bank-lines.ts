import type { BankLine, LoadedFile } from './facts'
import { inForce } from './setup'
import type { Setup } from './setup'

export interface LedgerBankLine extends BankLine {
  key: string
  owner: string
}

export interface BankActivity {
  lines: LedgerBankLine[]
  through: string | null
  covers: (day: string) => boolean
}

function ownerOf(account: string, day: string, setup: Setup): string {
  const rules = setup.accounts.filter((rule) => rule.account === account)
  const owner = inForce(rules, day)?.store
  if (owner === undefined) {
    throw new Error(`Bank account ${account} has no store on ${day}`)
  }
  return owner
}

const keyOf = (row: BankLine) =>
  [row.account, row.postedDate, row.description, row.cents, row.copyNo].join('|')

export function collectBankActivity(files: LoadedFile[], setup: Setup): BankActivity {
  const bankFiles = files.filter((file) => file.kind === 'bank')
  const rows = bankFiles.flatMap((file) => file.rows)
  const byKey = new Map(rows.map((row) => [keyOf(row), row]))
  return {
    lines: [...byKey]
      .map(([key, row]): LedgerBankLine => {
        const owner = ownerOf(row.account, row.postedDate, setup)
        return Object.assign({ key, owner }, row)
      })
      .toSorted(
        (a, b) =>
          a.postedDate.localeCompare(b.postedDate) ||
          a.account.localeCompare(b.account) ||
          a.key.localeCompare(b.key),
      ),
    through:
      bankFiles
        .map(({ dataThrough }) => dataThrough)
        .toSorted()
        .at(-1) ?? null,
    covers: (day) =>
      bankFiles.some(({ dataFrom, dataThrough }) => dataFrom <= day && day <= dataThrough),
  }
}
