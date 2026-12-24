import { SMASH_CARDS } from './cards'
import { judge } from './judge'
import type { SmashCard, SmashMessage } from './protocol'
import {
  applySmashMessage,
  cardById,
  cardsFor,
  emptySmashRoom,
  joinSmashRoom,
  normalizeSmashRoom,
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

let now = 1_800_000_000_000
const say = (room: SmashRoom, id: string, m: SmashMessage) => ok(applySmashMessage(room, id, m, now))
let room = emptySmashRoom('tv', now)
for (const id of ['a', 'b', 'c']) {
  now += 1
  room = ok(joinSmashRoom(room, id, `P${id}`, now))
}
room = say(room, 'tv', { type: 'settings', settings: { style: 'both', pack: 'marvel', count: 5, seconds: 45 } })
room = say(room, 'a', { type: 'start', avoidIds: [] })
const right = (r: SmashRoom) => {
  const c = cardById(r.cardId)!
  return c.kind === 'smash' ? [c.answer] : c.parts
}
now += 1000
room = say(room, 'b', { type: 'answer', round: 1, texts: right(room) })
now += 1000
room = say(room, 'a', { type: 'answer', round: 1, texts: right(room) })
check(say(room, 'tv', { type: 'timesUp', round: 1 }) === room, 'no early finish')
room = say(room, 'c', { type: 'answer', round: 1, texts: ['zzz', 'zzz'] })
check(room.phase === 'reveal' && room.firstId === 'b', 'fastest is first')
check(room.gains.b === 3 && room.gains.a === 2 && !room.gains.c, 'points')
check(say(room, 'b', { type: 'accept', round: 1, playerId: 'c' }) === room, 'only the TV or first player can accept')
const accepted = say(room, 'tv', { type: 'accept', round: 1, playerId: 'c' })
check(accepted.players.c?.score === 2 && accepted.players.b?.score === 3, 'accepted late answer')
check(say(accepted, 'tv', { type: 'accept', round: 1, playerId: 'c' }) === accepted, 'accept once')
check(normalizeSmashRoom(JSON.parse(JSON.stringify(accepted)))?.players.c?.score === 2, 'survives storage')
const before = room.cardId
room = say(room, 'tv', { type: 'next', round: 1, avoidIds: [] })
check(cardById(room.cardId)!.kind !== cardById(before)!.kind, 'mixed games alternate')
for (let r = 2; r <= 5; r += 1) {
  now += 60_000
  room = say(room, 'tv', { type: 'timesUp', round: r })
  check(room.phase === 'reveal', 'time runs out')
  room = say(room, 'tv', { type: 'next', round: r, avoidIds: [] })
}
check(room.phase === 'finale' && new Set(room.usedCardIds).size === 5, 'five different cards, then the end')
check(cardsFor({ style: 'swap', pack: 'office', count: 15, seconds: 30 }).length > 0, 'every pack has both styles')
console.log(`smash/roomLogic.test.ts passed (${SMASH_CARDS.length} cards)`)
