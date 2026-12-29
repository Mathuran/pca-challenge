import { createFileRoute } from '@tanstack/react-router'

import { OverviewPage } from '#/components/overview-page'

import { getReport } from './-report'

export const Route = createFileRoute('/')({
  loader: () => getReport(),
  component: Home,
})

function Home() {
  return <OverviewPage report={Route.useLoaderData()} />
}
