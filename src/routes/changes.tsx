import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { ChangesPage } from '#/components/changes-page'
import { changesInput } from '#/server/inputs'
import { changeService } from '#/server/services'

const getChanges = createServerFn({ method: 'GET' })
  .validator(changesInput)
  .handler(({ data }) => changeService.read(data.load))

export const Route = createFileRoute('/changes')({
  validateSearch: ({ load }: Record<string, unknown>): { load?: number } =>
    typeof load === 'number' && Number.isInteger(load) && load > 0 ? { load } : {},
  loaderDeps: ({ search }) => ({ load: search.load ?? null }),
  loader: ({ deps }) => getChanges({ data: deps }),
  component: Changes,
})

function Changes() {
  const navigate = Route.useNavigate()

  return (
    <ChangesPage
      overview={Route.useLoaderData()}
      onSelect={(load) => {
        void navigate({ search: { load } })
      }}
    />
  )
}
