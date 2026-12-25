import { sanitizeName } from '../game/protocol'
import { SMASH_CARDS } from './cards'
import { judge, squash } from './judge'
import { EMPTY_LIBRARY, normalizeLibrary, type Library } from '../party/played'
import { fixScore, normalizeFixes, undoFix, type ScoreFix } from '../party/scores'
import {
  DEFAULT_SMASH_SETTINGS,
  PACK_NAMES,
  SMASH_GAME_ID,
  SMASH_MAX_PLAYERS,
  SMASH_MAX_TEXT,
  SMASH_POINTS,
  sanitizeSmashSettings,
  type SmashCard,
  type SmashEntry,
  type SmashMessage,
  type SmashPhase,
  type SmashPlayer,
  type SmashResult,
  type SmashSettings,
} from './protocol'

/** A phone this quiet has left, or is asleep in a pocket. Shorter gaps are just people thinking. */
const AWAY_MS = 120_000
/** Once everyone has answered, there's this long to hit "Change it". */
const CLOSE_MS = 2500
/** Phones send whatever is typed when time runs out, so the reveal waits this long for it. */
export const SMASH_GRACE_MS = 1800

export type SmashRoom = {
  gameId: typeof SMASH_GAME_ID
  phase: SmashPhase
  hostId: string
  createdAt: number
  players: Record<string, SmashPlayer>
  settings: SmashSettings
  round: number
  cardId: string | null
  usedCardIds: string[]
  /** Clues in this round. */
  total: number
  setNumber: number
  library: Library
  /** Whose phone started the game, or null for the TV. */
  startedBy: string | null
  deadlineMs: number | null
  /** The deadline before everyone finished early. */
  fullDeadlineMs: number | null
  /** Everyone has answered and the clue is about to close. */
  closing: boolean
  entries: Record<string, SmashEntry>
  results: Record<string, SmashResult>
  gains: Record<string, number>
  fixes: ScoreFix[]
  /** First player with the whole answer this round. */
  firstId: string | null
}

export function emptySmashRoom(hostId: string, now: number): SmashRoom {
  return {
    gameId: SMASH_GAME_ID,
    phase: 'lobby',
    hostId,
    createdAt: now,
    players: {},
    settings: { ...DEFAULT_SMASH_SETTINGS },
    round: 0,
    cardId: null,
    usedCardIds: [],
    total: 0,
    setNumber: 1,
    library: EMPTY_LIBRARY,
    startedBy: null,
    deadlineMs: null,
    fullDeadlineMs: null,
    closing: false,
    entries: {},
    results: {},
    gains: {},
    fixes: [],
    firstId: null,
  }
}

export function cardById(id: string | null) {
  return SMASH_CARDS.find((card) => card.id === id)
}

export function cardsFor(settings: SmashSettings) {
  return SMASH_CARDS.filter(
    (card) =>
      card.pack === settings.pack && (settings.style === 'both' || card.kind === settings.style),
  )
}

/** Clues in the chosen set that nobody has seen yet. */
export function freshCards(room: Pick<SmashRoom, 'settings' | 'library' | 'usedCardIds'>) {
  const gone = new Set([...room.library.played, ...room.usedCardIds])
  return cardsFor(room.settings).filter((card) => !gone.has(card.id))
}

/** "Seinfeld 2": this round while playing, or the next one in the lobby. */
export function roundName(room: SmashRoom) {
  const { pack } = room.settings
  return `${PACK_NAMES[pack]} ${room.phase === 'lobby' ? nextNumber(room) : room.setNumber}`
}

const nextNumber = (room: SmashRoom) => (room.library.numbers[room.settings.pack] ?? 0) + 1

function pickCard(room: SmashRoom, random: () => number): SmashCard | undefined {
  let pool = freshCards(room)
  if (room.settings.style === 'both') {
    // Alternate, so a mixed game doesn't clump.
    const last = cardById(room.usedCardIds.at(-1) ?? null)?.kind
    const other = pool.filter((card) => card.kind !== last)
    if (last && other.length > 0) pool = other
  }
  return pool[Math.floor(random() * pool.length)]
}

