/**
 * Builds the 3D effects for the game pages (plain scripts, no bundler of their own):
 * src/fx3d/engine.js + three.js -> public/fx3d/kru-fx3d.js. Run `npm run fx3d` after changing the engine.
 */
import { resolve } from 'node:path'
import { build } from 'vite'

const root = resolve(import.meta.dirname, '..')
await build({
  configFile: false,
  publicDir: false,
  logLevel: 'warn',
  build: {
    lib: { entry: resolve(root, 'src/fx3d/engine.js'), formats: ['es'], fileName: () => 'kru-fx3d.js' },
    outDir: resolve(root, 'public/fx3d'),
    emptyOutDir: false,
    minify: true,
  },
})
