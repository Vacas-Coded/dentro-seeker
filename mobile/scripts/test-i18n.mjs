// i18n check (issue #16): every string literal passed to t() in src/ has a Spanish entry in src/i18n/es/*.ts, with the
// same {placeholders}. Uses the TypeScript parser (no app code runs). `npm test` runs it.
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'

const root = new URL('../src/', import.meta.url).pathname
const files = []
const walk = (d) => {
  for (const f of readdirSync(d)) {
    const p = join(d, f)
    if (statSync(p).isDirectory()) walk(p)
    else if (/\.tsx?$/.test(f)) files.push(p)
  }
}
walk(root)

const parse = (p) => ts.createSourceFile(p, readFileSync(p, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
const lit = (n) => (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) ? n.text : null)

const es = new Map()
for (const p of files.filter((f) => f.includes('/i18n/es/'))) {
  const visit = (n) => {
    if (ts.isPropertyAssignment(n)) {
      const k = ts.isIdentifier(n.name) ? n.name.text : lit(n.name)
      const v = lit(n.initializer)
      if (k != null && v != null) es.set(k, v)
    }
    ts.forEachChild(n, visit)
  }
  visit(parse(p))
}

const used = new Map()
const dynamic = []
for (const p of files.filter((f) => !f.includes('/i18n/'))) {
  const sf = parse(p)
  const visit = (n) => {
    if (
      ts.isCallExpression(n) &&
      ts.isIdentifier(n.expression) &&
      (n.expression.text === 't' || n.expression.text === 'tk') &&
      n.arguments.length
    ) {
      const s = lit(n.arguments[0])
      const where = `${p.slice(root.length)}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`
      if (s == null) {
        if (n.expression.text === 't') dynamic.push(where)
      } else if (!used.has(s)) used.set(s, where)
    }
    ts.forEachChild(n, visit)
  }
  visit(sf)
}

const ph = (s) =>
  [...s.matchAll(/\{(\w+)\}/g)]
    .map((m) => m[1])
    .sort()
    .join(',')
const missing = [...used].filter(([s]) => !es.has(s))
const badPh = [...used].filter(([s]) => es.has(s) && ph(s) !== ph(es.get(s)))
for (const [s, w] of missing) console.log(`✘ no Spanish for ${JSON.stringify(s)} (${w})`)
for (const [s, w] of badPh) console.log(`✘ placeholders differ for ${JSON.stringify(s)} (${w})`)
console.log(
  `${missing.length || badPh.length ? '✘' : '✔'} i18n: ${used.size} strings used, ${es.size} Spanish entries, ${missing.length} missing, ${badPh.length} placeholder mismatches, ${dynamic.length} t() calls with a non-literal key`,
)
if (missing.length || badPh.length) process.exit(1)
