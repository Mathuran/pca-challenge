import { Link } from '@tanstack/react-router'

const PAGES = [
  { to: '/', name: 'Card sales' },
  { to: '/deposits', name: 'Bank deposits' },
  { to: '/changes', name: 'What changed' },
] as const

export function SiteNav() {
  return (
    <nav aria-label="Main" className="border-b border-rule">
      <div className="mx-auto flex max-w-5xl flex-wrap gap-x-6 px-4 sm:px-8">
        {PAGES.map(({ to, name }) => (
          <Link
            key={to}
            to={to}
            className="border-b-2 py-3 hover:border-binder"
            activeProps={{ className: 'border-binder font-semibold' }}
            inactiveProps={{ className: 'border-transparent' }}
          >
            {name}
          </Link>
        ))}
      </div>
    </nav>
  )
}
