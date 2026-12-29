import { describe, expect, it } from 'vitest'

import { greet, greetingInput } from './greeting'

describe('greeting', () => {
  it('trims the name before greeting', () => {
    expect(greet(greetingInput.parse({ name: '  Ada ' }))).toBe('Hello, Ada')
  })

  it('rejects a blank name', () => {
    expect(greetingInput.safeParse({ name: ' ' }).success).toBe(false)
  })
})
