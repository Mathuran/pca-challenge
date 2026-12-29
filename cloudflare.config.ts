import { bindings, defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'pca-challenge',
    compatibilityDate: '2026-12-17',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    observability: { enabled: true },
    env: {
      DB: bindings.d1({ id: '00000000-0000-4000-8000-000000000001', name: 'pca-challenge' }),
    },
  },
})
