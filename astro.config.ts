import { defineConfig } from 'astro/config'

export default defineConfig({
  build: { inlineStylesheets: 'never' },
  devToolbar: { enabled: false },
  server: { port: 4180 },
})
