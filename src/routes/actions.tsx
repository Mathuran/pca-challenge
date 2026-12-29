import { createFileRoute } from '@tanstack/react-router'

import { ActionsPage } from '#/components/actions-page'

import { getReport } from './-report'

export const Route = createFileRoute('/actions')({
  loader: () => getReport(),
  component: Actions,
})

function Actions() {
  return <ActionsPage report={Route.useLoaderData()} />
}
