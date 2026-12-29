import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'pca-challenge',
    compatibilityDate: '2026-12-17',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: '@tanstack/react-start/server-entry',
    observability: { enabled: true },
  },
})
