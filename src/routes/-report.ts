import { createServerFn } from '@tanstack/react-start'

import { reportService } from '#/server/services'

export const getReport = createServerFn({ method: 'GET' }).handler(() => reportService.read())
