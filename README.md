# `rolldown-plugin-dts` import-equals repro

Minimal reproduction for a bug in `rolldown-plugin-dts@0.27.1` (also present on
`main`/`0.28.0`): bundling a `.d.ts` that uses `import x = a.b` (the TypeScript
"import-equals" form aliasing an existing namespace binding) silently drops
that declaration from the output, while still listing it in the final
`export { ... }`.

## Run it

```sh
npm install
npm run repro
```

`npm run repro` runs two checks and exits with code 1 if either reproduces
the bug.

## Part 1: minimal repro

`src/index.d.ts` is a 6-line `.d.ts` file:

```ts
import * as mod from 'external-mod'

declare const other: number

import foo = mod.foo

export { other, foo }
```

`build.mjs` bundles it with `rolldown-plugin-dts` (`external-mod` marked
external, since it's a stand-in for any real npm package).

Expected output:
```ts
import * as mod from "external-mod";
declare const other: number;
import foo = mod.foo;
export { foo, other };
```

Actual output:
```ts
import * as mod from "external-mod";
declare const other: number;
export { foo, other };
```

`import foo = mod.foo` is gone entirely. `foo` is still exported, but nothing
in the output declares it, a dangling export with no backing declaration.

`external-mod` is already marked external above (`external: ['external-mod']`),
and the bug still happens.

## Part 2: does marking the dependency external fix it?

No. This part mirrors the exact shape `@hono/zod-openapi` uses
(`src/real-world.ts`: `import * as zodModule from 'zod'; export import z = zodModule.z`,
with `zod` as a `peerDependency`) and builds it with `tsdown` three ways:

1. No external config at all (`zod` is auto-externalized as a peer dependency
   anyway).
2. Explicit `external: ['zod']`.
3. `deps.neverBundle: ['zod']` (what `tsdown` tells you to use instead of
   `external`).

All three produce the identical broken output, `import z = zodModule.z;`
with no `import * as zodModule from 'zod'` above it. Marking the dependency
external, by either mechanism, does not change the result.

## Why this matters

This is the same pattern `@hono/zod-openapi` uses to re-export zod's `z`
(`export import z = zodModule.z`), added in
[honojs/middleware#2069](https://github.com/honojs/middleware/pull/2069) to
fix a different, unrelated bug. Since `@hono/zod-openapi@1.5.2`, this
plugin's bug means every consumer of that package loses `z` type inference
under strict TypeScript. Reported at
[honojs/middleware#2078](https://github.com/honojs/middleware/issues/2078).
