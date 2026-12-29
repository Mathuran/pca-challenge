import { Link } from '@tanstack/react-router'
import { Upload } from 'lucide-react'

import { buttonVariants } from '#/components/ui/button-variants'
import { formatDay } from '#/lib/shared/dates'
import type { Header } from '#/lib/shared/report'

const linkProps = {
  className: 'flex min-h-11 items-center border-b-2 text-sm',
  activeProps: { className: 'border-primary font-semibold text-ink' },
  inactiveProps: { className: 'border-transparent text-muted hover:text-ink' },
}

function dataRange({ from, through, bankThrough }: Header): string {
  const sales =
    from === null || through === null ? '' : `Data ${formatDay(from)} to ${formatDay(through)}`
  const bank = bankThrough === null ? '' : `bank to ${formatDay(bankThrough)}`
  return [sales, bank].filter(Boolean).join(' · ')
}

export function SiteHeader({ header }: { header: Header }) {
  return (
    <header className="border-b border-divider bg-surface">
      <div className="mx-auto flex max-w-[1280px] flex-wrap items-center gap-x-6 gap-y-2 px-4 py-2 sm:px-12">
        <strong>Card reconciliation</strong>
        <nav aria-label="Main" className="flex gap-x-5">
          <Link to="/" {...linkProps}>
            Overview
          </Link>
          <Link to="/actions" {...linkProps}>
            Action list
          </Link>
          {header.firstStore === null ? null : (
            <Link to="/stores/$store" params={{ store: header.firstStore }} {...linkProps}>
              Stores
            </Link>
          )}
        </nav>
        <span className="ml-auto text-xs text-muted">{dataRange(header)}</span>
        <Link to="/files" className={buttonVariants()}>
          <Upload className="size-4" />
          Load files
        </Link>
      </div>
    </header>
  )
}
