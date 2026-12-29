import { z } from 'zod'

const MAX_FILES = 50
const MAX_BYTES = 10 * 1024 * 1024

export const uploadInput = z
  .instanceof(FormData)
  .transform((form) => form.getAll('files'))
  .pipe(
    z
      .array(z.instanceof(File).refine(({ size }) => size <= MAX_BYTES, 'Files can be up to 10 MB'))
      .min(1, 'Choose at least one file')
      .max(MAX_FILES, `Upload up to ${MAX_FILES} files at a time`),
  )

export const changesInput = z.object({ load: z.int().positive().nullable() })

export const heldFileInput = z.object({
  fileId: z.int().positive(),
  choice: z.enum(['use', 'discard']),
})