/** A clue leaves the pool for good once its answer is shown or it's skipped. */
function retire(room: SmashRoom): SmashRoom {
  if (!room.cardId || room.library.played.includes(room.cardId)) return room
  return {
    ...room,
    library: {
      played: [...room.library.played, room.cardId],
      numbers: { ...room.library.numbers, [room.settings.pack]: room.setNumber },
    },
  }
}

export function normalizeSmashRoom(raw: unknown): SmashRoom | null {
  if (!isRecord(raw) || raw.gameId !== SMASH_GAME_ID || typeof raw.hostId !== 'string') return null
  if (!['lobby', 'answering', 'reveal', 'finale'].includes(raw.phase as string)) return null
  const players: Record<string, SmashPlayer> = {}
  for (const [id, value] of Object.entries(isRecord(raw.players) ? raw.players : {})) {
    if (!isRecord(value) || typeof value.name !== 'string') continue
    players[id] = {
      id,
      name: value.name,
      score: asNumber(value.score) ?? 0,
      joinedAt: asNumber(value.joinedAt) ?? 0,
      seenAt: asNumber(value.seenAt) ?? 0,
    }
  }
  const entries: Record<string, SmashEntry> = {}
  for (const [id, value] of Object.entries(isRecord(raw.entries) ? raw.entries : {})) {
    if (!isRecord(value)) continue
    entries[id] = {
      texts: asList(value.texts).filter((text): text is string => typeof text === 'string'),
      at: asNumber(value.at) ?? 0,
    }
  }
  return {
    gameId: SMASH_GAME_ID,
    phase: raw.phase as SmashPhase,
    hostId: raw.hostId,
    createdAt: asNumber(raw.createdAt) ?? 0,
    players,
    settings: sanitizeSmashSettings(raw.settings),
    round: asNumber(raw.round) ?? 0,
    cardId: typeof raw.cardId === 'string' ? raw.cardId : null,
    usedCardIds: asList(raw.usedCardIds).filter((id): id is string => typeof id === 'string'),
    total: asNumber(raw.total) ?? 0,
    setNumber: asNumber(raw.setNumber) ?? 1,
    library: normalizeLibrary(raw.library),
    startedBy: typeof raw.startedBy === 'string' ? raw.startedBy : null,
    deadlineMs: asNumber(raw.deadlineMs),
    fullDeadlineMs: asNumber(raw.fullDeadlineMs),
    closing: raw.closing === true,
    entries,
    results: only(raw.results, (v): v is SmashResult => v === 'full' || v === 'half' || v === 'miss'),
    gains: only(raw.gains, (v): v is number => typeof v === 'number'),
    fixes: normalizeFixes(raw.fixes),
    firstId: typeof raw.firstId === 'string' ? raw.firstId : null,
  }
}

const sorted = (room: SmashRoom) =>
  Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))

export const smashPlayers = sorted
export const smashLeaderId = (room: SmashRoom) => sorted(room)[0]?.id ?? null
export const smashRanked = (room: SmashRoom) =>
  Object.values(room.players).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
export const smashAway = (player: SmashPlayer, now: number) => now - player.seenAt > AWAY_MS

