import type { SmashCard, SmashResult } from './protocol'

const NUMBERS: Record<string, string> = {
  '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five',
  '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten',
}

/** Letters and digits only, so spacing, capitals, accents and punctuation never matter. */
export function squash(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/\b\d+\b/g, (n) => NUMBERS[n] ?? n)
    .replace(/^\s*(the|an|a)\s+/, '')
    .replace(/[^a-z0-9]/g, '')
}

export function distance(a: string, b: string) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i += 1) {
    const next = [i]
    for (let j = 1; j <= b.length; j += 1) {
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]!
}

/** 0 is perfect, 1 is nothing alike. */
function gap(guess: string, target: string) {
  const a = squash(guess)
  const b = squash(target)
  if (!a || !b) return 1
  return distance(a, b) / Math.max(a.length, b.length)
}

/** "Avengers: Endgame Show Host" can also be answered "Endgame Show Host". */
function versions(text: string) {
  const colon = text.lastIndexOf(':')
  return colon > 0 ? [text, text.slice(colon + 1)] : [text]
}

const closest = (guess: string, text: string) =>
  Math.min(...versions(text).map((version) => gap(guess, version)))

/** The consonant sounds in order: "cop toat" and "cop tote" both give "kptt". */
function sounds(text: string) {
  return squash(text)
    .replace(/ph/g, 'f')
    .replace(/^kn|gn/g, 'n')
    .replace(/wr/g, 'r')
    .replace(/ck|q|c(?![eiyh])/g, 'k')
    .replace(/c(?=[eiy])|z/g, 's')
    .replace(/gh/g, '')
    .replace(/([a-z])\1/g, '$1')
    .replace(/[aeiouyw]/g, '')
}

/** Spelled differently, but it would sound right out loud. */
function soundsRight(guess: string, target: string, ordinary: string) {
  const heard = sounds(guess)
  return heard.length > 1 && heard === sounds(target) && heard !== sounds(ordinary) && gap(guess, target) <= 0.5
}

const CLOSE = 0.2
/** Made-up phrases have no official spelling, so they get more room. */
const CLOSE_NONSENSE = 0.34

export function judge(card: SmashCard, texts: string[]): SmashResult {
  if (card.kind === 'swap') {
    const [first = '', second = ''] = card.parts
    const right = [
      closest(texts[0] ?? '', first) <= CLOSE,
      // Repeating the ordinary phrase doesn't count as the swapped one.
      (closest(texts[1] ?? '', second) <= CLOSE_NONSENSE &&
        gap(texts[1] ?? '', second) < gap(texts[1] ?? '', first)) ||
        soundsRight(texts[1] ?? '', second, first),
    ].filter(Boolean).length
    return right === 2 ? 'full' : right === 1 ? 'half' : 'miss'
  }
  const guess = texts[0] ?? ''
  // "The Bear Grylls" is the whole answer, "Bear Grylls" only half, so check with "the" still on.
  const exact = (text: string) => squash(`x ${text}`)
  if (exact(guess) === exact(card.answer)) return 'full'
  const whole = closest(guess, card.answer)
  const half = Math.min(...card.parts.map((part) => closest(guess, part)))
  if (whole <= CLOSE && whole < half) return 'full'
  return half <= CLOSE ? 'half' : 'miss'
}
