import { createFileRoute, useRouter } from '@tanstack/react-router'
import { createServerFn, useServerFn } from '@tanstack/react-start'

import { FilesPage } from '#/components/files-page'
import type { HeldFileChoice } from '#/lib/shared/overview'
import { heldFileInput, uploadInput } from '#/server/inputs'
import { importService } from '#/server/services'

import { getReport } from './-report'

const uploadFiles = createServerFn({ method: 'POST' })
  .validator(uploadInput)
  .handler(({ data }) => importService.importFiles(data))

const resolveHeldFile = createServerFn({ method: 'POST' })
  .validator(heldFileInput)
  .handler(({ data }) => importService.resolveHeldFile(data.fileId, data.choice))

export const Route = createFileRoute('/files')({
  loader: () => getReport(),
  component: Files,
})

function Files() {
  const router = useRouter()
  const upload = useServerFn(uploadFiles)
  const resolve = useServerFn(resolveHeldFile)

  return (
    <FilesPage
      files={Route.useLoaderData().files}
      onUpload={async (form: FormData) => {
        const outcomes = await upload({ data: form })
        await router.invalidate()
        return outcomes
      }}
      onResolve={async (fileId: number, choice: HeldFileChoice) => {
        await resolve({ data: { fileId, choice } })
        await router.invalidate()
      }}
    />
  )
}
