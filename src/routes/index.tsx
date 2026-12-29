import { createFileRoute } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'

import { Greeting } from '#/components/greeting'
import { greet, greetingInput } from '#/lib/greeting'

const getGreeting = createServerFn({ method: 'GET' })
  .validator(greetingInput)
  .handler(({ data }) => greet(data))

export const Route = createFileRoute('/')({
  loader: () => getGreeting({ data: { name: 'world' } }),
  component: Home,
})

function Home() {
  return <Greeting message={Route.useLoaderData()} />
}
