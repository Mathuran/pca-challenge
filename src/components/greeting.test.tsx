// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { Greeting } from '#/components/greeting'

afterEach(cleanup)

describe('Greeting', () => {
  it('shows the message as the page heading', () => {
    render(<Greeting message="Hello, Ada" />)

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Hello, Ada')
  })
})
