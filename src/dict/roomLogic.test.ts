import { matchesReal, tidy, titleCase } from './match'
import { applyDictMessage, emptyDictRoom, joinDictRoom, normalizeDictRoom, freshWords, revealOrder, type DictRoom } from './roomLogic'
import type { DictMessage } from './protocol'
import { DICT_WORDS, pickWord, wordById } from './words'

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
function ok(room: DictRoom | { error: string }): DictRoom {
  if ('error' in room) throw new Error(room.error)
  return room
}
const same = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    typeof v === 'object' && v && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  )
let now = 1_800_000_000_000
const say = (room: DictRoom, id: string, message: DictMessage) => ok(applyDictMessage(room, id, message, now))
const wire = (room: DictRoom) => {
  // What Firebase does: drop empty objects and lists.
  const strip = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.length ? v.map(strip) : null
    if (typeof v === 'object' && v) {
      const e = Object.entries(v).map(([k, x]) => [k, strip(x)] as const).filter(([, x]) => x !== null)
      return e.length ? Object.fromEntries(e) : null
    }
    return v
  }
  const back = normalizeDictRoom(strip(room))
  check(back, 'room survives storage')
  check(same(back) === same(room), 'storage changes nothing')
  return back
}

let room = emptyDictRoom('tv', now)
check('error' in applyDictMessage(room, 'tv', { type: 'start' }, now), 'needs players')
for (const [id, name] of [['a', 'Ann'], ['b', 'Bob'], ['c', 'Cy'], ['d', 'Di']] as const) {
  now += 1
  room = ok(joinDictRoom(room, id, name, now))
}
check('error' in joinDictRoom(room, 'x', 'ann', now), 'no duplicate names')
check(applyDictMessage(room, 'b', { type: 'start' }, now) === room, 'only TV or first player starts')
room = wire(say(room, 'a', { type: 'start' }))
const real = wordById(room.wordId!)!.definition
room = say(room, 'a', { type: 'write', round: 1, text: 'a small angry hat.' })
check(room.entries.a?.text === 'A small angry hat', 'typing tidied')
room = say(room, 'b', { type: 'write', round: 1, text: 'A SMALL, angry hat' })
room = say(room, 'c', { type: 'write', round: 1, text: 'Soup for one' })
check(say(room, 'tv', { type: 'timesUp', round: 1, phase: 'writing' }) === room, 'cannot end early')
room = wire(say(room, 'd', { type: 'write', round: 1, text: real }))
check(room.phase === 'writing' && room.closing, 'a moment to change your mind')
{
  const again = say(room, 'c', { type: 'change', round: 1 })
  check(!again.closing && !again.entries.c && again.deadlineMs === room.fullDeadlineMs, 'taking an answer back')
  check(say(room, 'd', { type: 'change', round: 1 }) === room, 'whoever wrote the real one cannot change it')
}
const close = (r: DictRoom) => {
  now += 5000
  return say(r, 'tv', { type: 'timesUp', round: r.round, phase: r.phase as 'writing' | 'voting' })
}
room = wire(close(room))
check(room.options.every((o) => o.text === titleCase(o.text)), 'every option has the same capitals')
check(room.phase === 'voting' && room.options.length === 3, 'same fakes merge, real answer not doubled')
const hat = room.options.find((o) => o.authorIds.length === 2)!
const soup = room.options.find((o) => o.text === 'Soup For One')!
const truth = room.options.find((o) => o.real)!
check('error' in applyDictMessage(room, 'a', { type: 'vote', round: 1, optionId: hat.id }, now), 'no self votes')
check(say(room, 'd', { type: 'vote', round: 1, optionId: truth.id }) === room, 'whoever wrote the real one sits out')
room = say(room, 'a', { type: 'vote', round: 1, optionId: truth.id })
room = say(room, 'b', { type: 'vote', round: 1, optionId: soup.id })
room = wire(say(room, 'c', { type: 'vote', round: 1, optionId: hat.id }))
check(room.phase === 'voting' && room.closing, 'votes can change too')
check(!say(room, 'c', { type: 'change', round: 1 }).votes.c, 'vote taken back')
room = wire(close(room))
check(room.phase === 'reveal', 'reveals once all votes are in')
check(JSON.stringify([room.gains.a, room.gains.b, room.gains.c, room.gains.d]) === '[3,1,1,3]', 'points')
check(room.library.played.includes(room.wordId!), 'the word is used up')
check(say(say(room, 'tv', { type: 'fix', playerId: 'b', delta: 1 }), 'a', { type: 'undo' }).players.b?.score === 1, 'fix and undo')
check(revealOrder(room).at(-1)?.real, 'real one shown last')
check(say(room, 'tv', { type: 'next', round: 9 }) === room, 'stale taps ignored')

