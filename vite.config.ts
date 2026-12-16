import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    assetsInlineLimit: 150_000,
    modulePreload: false,
  },
})
