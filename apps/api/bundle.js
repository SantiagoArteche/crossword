// Packs the Vercel function and its packages into one file. Vercel cannot `require()` ES modules,
// which is how @nestjs/throttler (CommonJS) loads Nest (ES modules).
import { build } from 'esbuild';

await build({
  entryPoints: ['dist/serverless.js'],
  outfile: 'dist/function.js',
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  sourcemap: true,
  keepNames: true,
  // Never loaded in production: the development database and optional parts of Nest.
  external: [
    '@electric-sql/pglite',
    'drizzle-orm/pglite',
    '@nestjs/microservices',
    '@nestjs/websockets',
  ],
  // CommonJS packages still need `require` for the modules built into Node.
  banner: {
    js: "import { createRequire as nodeRequire } from 'node:module';\nconst require = nodeRequire(import.meta.url);",
  },
});
