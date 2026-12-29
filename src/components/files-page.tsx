import { FileList } from '#/components/file-list'
import { Page } from '#/components/page'
import { UploadPanel } from '#/components/upload-panel'
import type { FileRecord, HeldFileChoice, UploadOutcome } from '#/lib/shared/overview'

interface FilesPageProps {
  files: FileRecord[]
  onUpload: (form: FormData) => Promise<UploadOutcome[]>
  onResolve: (fileId: number, choice: HeldFileChoice) => Promise<void>
}

export function FilesPage({ files, onUpload, onResolve }: FilesPageProps) {
  return (
    <Page
      title="Load files"
      intro="Choose the cashiering, processor and bank files for one week. Loading a file twice changes nothing."
    >
      <UploadPanel onUpload={onUpload} />
      {files.length > 0 ? <FileList files={files} onResolve={onResolve} /> : null}
    </Page>
  )
}
