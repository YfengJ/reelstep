import { build } from 'vite'
import { readFileSync } from 'node:fs'
await build({
  configFile: false,
  publicDir: false,
  build: {
    emptyOutDir: false,
    lib: { entry: 'src/playwright.ts', formats: ['es'], fileName: () => 'reelstep.mjs' },
    minify: false,
    target: 'node22',
    rolldownOptions: {
      external: ['node:fs/promises'],
      output: { banner: '/*\n' + readFileSync('LICENSE', 'utf8') + '*/' },
    },
  },
})
