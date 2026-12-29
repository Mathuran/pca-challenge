import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'

import { DepositsPage } from '#/components/deposits-page'
import { depositService } from '#/server/services'

import { recalculate } from './-recalculate'

const getDeposits = createServerFn({ method: 'GET' }).handler(() => depositService.read())

export const Route = createFileRoute('/deposits')({
  loader: () => getDeposits(),
  component: Deposits,
})

function Deposits() {
  const router = useRouter()
  const runAgain = useServerFn(recalculate)

  return (
    <DepositsPage
      overview={Route.useLoaderData()}
      onRecalculate={async () => {
        await runAgain()
        await router.invalidate()
      }}
    />
  )
}
