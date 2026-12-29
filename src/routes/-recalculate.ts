import { createServerFn } from '@tanstack/react-start'

import { importService } from '#/server/services'

export const recalculate = createServerFn({ method: 'POST' }).handler(() =>
  importService.recalculate(),
)
