import { z } from 'zod'

export const greetingInput = z.object({ name: z.string().trim().min(1).max(80) })

export type GreetingInput = z.infer<typeof greetingInput>

export function greet({ name }: GreetingInput): string {
  return `Hello, ${name}`
}
