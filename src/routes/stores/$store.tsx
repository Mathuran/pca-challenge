import { createFileRoute } from '@tanstack/react-router'

import { StorePage } from '#/components/store-page'

import { getReport } from '../-report'

export const Route = createFileRoute('/stores/$store')({
  loader: () => getReport(),
  component: Store,
})

function Store() {
  const { store } = Route.useParams()
  return <StorePage report={Route.useLoaderData()} storeId={store} />
}
