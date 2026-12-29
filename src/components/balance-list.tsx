import type { BalanceView } from '#/lib/shared/deposits'
import { formatCents } from '#/lib/shared/money'

export function BalanceList({ balances }: { balances: BalanceView[] }) {
  return (
    <section className="mt-10">
      <h2 className="text-2xl font-semibold">Money one store owes another</h2>
      {balances.length > 0 ? (
        <ul className="mt-3 border-y-2 border-binder">
          {balances.map(({ id, holder, owed, cents, cause, inferred }) => (
            <li key={id} className="px-4 py-3 odd:bg-bar">
              <p>
                {holder} owes {owed} <strong>{formatCents(cents)}</strong>
              </p>
              <p className="text-sm text-pencil">
                {cause}.{inferred ? ' This match is inferred, so confirm it first.' : ''}
              </p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-pencil">No store is holding another store&apos;s money.</p>
      )}
    </section>
  )
}
