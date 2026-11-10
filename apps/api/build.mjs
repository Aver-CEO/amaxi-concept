// Сборка API в dist/: свой код и пакеты @amaxi/* собираются в бандл,
// внешние зависимости (fastify, pg, drizzle-orm, zod) остаются в node_modules.
import { build } from 'esbuild'

const externalDeps = {
  name: 'external-deps',
  setup(b) {
    b.onResolve({ filter: /^[^./]/ }, (args) => {
      if (args.kind === 'entry-point' || args.path.startsWith('@amaxi/') || /^[A-Za-z]:[\\/]/.test(args.path)) return undefined
      return { path: args.path, external: true }
    })
  },
}

await build({
  entryPoints: { server: 'src/server.ts', migrate: 'src/db/migrate.ts' },
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  plugins: [externalDeps],
  logLevel: 'info',
})
