import { SMASH_CARDS } from './cards'
import { judge } from './judge'
import { PACK_OPTIONS, type SmashCard, type SmashMessage } from './protocol'
import {
  applySmashMessage,
  cardById,
  cardsFor,
  emptySmashRoom,
  freshCards,
  joinSmashRoom,
  normalizeSmashRoom,
  roundName,
  type SmashRoom,
} from './roomLogic'

function check(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}
function ok(room: SmashRoom | { error: string }) {
  if ('error' in room) throw new Error(room.error)
  return room
}
const card = (answer: string): SmashCard => {
  const found = SMASH_CARDS.find((c) => c.answer.toLowerCase().includes(answer.toLowerCase()))
  check(found, `no card ${answer}`)
  return found
}

// Every card must accept its own answer, and never pay full marks for just half of it.
for (const c of SMASH_CARDS) {
  check(c.clues.length === 2 && c.parts.length === 2 && c.clues.every(Boolean), `${c.id} is complete`)
  if (c.kind === 'smash') {
    check(judge(c, [c.answer]) === 'full', `${c.id} accepts ${c.answer}`)
    check(judge(c, [c.answer.toLowerCase().replace(/[^a-z0-9& ]/g, '')]) === 'full', `${c.id} without punctuation`)
    for (const part of c.parts) check(judge(c, [part]) !== 'full', `${c.id} pays full for only ${part}`)
  } else {
    check(judge(c, c.parts) === 'full', `${c.id} accepts itself`)
    check(judge(c, [c.parts[0]!, c.parts[0]!]) === 'half', `${c.id} pays full for repeating ${c.parts[0]}`)
    check(judge(c, [c.parts[0]!, '']) === 'half', `${c.id} half`)
  }
  check(judge(c, ['no idea', 'pass']) === 'miss', `${c.id} pays for nonsense`)
}
check(judge(card('Endgame Show Host'), ['endgame show host']) === 'full', 'short title')
check(judge(card('Groot Beer'), ['root beer']) === 'half', 'root beer is only half')
check(judge(card('Yonduolingo'), ['yondulingo']) === 'full', 'typo')
check(judge(card('puck donned'), ['duck pond', 'puck dawned']) === 'full', 'sound-alike spelling')

check(judge(card('cop tote'), ['topcoat', 'cop toat']) === 'full', 'spelled by ear')
check(judge(card('cop tote'), ['top coat', 'top coat']) === 'half', 'not swapped')
check(judge(card('stole sewn'), ['soul stone', 'stole sown']) === 'full', 'sown for sewn')
check(judge(card('soul stone'), ['soul stone', 'sole stone']) === 'half', 'respelling the first phrase is not a swap')

check(judge(card('Groot Beer'), ['groot root beer']) === 'full', 'both answers, not smashed')
check(judge(card('cop tote'), ['cop tote', 'top coat']) === 'full', 'boxes the wrong way round')
check(judge(card('cop tote'), ['top coat and cop tote', '']) === 'full', 'both in one box')
check(judge(card('Groot Beer'), ['g']) === 'miss', 'one letter is nothing')

let now = 1_800_000_000_000
const say = (room: SmashRoom, id: string, m: SmashMessage) => ok(applySmashMessage(room, id, m, now))
let room = emptySmashRoom('tv', now)
for (const id of ['a', 'b', 'c']) {
  now += 1
  room = ok(joinSmashRoom(room, id, `P${id}`, now))
}
room = say(room, 'tv', { type: 'settings', settings: { style: 'both', pack: 'marvel', count: 5, seconds: 45 } })
room = say(room, 'a', { type: 'start' })
const right = (r: SmashRoom) => {
  const c = cardById(r.cardId)!
  return c.kind === 'smash' ? [c.answer] : c.parts
}
now += 1000
room = say(room, 'b', { type: 'answer', round: 1, texts: right(room) })
now += 1000
room = say(room, 'a', { type: 'answer', round: 1, texts: right(room) })
check(say(room, 'tv', { type: 'timesUp', round: 1 }) === room, 'no early finish')
const close = (r: SmashRoom) => {
  now += 5000
  return say(r, 'tv', { type: 'timesUp', round: r.round })
}
room = say(room, 'c', { type: 'answer', round: 1, texts: ['zzz', 'zzz'] })
check(room.phase === 'answering' && room.closing, 'everyone in: a moment to change your mind')
{
  const again = say(room, 'c', { type: 'change', round: 1 })
  check(!again.closing && !again.entries.c && again.deadlineMs === room.fullDeadlineMs, 'changing an answer gives the time back')
  check(close(again) === again, 'and the clue stays open')
  now -= 5000
}
{
  // b was first. After changing the answer, even from a phone whose clock runs slow, a is first.
  let moved = say(room, 'b', { type: 'change', round: 1 })
  now -= 1500
  moved = say(moved, 'b', { type: 'answer', round: 1, texts: right(room) })
  now += 1500
  moved = close(moved)
  now -= 5000
  check(moved.firstId === 'a' && moved.gains.a === 3 && moved.gains.b === 2, 'changing an answer sends you to the back')
}
check(room.library.played.length === 0, 'not used up until it is shown')
room = close(room)
check(room.phase === 'reveal' && room.firstId === 'b', 'fastest is first')
check(room.gains.b === 3 && room.gains.a === 2 && !room.gains.c, 'points')
check(room.library.played[0] === room.cardId && room.library.numbers.marvel === 1, 'shown clues are used up')

