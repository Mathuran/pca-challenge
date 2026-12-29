import { fileStore } from '#/server/stores/file-store'
import { runStore } from '#/server/stores/run-store'
import { setupStore } from '#/server/stores/setup-store'

import { createChangeService } from './change-service'
import { createImportService } from './import-service'
import { createReportService } from './report-service'

export const importService = createImportService({ setupStore, fileStore, runStore })
export const changeService = createChangeService({ fileStore, runStore })
export const reportService = createReportService({ fileStore, runStore })
