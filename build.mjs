import { execSync } from 'node:child_process'
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { rolldown } from 'rolldown'
import { dts } from 'rolldown-plugin-dts'

let failed = false

// --- Part 1: minimal repro ---
// `external-mod` is marked external below. Part 2 tests this more thoroughly
// against a real dependency, in the exact `@hono/zod-openapi` shape.
{
  const bundle = await rolldown({
    input: ['src/index.d.ts'],
    external: ['external-mod'],
    plugins: [dts({ dtsInput: true })],
  })
  const { output } = await bundle.generate({})
  const code = output[0].code

  console.log('--- part 1: minimal repro ---')
  console.log(code)

  const isExported = /export\s*\{[^}]*\bfoo\b[^}]*\}/.test(code)
  const hasDeclaration = code.includes('import foo = mod.foo')

  if (isExported && !hasDeclaration) {
    console.log(
      'BUG: `foo` is exported but its declaration (`import foo = mod.foo`) ' +
        'is missing from the output entirely — a dangling export with nothing backing it.',
    )
    failed = true
  } else {
    console.log('OK: `foo` kept its declaration.')
  }
}

// --- Part 2: does marking the dependency external fix it? ---
// Mirrors @hono/zod-openapi's exact pattern (`zod` as a peerDependency,
// `import * as zodModule from 'zod'; export import z = zodModule.z`) and
// builds it with tsdown three ways, to check whether external config changes
// anything.
{
  const variants = [
    {
      name: 'no external config (zod is a peerDependency, so tsdown auto-externalizes it)',
      config: { entry: 'src/real-world.ts', dts: { generator: 'oxc' } },
    },
    {
      name: "explicit `external: ['zod']` (the maintainer's suggested workaround)",
      config: { entry: 'src/real-world.ts', dts: { generator: 'oxc' }, external: ['zod'] },
    },
    {
      name: "`deps.neverBundle: ['zod']` (what tsdown says to use instead of `external`)",
      config: { entry: 'src/real-world.ts', dts: { generator: 'oxc' }, deps: { neverBundle: ['zod'] } },
    },
  ]

  console.log('\n--- part 2: does marking `zod` external fix it? ---')

  for (const { name, config } of variants) {
    writeFileSync(
      'tsdown.config.mjs',
      `import { defineConfig } from 'tsdown'\nexport default defineConfig(${JSON.stringify(config)})\n`,
    )
    rmSync('dist', { recursive: true, force: true })
    execSync('npx tsdown', { stdio: 'pipe' })

    const dtsOutput = existsSync('dist/real-world.d.mts')
      ? readFileSync('dist/real-world.d.mts', 'utf-8')
      : ''
    const hasNamespaceImport =
      dtsOutput.includes("import * as zodModule from 'zod'") ||
      dtsOutput.includes('import * as zodModule from "zod"')
    const hasImportEquals = dtsOutput.includes('import z = zodModule.z')

    console.log(`\n[${name}]`)
    console.log(dtsOutput.trim())

    if (hasImportEquals && !hasNamespaceImport) {
      console.log(
        'BUG: `import z = zodModule.z` survived, but the `zodModule` import it needs did not.',
      )
      failed = true
    } else {
      console.log('OK')
    }
  }

  rmSync('tsdown.config.mjs', { force: true })
  rmSync('dist', { recursive: true, force: true })
}

if (failed) {
  console.error('\nBUG REPRODUCED; see BUG lines above.')
  process.exit(1)
}

console.log('\nAll checks OK.')
