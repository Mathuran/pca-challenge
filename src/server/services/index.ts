import { fileStore } from '#/server/stores/file-store'
import { runStore } from '#/server/stores/run-store'
import { setupStore } from '#/server/stores/setup-store'

import { createDepositService } from './deposit-service'
import { createImportService } from './import-service'
import { createOverviewService } from './overview-service'

export const importService = createImportService({ setupStore, fileStore, runStore })
export const depositService = createDepositService({ runStore })
export const overviewService = createOverviewService({ fileStore, runStore })