// Fixing scores by hand.
check(say(room, 'b', { type: 'fix', playerId: 'c', delta: 1 }) === room, 'only the TV or first player can fix scores')
let fixed = say(room, 'tv', { type: 'fix', playerId: 'c', delta: 1 })
fixed = say(fixed, 'a', { type: 'fix', playerId: 'c', delta: 1 })
fixed = say(fixed, 'tv', { type: 'fix', playerId: 'b', delta: -1 })
check(fixed.players.c?.score === 2 && fixed.players.b?.score === 2, 'plus and minus')
check(normalizeSmashRoom(JSON.parse(JSON.stringify(fixed)))?.fixes.length === 3, 'survives storage')
fixed = say(fixed, 'tv', { type: 'undo' })
check(fixed.players.b?.score === 3 && fixed.players.c?.score === 2, 'undo takes back the last one')
for (let i = 0; i < 4; i += 1) fixed = say(fixed, 'tv', { type: 'undo' })
check(fixed.players.c?.score === 0 && fixed.players.a?.score === 2, 'undo stops at the start')

const before = room.cardId
room = say(room, 'tv', { type: 'next', round: 1 })
check(cardById(room.cardId)!.kind !== cardById(before)!.kind, 'mixed games alternate')
check(room.fixes.length === 0, 'undo never reaches into an earlier clue')
{
  // A phone that has gone quiet for a minute still counts.
  let quiet = say(room, 'a', { type: 'answer', round: 2, texts: ['x', 'y'] })
  now += 60_000
  quiet = { ...quiet, deadlineMs: now + 40_000, fullDeadlineMs: now + 40_000 }
  quiet = say(quiet, 'b', { type: 'answer', round: 2, texts: ['x', 'y'] })
  check(!quiet.closing, 'does not close on a quiet phone')
  now -= 60_000
}
const skipped = room.cardId!
room = say(room, 'tv', { type: 'skip', round: 2 })
check(room.round === 2 && room.library.played.includes(skipped), 'skipped clues are used up too')
for (let r = 2; r <= 5; r += 1) {
  now += 60_000
  room = say(room, 'tv', { type: 'timesUp', round: r })
  check(room.phase === 'reveal', 'time runs out')
  room = say(room, 'tv', { type: 'next', round: r })
}
check(room.phase === 'finale' && new Set(room.usedCardIds).size === 6, 'five clues plus a skipped one, then the end')

// Play the whole set out: numbered rounds, and nothing twice.
const seen = [...room.usedCardIds]
for (let n = 2; ; n += 1) {
  room = say(room, 'tv', { type: 'backToLobby' })
  if (freshCards(room).length === 0) break
  check(roundName(room) === `Marvel ${n}`, `round ${n} is named`)
  room = say(room, 'tv', { type: 'start' })
  while (room.phase !== 'finale') {
    seen.push(room.cardId!)
    now += 60_000
    room = say(room, 'tv', { type: 'timesUp', round: room.round })
    room = say(room, 'tv', { type: 'next', round: room.round })
  }
  check(roundName(room) === `Marvel ${n}`, 'keeps its name to the end')
}
const all = cardsFor(room.settings).length
check(seen.length === all && new Set(seen).size === all, 'every clue once, none twice')
check('error' in applySmashMessage(room, 'tv', { type: 'start' }, now), 'a finished set cannot start')
check(say(room, 'a', { type: 'library', library: { played: [], numbers: {} } }) === room, 'phones cannot reset the list')
room = say(room, 'tv', { type: 'library', library: { played: [], numbers: {} } })
check(roundName(room) === 'Marvel 1' && freshCards(room).length === all, 'bringing a set back')
for (const pack of PACK_OPTIONS) {
  for (const style of ['smash', 'swap'] as const) {
    check(cardsFor({ style, pack, count: 15, seconds: 30 }).length > 0, `${pack} has ${style} cards`)
  }
}
console.log(`smash/roomLogic.test.ts passed (${SMASH_CARDS.length} cards)`)
