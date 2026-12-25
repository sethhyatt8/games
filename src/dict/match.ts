const FILLER = new Set(
  ('a an the to of or and in on at by for with from into out up is are be being been that which who whom whose ' +
    'someone somebody person people thing something you your they their it its his her when while as ' +
    'relating having used very act state quality one kind type').split(' '),
)

function stem(word: string) {
  return word.replace(/(ings?|ures?|ed|ers?|es|s|e)$/, (end) => (word.length - end.length >= 3 ? '' : end))
}

export function plain(text: string) {
  return text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

function keyWords(text: string) {
  return new Set(
    plain(text)
      .split(' ')
      .filter((word) => word && !FILLER.has(word))
      .map(stem),
  )
}

/** True when a player has, in effect, written the real definition. */
export function matchesReal(guess: string, real: string) {
  if (plain(guess) === plain(real)) return true
  const mine = keyWords(guess)
  const truth = keyWords(real)
  if (mine.size === 0 || truth.size === 0) return false
  let shared = 0
  for (const word of mine) if (truth.has(word)) shared += 1
  return shared / truth.size >= 0.75 && shared / mine.size >= 0.6
}

const INITIALS = /\b(Tv|Dj|Uk|Usa|Ceo|Dvd|Fbi|Cia|Nba|Nfl|Diy|Bbq|Gps|Dna|Ufo|Atm)\b/g

/**
 * Every Word Starts With A Capital, so nobody's typing habits, and nothing about the real
 * definition, stands out on the voting screen.
 */
export function titleCase(text: string) {
  return text
    .toLowerCase()
    .replace(/(^|[\s\-–—/("“‘'])(\p{L})/gu, (_all, before: string, letter: string) => before + letter.toUpperCase())
    .replace(INITIALS, (word) => word.toUpperCase())
}

/** Capital first letter and no closing period, so the real one can't be spotted by its typing. */
export function tidy(text: string) {
  const clean = text.replace(/\s+/g, ' ').trim().replace(/[.\s]+$/, '')
  return clean.charAt(0).toUpperCase() + clean.slice(1)
}
