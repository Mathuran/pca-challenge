import { createFileRoute } from '@tanstack/react-router'

import { ItemPage } from '#/components/item-page'

import { getReport } from './-report'

export const Route = createFileRoute('/item')({
  validateSearch: (search: Record<string, unknown>) => ({
    key: typeof search['key'] === 'string' ? search['key'] : '',
  }),
  loader: () => getReport(),
  component: Item,
})

function Item() {
  const { key } = Route.useSearch()
  return <ItemPage report={Route.useLoaderData()} itemKey={key} />
}
