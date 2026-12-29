import { TanStackDevtools } from '@tanstack/react-devtools'
import { HeadContent, Outlet, Scripts, createRootRoute, useRouter } from '@tanstack/react-router'
import { TanStackRouterDevtoolsPanel } from '@tanstack/react-router-devtools'
import { createServerFn, useServerFn } from '@tanstack/react-start'

import { OutdatedNotice } from '#/components/outdated-notice'
import { Page } from '#/components/page'
import { SiteHeader } from '#/components/site-header'
import { reportService } from '#/server/services'

import { recalculate } from './-recalculate'

import appCss from '../styles.css?url'

const getHeader = createServerFn({ method: 'GET' }).handler(() => reportService.header())

export const Route = createRootRoute({
  head: () => ({
    meta: [
      {
        charSet: 'utf-8',
      },
      {
        name: 'viewport',
        content: 'width=device-width, initial-scale=1',
      },
      {
        title: 'Card reconciliation',
      },
    ],
    links: [
      {
        rel: 'icon',
        href: 'data:image/svg+xml,%3Csvg xmlns=%22http://www.w3.org/2000/svg%22/%3E',
      },
      {
        rel: 'stylesheet',
        href: appCss,
      },
    ],
  }),
  loader: () => getHeader(),
  component: Layout,
  shellComponent: RootDocument,
})

function Layout() {
  const header = Route.useLoaderData()
  const router = useRouter()
  const runAgain = useServerFn(recalculate)

  return (
    <>
      <SiteHeader header={header} />
      {header.outdated ? (
        <Page title="Results need recalculating">
          <OutdatedNotice
            onRecalculate={async () => {
              await runAgain()
              await router.invalidate()
            }}
          />
        </Page>
      ) : (
        <Outlet />
      )}
    </>
  )
}

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <TanStackDevtools
          config={{
            position: 'bottom-right',
          }}
          plugins={[
            {
              name: 'Tanstack Router',
              render: <TanStackRouterDevtoolsPanel />,
            },
          ]}
        />
        <Scripts />
      </body>
    </html>
  )
}
