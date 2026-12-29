import type { ReactNode } from 'react'

interface PageProps {
  title: string
  intro?: string | undefined
  back?: ReactNode
  children: ReactNode
}

export function Page({ title, intro, back, children }: PageProps) {
  return (
    <main className="mx-auto max-w-[1280px] space-y-5 px-4 py-8 sm:px-12">
      <header>
        {back}
        <h1 className="text-3xl font-bold text-balance">{title}</h1>
        {intro === undefined ? null : <p className="mt-2 text-muted">{intro}</p>}
      </header>
      {children}
    </main>
  )
}
