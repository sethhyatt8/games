import type { SmashCard, SmashResult } from './protocol'

const NUMBERS: Record<string, string> = {
  '1': 'one', '2': 'two', '3': 'three', '4': 'four', '5': 'five',
  '6': 'six', '7': 'seven', '8': 'eight', '9': 'nine', '10': 'ten',
}
const LITTLE = new Set(['the', 'a', 'an', 'and', 'of', 'n', 'in', 'on', 'to', 'with'])

function wordsOf(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/['’.]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean)
    .map((word) => NUMBERS[word] ?? word)
}

/** Letters and digits only, so spacing, capitals, accents and punctuation never matter. */
export function squash(text: string) {
  return wordsOf(text).join('')
}

/** The same without "the", "and" and friends, which people drop or add freely. */
function core(text: string) {
  const all = wordsOf(text)
  const big = all.filter((word) => !LITTLE.has(word))
  return (big.length > 0 ? big : all).join('')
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
function between(a: string, b: string) {
  return a && b ? distance(a, b) / Math.max(a.length, b.length) : 1
}
const gap = (guess: string, target: string) =>
  Math.min(between(squash(guess), squash(target)), between(core(guess), core(target)))

/** The consonant sounds in order: "cop toat" and "cop tote" both give "kptt". */
function sounds(text: string) {
  return core(text)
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
function sameSound(guess: string, target: string) {
  const heard = sounds(guess)
  return heard.length > 2 && heard === sounds(target) && gap(guess, target) <= 0.45
}

/** "Avengers: Endgame Show Host" can also be answered "Endgame Show Host". */
function versions(text: string) {
  const colon = text.lastIndexOf(':')
  return colon > 0 ? [text, text.slice(colon + 1)] : [text]
}

const closest = (guess: string, text: string) =>
  Math.min(...versions(text).map((version) => gap(guess, version)))

const CLOSE = 0.26
/** Made-up phrases have no official spelling, so they get more room. */
const CLOSE_NONSENSE = 0.36

const isPhrase = (guess: string, phrase: string) =>
  closest(guess, phrase) <= CLOSE || sameSound(guess, phrase)

/** Nearer to the swapped phrase than the ordinary one, so repeating yourself earns nothing. */
function isSwapped(guess: string, swapped: string, ordinary: string) {
  if (sameSound(guess, swapped) && sounds(guess) !== sounds(ordinary)) return true
  return closest(guess, swapped) <= CLOSE_NONSENSE && gap(guess, swapped) < gap(guess, ordinary)
}

function judgeSwap(card: SmashCard, one: string, two: string): number {
  const [first = '', second = ''] = card.parts
  return Number(isPhrase(one, first) && !(gap(one, second) < gap(one, first))) + Number(isSwapped(two, second, first))
}

const RESULTS: SmashResult[] = ['miss', 'half', 'full']

/** The game's best guess. People have the last word, with plus and minus. */
export function judge(card: SmashCard, texts: string[]): SmashResult {
  const [one = '', two = ''] = texts
  if (card.kind === 'swap') {
    let best = Math.max(judgeSwap(card, one, two), judgeSwap(card, two, one))
    // Both phrases typed into one box.
    const words = (two ? '' : one).split(/\s+/)
    for (let cut = 1; best < 2 && cut < words.length; cut += 1) {
      best = Math.max(best, judgeSwap(card, words.slice(0, cut).join(' '), words.slice(cut).join(' ')))
    }
    return RESULTS[best]!
  }

  const guess = texts.join(' ').trim()
  const [a = '', b = ''] = card.parts
  if (squash(guess) === squash(card.answer)) return 'full'
  const half = Math.min(closest(guess, a), closest(guess, b))
  const whole = Math.min(
    closest(guess, card.answer),
    // Both answers side by side means they knew it, even without the smash.
    closest(guess, `${a} ${b}`),
    closest(guess, `${b} ${a}`),
  )
  if (whole < half && (whole <= CLOSE || sameSound(guess, card.answer))) return 'full'
  return isPhrase(guess, a) || isPhrase(guess, b) ? 'half' : 'miss'
}
