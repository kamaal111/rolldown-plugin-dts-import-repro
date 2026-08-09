import { rolldown } from 'rolldown'
import { dts } from 'rolldown-plugin-dts'

const bundle = await rolldown({
  input: ['src/index.d.ts'],
  external: ['external-mod'],
  plugins: [dts({ dtsInput: true })],
})
const { output } = await bundle.generate({})
const code = output[0].code

console.log('--- bundled output ---')
console.log(code)
console.log('----------------------')

const isExported = /export\s*\{[^}]*\bfoo\b[^}]*\}/.test(code)
const hasDeclaration = code.includes('import foo = mod.foo')

if (isExported && !hasDeclaration) {
  console.error(
    '\nBUG REPRODUCED: `foo` is exported but its declaration ' +
      '(`import foo = mod.foo`) is missing from the output entirely — ' +
      'a dangling export with nothing backing it.',
  )
  process.exit(1)
}

console.log('\nOK: `foo` kept its declaration.')
