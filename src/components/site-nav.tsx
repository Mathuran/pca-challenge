import { Link } from '@tanstack/react-router'

const LINK = 'border-b-2 py-3 hover:border-binder'

export function SiteNav() {
  return (
    <nav aria-label="Main" className="border-b border-rule">
      <div className="mx-auto flex max-w-5xl gap-6 px-4 sm:px-8">
        <Link
          to="/"
          className={LINK}
          activeProps={{ className: 'border-binder font-semibold' }}
          inactiveProps={{ className: 'border-transparent' }}
        >
          Card sales
        </Link>
        <Link
          to="/deposits"
          className={LINK}
          activeProps={{ className: 'border-binder font-semibold' }}
          inactiveProps={{ className: 'border-transparent' }}
        >
          Bank deposits
        </Link>
      </div>
    </nav>
  )
}