export function joinSmashRoom(
  room: SmashRoom,
  id: string,
  rawName: string,
  now: number,
): SmashRoom | { error: string } {
  const name = sanitizeName(rawName)
  const mine = room.players[id]
  if (mine) return { ...room, players: { ...room.players, [id]: { ...mine, name, seenAt: now } } }
  const same = Object.values(room.players).find((p) => p.name.toLowerCase() === name.toLowerCase())
  if (same) {
    if (now - same.seenAt < 20_000) {
      return { error: `Someone is already playing as ${same.name}. Pick another name.` }
    }
    // Same person in a new tab: carry over their score and answer.
    const move = <T>(map: Record<string, T>) =>
      Object.fromEntries(Object.entries(map).map(([key, value]) => [key === same.id ? id : key, value]))
    return {
      ...room,
      players: { ...move(room.players), [id]: { ...same, id, seenAt: now } },
      entries: move(room.entries),
      results: move(room.results),
      gains: move(room.gains),
      firstId: room.firstId === same.id ? id : room.firstId,
      fixes: room.fixes.map((fix) => (fix.playerId === same.id ? { ...fix, playerId: id } : fix)),
    }
  }
  if (Object.keys(room.players).length >= SMASH_MAX_PLAYERS) {
    return { error: `This room is full (${SMASH_MAX_PLAYERS} players).` }
  }
  return {
    ...room,
    players: { ...room.players, [id]: { id, name, score: 0, joinedAt: now, seenAt: now } },
  }
}

export function applySmashMessage(
  room: SmashRoom,
  senderId: string,
  message: SmashMessage,
  now: number,
  random: () => number = Math.random,
): SmashRoom | { error: string } {
  const isTv = senderId === room.hostId
  if (!isTv && !room.players[senderId]) return room
  const canRun = isTv || senderId === smashLeaderId(room)
  if ('round' in message && message.round !== room.round) return room

  switch (message.type) {
    case 'settings':
      if (!canRun || room.phase !== 'lobby') return room
      return { ...room, settings: sanitizeSmashSettings(message.settings) }

    case 'library':
      if (!isTv || (room.phase !== 'lobby' && room.phase !== 'finale')) return room
      return { ...room, library: normalizeLibrary(message.library) }

    case 'start': {
      if (!canRun || (room.phase !== 'lobby' && room.phase !== 'finale')) return room
      if (Object.keys(room.players).length === 0) return { error: 'You need at least one player.' }
      const ready: SmashRoom = {
        ...resetScores(room),
        round: 0,
        usedCardIds: [],
        fixes: [],
        setNumber: nextNumber(room),
        startedBy: isTv ? null : (room.players[senderId]?.name ?? null),
      }
      const left = freshCards(ready).length
      if (left === 0) return { error: `You’ve played every ${PACK_NAMES[room.settings.pack]} clue. Pick another set.` }
      return deal({ ...ready, total: Math.min(room.settings.count, left) }, now, random)
    }

    case 'answer': {
      if (isTv || room.phase !== 'answering' || room.entries[senderId]) return room
      const texts = message.texts
        .slice(0, 2)
        .map((text) => text.slice(0, SMASH_MAX_TEXT).replace(/\s+/g, ' ').trim())
      if (!texts.some((text) => squash(text))) return { error: 'Type an answer first.' }
      // Finishing order is the order answers arrive, so changing yours sends you to the back.
      const at = Math.max(now, ...Object.values(room.entries).map((entry) => entry.at + 1))
      return settle({ ...room, entries: { ...room.entries, [senderId]: { texts, at } } }, now)
    }

    case 'change': {
      if (room.phase !== 'answering' || !room.entries[senderId]) return room
      const entries = { ...room.entries }
      delete entries[senderId]
      return { ...room, entries, closing: false, deadlineMs: room.fullDeadlineMs }
    }

    case 'timesUp':
      if (room.phase !== 'answering' || !room.deadlineMs) return room
      return now < room.deadlineMs + SMASH_GRACE_MS ? room : reveal(room)

    case 'skip': {
      if (!canRun || room.phase !== 'answering') return room
      const next = retire(room)
      const left = freshCards(next).length
      if (left === 0) return { ...next, phase: 'finale', deadlineMs: null, closing: false }
      const round = room.round - 1
      return deal({ ...next, round, total: Math.min(room.total, round + left) }, now, random)
    }

    case 'fix':
      if (!canRun || (room.phase !== 'reveal' && room.phase !== 'finale')) return room
      return fixScore(room, message.playerId, message.delta)

    case 'undo':
      if (!canRun || (room.phase !== 'reveal' && room.phase !== 'finale')) return room
      return undoFix(room)

    case 'next':
      if (!canRun || room.phase !== 'reveal') return room
      if (room.round >= room.total || freshCards(room).length === 0) return { ...room, phase: 'finale' }
      return deal(room, now, random)

    case 'backToLobby':
      if (!canRun) return room
      return {
        ...emptySmashRoom(room.hostId, room.createdAt),
        settings: room.settings,
        library: room.library,
        players: resetScores(room).players,
      }

    case 'remove': {
      if (!canRun && message.playerId !== senderId) return room
      const players = { ...room.players }
      delete players[message.playerId]
      const next = { ...room, players }
      return room.phase === 'answering' ? settle(next, now) : next
    }
  }
}

