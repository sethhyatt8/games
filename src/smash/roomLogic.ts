import { sanitizeName } from '../game/protocol'
import { SMASH_CARDS } from './cards'
import { judge, squash } from './judge'
import {
  DEFAULT_SMASH_SETTINGS,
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

const AWAY_MS = 45_000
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
  deadlineMs: number | null
  entries: Record<string, SmashEntry>
  results: Record<string, SmashResult>
  gains: Record<string, number>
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
    deadlineMs: null,
    entries: {},
    results: {},
    gains: {},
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

/** Small packs can run out before the chosen length. */
export function gameLength(settings: SmashSettings) {
  return Math.min(settings.count, cardsFor(settings).length)
}

function pickCard(room: SmashRoom, avoidIds: string[], random: () => number): SmashCard | undefined {
  const all = cardsFor(room.settings)
  const unused = all.filter((card) => !room.usedCardIds.includes(card.id))
  const fresh = unused.filter((card) => !avoidIds.includes(card.id))
  let pool = fresh.length > 0 ? fresh : unused.length > 0 ? unused : all
  if (room.settings.style === 'both') {
    // Alternate, so a mixed game doesn't clump.
    const last = cardById(room.usedCardIds.at(-1) ?? null)?.kind
    const other = pool.filter((card) => card.kind !== last)
    if (last && other.length > 0) pool = other
  }
  return pool[Math.floor(random() * pool.length)]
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
    deadlineMs: asNumber(raw.deadlineMs),
    entries,
    results: only(raw.results, (v): v is SmashResult => v === 'full' || v === 'half' || v === 'miss'),
    gains: only(raw.gains, (v): v is number => typeof v === 'number'),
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

    case 'start':
      if (!canRun || (room.phase !== 'lobby' && room.phase !== 'finale')) return room
      if (Object.keys(room.players).length === 0) return { error: 'You need at least one player.' }
      return deal({ ...resetScores(room), round: 0, usedCardIds: [] }, message.avoidIds, now, random)

    case 'answer': {
      if (isTv || room.phase !== 'answering' || room.entries[senderId]) return room
      const texts = message.texts
        .slice(0, 2)
        .map((text) => text.slice(0, SMASH_MAX_TEXT).replace(/\s+/g, ' ').trim())
      if (!texts.some((text) => squash(text))) return { error: 'Type an answer first.' }
      const next = { ...room, entries: { ...room.entries, [senderId]: { texts, at: now } } }
      return allIn(next, now) ? reveal(next) : next
    }

    case 'timesUp':
      if (room.phase !== 'answering' || !room.deadlineMs) return room
      return now < room.deadlineMs + SMASH_GRACE_MS ? room : reveal(room)

    case 'skip':
      if (!canRun || room.phase !== 'answering') return room
      return deal({ ...room, round: room.round - 1 }, message.avoidIds, now, random)

    case 'accept': {
      // The room decides an answer was right after all.
      if (!canRun || room.phase !== 'reveal' || !room.entries[message.playerId]) return room
      if (!room.players[message.playerId] || room.results[message.playerId] === 'full') return room
      return score(room, { ...room.results, [message.playerId]: 'full' })
    }

    case 'next':
      if (!canRun || room.phase !== 'reveal') return room
      if (room.round >= gameLength(room.settings)) return { ...room, phase: 'finale' }
      return deal(room, message.avoidIds, now, random)

    case 'backToLobby':
      if (!canRun) return room
      return {
        ...emptySmashRoom(room.hostId, room.createdAt),
        settings: room.settings,
        players: resetScores(room).players,
      }

    case 'remove': {
      if (!canRun && message.playerId !== senderId) return room
      const players = { ...room.players }
      delete players[message.playerId]
      const next = { ...room, players }
      return room.phase === 'answering' && allIn(next, now) ? reveal(next) : next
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

function deal(room: SmashRoom, avoidIds: string[], now: number, random: () => number): SmashRoom {
  const card = pickCard(room, avoidIds, random)
  if (!card) return room
  return {
    ...room,
    phase: 'answering',
    round: room.round + 1,
    cardId: card.id,
    usedCardIds: [...room.usedCardIds, card.id],
    deadlineMs: now + room.settings.seconds * 1000,
    entries: {},
    results: {},
    gains: {},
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
  return score({ ...room, phase: 'reveal', deadlineMs: null }, results)
}

/** Recounts the round from scratch, so accepting an answer can also move the speed bonus. */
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
        { ...p, score: p.score - (room.gains[p.id] ?? 0) + (gains[p.id] ?? 0) },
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
