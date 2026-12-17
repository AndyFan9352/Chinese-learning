import { fold } from './search'

/** Loose check of a typed Vietnamese meaning against the card's meaning. */
export function checkMeaning(input: string, meaning: string): boolean {
  const a = fold(input).replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim()
  if (a.length < 1) return false
  const parts = meaning
    .split(/[;,/]/)
    .map((p) => fold(p).replace(/\([^)]*\)/g, '').replace(/[^\p{L}\p{N} ]/gu, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean)
  return parts.some((p) => p === a || (a.length >= 2 && (p.includes(a) || a.includes(p))))
}
