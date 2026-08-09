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

## What it does

`src/index.d.ts` is a 6-line `.d.ts` file:

```ts
import * as mod from 'external-mod'

declare const other: number

import foo = mod.foo

export { other, foo }
```

`build.mjs` bundles it with `rolldown-plugin-dts` (`external-mod` marked
external, since it's a stand-in for any real npm package) and prints the
result.

## Expected output

```ts
import * as mod from "external-mod";
declare const other: number;
import foo = mod.foo;
export { foo, other };
```

## Actual output

```ts
import * as mod from "external-mod";
declare const other: number;
export { foo, other };
```

`import foo = mod.foo` is gone entirely. `foo` is still exported, but nothing
in the output declares it — a dangling export with no backing declaration.
`npm run repro` exits with code 1 and prints a `BUG REPRODUCED` message when
this happens.

## Why this matters

This is the same pattern `@hono/zod-openapi` uses to re-export zod's `z`
(`export import z = zodModule.z`), added in
[honojs/middleware#2069](https://github.com/honojs/middleware/pull/2069) to
fix a different, unrelated bug. Since `@hono/zod-openapi@1.5.2`, this
plugin's bug means every consumer of that package loses `z` type inference
under strict TypeScript. Reported at
[honojs/middleware#2078](https://github.com/honojs/middleware/issues/2078).