room = say(room, 'tv', { type: 'next', round: 1 })
const before = room.wordId
room = say(room, 'tv', { type: 'newWord', round: 2 })
check(room.round === 2 && room.wordId !== before, 'new word keeps the round')
{
  let late = say(room, 'a', { type: 'write', round: 2, text: 'A very late bus' })
  now += 100_000
  late = say(late, 'tv', { type: 'timesUp', round: 2, phase: 'writing' })
  now += 46_000
  check(say(late, 'tv', { type: 'timesUp', round: 2, phase: 'voting' }) === late, 'waits for last-second votes')
  now += 1_000
  check(say(late, 'tv', { type: 'timesUp', round: 2, phase: 'voting' }).phase === 'reveal', 'then moves on')
  now -= 147_000
}
now += 30_000
const back = ok(joinDictRoom(room, 'a2', 'Ann', now))
check(back.players.a2?.score === 3 && !back.players.a, 'rejoining keeps the score')
now += 90_000
room = say(back, 'tv', { type: 'timesUp', round: 2, phase: 'writing' })
check(room.phase === 'reveal', 'nobody wrote: straight to the answer')
for (let r = 2; r < 5; r += 1) {
  room = say(room, 'tv', { type: 'next', round: r })
  now += 200_000
  room = say(room, 'tv', { type: 'timesUp', round: room.round, phase: 'writing' })
}
room = wire(say(room, 'tv', { type: 'next', round: 5 }))
check(room.phase === 'finale', 'ends after five')

check(matchesReal('smells like a goat', 'Smelling like a goat'), 'reworded real')
check(matchesReal('fear of failing', 'Fear of failure'), 'fear of failing')
check(matchesReal('breakfast', 'Relating to breakfast'), 'one word')
check(!matchesReal('a goat with a hat', 'Smelling like a goat'), 'one shared word is not enough')
check(!matchesReal('fear of spoons', 'Fear of failure'), 'different fear')
check(!matchesReal('eating breakfast twice', 'Relating to breakfast'), 'near miss')
check(titleCase('a pie NOBODY ordered (on TV)') === 'A Pie Nobody Ordered (On TV)', 'title case')
check(titleCase('A BIG HAT') === 'A Big Hat' && titleCase('half-eaten pie') === 'Half-Eaten Pie', 'caps lock')
check(tidy('  hello   there. ') === 'Hello there', 'tidy')
for (const a of DICT_WORDS) for (const b of DICT_WORDS) {
  check(a === b || !matchesReal(a.definition, b.definition), `${a.word} and ${b.word} mean the same`)
}
for (let game = 0; game < 300; game += 1) {
  const used: string[] = []
  for (let i = 0; i < 8; i += 1) used.push(pickWord(used)!.id)
  const pairs = used.map((id) => wordById(id)!.pair).filter(Boolean)
  check(new Set(used).size === 8 && new Set(pairs).size === pairs.length, 'no repeats or look-alike pairs')
}
{
  let left = say(say(room, 'tv', { type: 'backToLobby' }), 'tv', {
    type: 'library',
    library: { played: DICT_WORDS.slice(2).map((w) => w.id), numbers: { words: 3 } },
  })
  check(freshWords(left).length === 2, 'two words left')
  left = wire(say(left, 'tv', { type: 'start' }))
  check(left.total === 2, 'a shorter game when words run low')
}
console.log('dict/roomLogic.test.ts passed')
