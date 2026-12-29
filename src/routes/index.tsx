import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'

import { OverviewPage } from '#/components/overview-page'
import type { HeldFileChoice } from '#/lib/shared/overview'
import { heldFileInput, uploadInput } from '#/server/inputs'
import { importService, overviewService } from '#/server/services'

import { recalculate } from './-recalculate'

const getOverview = createServerFn({ method: 'GET' }).handler(() => overviewService.read())

const uploadFiles = createServerFn({ method: 'POST' })
  .validator(uploadInput)
  .handler(({ data }) => importService.importFiles(data))

const resolveHeldFile = createServerFn({ method: 'POST' })
  .validator(heldFileInput)
  .handler(({ data }) => importService.resolveHeldFile(data.fileId, data.choice))

export const Route = createFileRoute('/')({
  loader: () => getOverview(),
  component: Home,
})

function Home() {
  const router = useRouter()
  const upload = useServerFn(uploadFiles)
  const resolve = useServerFn(resolveHeldFile)
  const runAgain = useServerFn(recalculate)

  return (
    <OverviewPage
      overview={Route.useLoaderData()}
      onUpload={async (form: FormData) => {
        const outcomes = await upload({ data: form })
        await router.invalidate()
        return outcomes
      }}
      onRecalculate={async () => {
        await runAgain()
        await router.invalidate()
      }}
      onResolve={async (fileId: number, choice: HeldFileChoice) => {
        await resolve({ data: { fileId, choice } })
        await router.invalidate()
      }}
    />
  )
}
