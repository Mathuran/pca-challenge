import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'
import { z } from 'zod'

import { ChangesPage } from '#/components/changes-page'
import { changesInput } from '#/server/inputs'
import { changeService } from '#/server/services'

import { recalculate } from './-recalculate'

const getChanges = createServerFn({ method: 'GET' })
  .validator(changesInput)
  .handler(({ data }) => changeService.read(data.load))

export const Route = createFileRoute('/changes')({
  validateSearch: z.object({ load: z.int().positive().optional().catch(undefined) }),
  loaderDeps: ({ search }) => ({ load: search.load ?? null }),
  loader: ({ deps }) => getChanges({ data: deps }),
  component: Changes,
})

function Changes() {
  const router = useRouter()
  const navigate = Route.useNavigate()
  const runAgain = useServerFn(recalculate)

  return (
    <ChangesPage
      overview={Route.useLoaderData()}
      onSelect={(load) => {
        void navigate({ search: { load } })
      }}
      onRecalculate={async () => {
        await runAgain()
        await navigate({ search: {} })
        await router.invalidate()
      }}
    />
  )
}
