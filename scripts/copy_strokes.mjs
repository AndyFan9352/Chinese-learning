// Copy Hanzi Writer stroke data for every character used by the built-in words
// into public/strokes/ so stroke animations work offline without a CDN.
// Data: hanzi-writer-data (Make Me a Hanzi, Arphic Public License).
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const root = new URL('..', import.meta.url).pathname
const src = join(root, 'node_modules', 'hanzi-writer-data')
const out = join(root, 'public', 'strokes')
const words = JSON.parse(readFileSync(join(root, 'public', 'data', 'hsk-words.json'), 'utf8'))
const chars = new Set(words.flatMap((w) => [...w.hanzi]).filter((c) => /\p{Script=Han}/u.test(c)))

rmSync(out, { recursive: true, force: true })
mkdirSync(out, { recursive: true })
let missing = []
for (const c of chars) {
  const f = join(src, `${c}.json`)
  if (existsSync(f)) copyFileSync(f, join(out, `${c}.json`))
  else missing.push(c)
}
copyFileSync(join(src, 'ARPHICPL.TXT'), join(out, 'ARPHICPL.TXT'))
console.log(`${readdirSync(out).length - 1} characters copied; missing: ${missing.join(' ') || 'none'}`)