function resetScores(room: SmashRoom): SmashRoom {
  return {
    ...room,
    players: Object.fromEntries(Object.values(room.players).map((p) => [p.id, { ...p, score: 0 }])),
  }
}

function allIn(room: SmashRoom, now: number) {
  const players = Object.values(room.players)
  return players.some((p) => room.entries[p.id]) &&
    players.every((p) => room.entries[p.id] || smashAway(p, now))
}

/** Everyone's in: close soon, but leave a moment to take an answer back. */
function settle(room: SmashRoom, now: number): SmashRoom {
  if (room.closing || !room.deadlineMs || !allIn(room, now)) return room
  return { ...room, closing: true, deadlineMs: Math.min(room.deadlineMs, now + CLOSE_MS) }
}

function deal(room: SmashRoom, now: number, random: () => number): SmashRoom {
  const card = pickCard(room, random)
  if (!card) return room
  return {
    ...room,
    phase: 'answering',
    round: room.round + 1,
    cardId: card.id,
    usedCardIds: [...room.usedCardIds, card.id],
    deadlineMs: now + room.settings.seconds * 1000,
    fullDeadlineMs: now + room.settings.seconds * 1000,
    closing: false,
    entries: {},
    results: {},
    gains: {},
    fixes: [],
    firstId: null,
  }
}

function reveal(room: SmashRoom): SmashRoom {
  const card = cardById(room.cardId)
  if (!card) return room
  const results = Object.fromEntries(
    Object.entries(room.entries)
      .filter(([id]) => room.players[id])
      .map(([id, entry]) => [id, judge(card, entry.texts)]),
  )
  return score({ ...retire(room), phase: 'reveal', deadlineMs: null, closing: false }, results)
}

function score(room: SmashRoom, results: Record<string, SmashResult>): SmashRoom {
  const firstId =
    Object.keys(results)
      .filter((id) => results[id] === 'full')
      .sort((a, b) => room.entries[a]!.at - room.entries[b]!.at || a.localeCompare(b))[0] ?? null
  const gains: Record<string, number> = {}
  for (const [id, result] of Object.entries(results)) {
    const points =
      (result === 'full' ? SMASH_POINTS.full : result === 'half' ? SMASH_POINTS.half : 0) +
      (id === firstId ? SMASH_POINTS.first : 0)
    if (points > 0) gains[id] = points
  }
  return {
    ...room,
    results,
    gains,
    firstId,
    players: Object.fromEntries(
      Object.values(room.players).map((p) => [
        p.id,
        { ...p, score: p.score + (gains[p.id] ?? 0) },
      ]),
    ),
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function asNumber(value: unknown) {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}
function asList(value: unknown): unknown[] {
  if (Array.isArray(value)) return value
  return isRecord(value) ? Object.values(value) : []
}
function only<T>(raw: unknown, check: (value: unknown) => value is T): Record<string, T> {
  if (!isRecord(raw)) return {}
  return Object.fromEntries(Object.entries(raw).filter((pair): pair is [string, T] => check(pair[1])))
}
