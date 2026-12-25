import { sanitizeName } from '../game/protocol'
import { EMPTY_LIBRARY, normalizeLibrary, type Library } from '../party/played'
import { fixScore, normalizeFixes, undoFix, type ScoreFix } from '../party/scores'
import { matchesReal, plain, tidy, titleCase } from './match'
import {
  DEFAULT_DICT_SETTINGS,
  DICT_GAME_ID,
  DICT_MAX_PLAYERS,
  DICT_MAX_TEXT,
  DICT_MIN_PLAYERS,
  GRACE_MS,
  POINTS,
  VOTE_SECONDS,
  sanitizeDictSettings,
  type DictEntry,
  type DictMessage,
  type DictOption,
  type DictPhase,
  type DictPlayer,
  type DictSettings,
} from './protocol'
import { DICT_WORDS, pickWord, wordById } from './words'

/** A phone this quiet has left, or is asleep in a pocket. Shorter gaps are just people thinking. */
const AWAY_MS = 120_000
/** Once everyone is in, there's this long to hit "Change it". */
const CLOSE_MS = 2500

export type DictRoom = {
  gameId: typeof DICT_GAME_ID
  phase: DictPhase
  /** The TV. It runs the room but is not a player. */
  hostId: string
  createdAt: number
  players: Record<string, DictPlayer>
  settings: DictSettings
  round: number
  wordId: string | null
  usedWordIds: string[]
  /** Words in this game. */
  total: number
  library: Library
  /** Whose phone started the game, or null for the TV. */
  startedBy: string | null
  deadlineMs: number | null
  /** The deadline before everyone finished early. */
  fullDeadlineMs: number | null
  closing: boolean
  entries: Record<string, DictEntry>
  options: DictOption[]
  votes: Record<string, string>
  gains: Record<string, number>
  fixes: ScoreFix[]
  revealedAtMs: number | null
}

export function emptyDictRoom(hostId: string, now: number): DictRoom {
  return {
    gameId: DICT_GAME_ID,
    phase: 'lobby',
    hostId,
    createdAt: now,
    players: {},
    settings: { ...DEFAULT_DICT_SETTINGS },
    round: 0,
    wordId: null,
    usedWordIds: [],
    total: 0,
    library: EMPTY_LIBRARY,
    startedBy: null,
    deadlineMs: null,
    fullDeadlineMs: null,
    closing: false,
    entries: {},
    options: [],
    votes: {},
    gains: {},
    fixes: [],
    revealedAtMs: null,
  }
}

/** Firebase drops empty objects and lists, so every field is rebuilt with a default. */
export function normalizeDictRoom(raw: unknown): DictRoom | null {
  if (!isRecord(raw) || raw.gameId !== DICT_GAME_ID || typeof raw.hostId !== 'string') return null
  if (!isPhase(raw.phase)) return null
  const players: Record<string, DictPlayer> = {}
  for (const [id, value] of Object.entries(isRecord(raw.players) ? raw.players : {})) {
    // A late heartbeat can leave a nameless stub behind after someone leaves.
    if (!isRecord(value) || typeof value.name !== 'string') continue
    players[id] = {
      id,
      name: value.name,
      score: asNumber(value.score) ?? 0,
      joinedAt: asNumber(value.joinedAt) ?? 0,
      seenAt: asNumber(value.seenAt) ?? 0,
    }
  }
  const entries: Record<string, DictEntry> = {}
  for (const [id, value] of Object.entries(isRecord(raw.entries) ? raw.entries : {})) {
    if (isRecord(value) && typeof value.text === 'string') {
      entries[id] = { text: value.text, real: value.real === true }
    }
  }
  return {
    gameId: DICT_GAME_ID,
    phase: raw.phase,
    hostId: raw.hostId,
    createdAt: asNumber(raw.createdAt) ?? 0,
    players,
    settings: sanitizeDictSettings(raw.settings),
    round: asNumber(raw.round) ?? 0,
    wordId: typeof raw.wordId === 'string' ? raw.wordId : null,
    usedWordIds: asList(raw.usedWordIds).filter((id): id is string => typeof id === 'string'),
    total: asNumber(raw.total) ?? 0,
    library: normalizeLibrary(raw.library),
    startedBy: typeof raw.startedBy === 'string' ? raw.startedBy : null,
    deadlineMs: asNumber(raw.deadlineMs),
    fullDeadlineMs: asNumber(raw.fullDeadlineMs),
    closing: raw.closing === true,
    entries,
    options: asList(raw.options).flatMap((value) =>
      isRecord(value) && typeof value.id === 'string' && typeof value.text === 'string'
        ? [
            {
              id: value.id,
              text: value.text,
              real: value.real === true,
              authorIds: asList(value.authorIds).filter((id): id is string => typeof id === 'string'),
            },
          ]
        : [],
    ),
    votes: onlyValues(raw.votes, (value): value is string => typeof value === 'string'),
    gains: onlyValues(raw.gains, (value): value is number => typeof value === 'number'),
    fixes: normalizeFixes(raw.fixes),
    revealedAtMs: asNumber(raw.revealedAtMs),
  }
}

export function sortedPlayers(room: DictRoom) {
  return Object.values(room.players).sort((a, b) => a.joinedAt - b.joinedAt || a.id.localeCompare(b.id))
}

export function rankedPlayers(room: DictRoom) {
  return Object.values(room.players).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name))
}

/** The first player to join gets a Next button too, so nobody has to walk to the TV. */
export function leaderId(room: DictRoom) {
  return sortedPlayers(room)[0]?.id ?? null
}

export function joinDictRoom(
  room: DictRoom,
  id: string,
  rawName: string,
  now: number,
): DictRoom | { error: string } {
  const name = sanitizeName(rawName)
  const mine = room.players[id]
  if (mine) {
    return { ...room, players: { ...room.players, [id]: { ...mine, name, seenAt: now } } }
  }
  const sameName = Object.values(room.players).find(
    (player) => player.name.toLowerCase() === name.toLowerCase(),
  )
  if (sameName) {
    if (now - sameName.seenAt < 20_000) {
      return { error: `Someone is already playing as ${sameName.name}. Pick another name.` }
    }
    return takeOver(room, sameName.id, id, now)
  }
  if (Object.keys(room.players).length >= DICT_MAX_PLAYERS) {
    return { error: `This room is full (${DICT_MAX_PLAYERS} players).` }
  }
  return {
    ...room,
    players: { ...room.players, [id]: { id, name, score: 0, joinedAt: now, seenAt: now } },
  }
}

/** Same person, new browser tab: move their score, answer and vote to the new id. */
function takeOver(room: DictRoom, oldId: string, newId: string, now: number): DictRoom {
  const move = <T>(map: Record<string, T>) =>
    Object.fromEntries(Object.entries(map).map(([id, value]) => [id === oldId ? newId : id, value]))
  const players = move(room.players)
  players[newId] = { ...players[newId]!, id: newId, seenAt: now }
  return {
    ...room,
    players,
    entries: move(room.entries),
    votes: move(room.votes),
    gains: move(room.gains),
    fixes: room.fixes.map((fix) => (fix.playerId === oldId ? { ...fix, playerId: newId } : fix)),
    options: room.options.map((option) => ({
      ...option,
      authorIds: option.authorIds.map((id) => (id === oldId ? newId : id)),
    })),
  }
}

export function applyDictMessage(
  room: DictRoom,
  senderId: string,
  message: DictMessage,
  now: number,
  random: () => number = Math.random,
): DictRoom | { error: string } {
  const isTv = senderId === room.hostId
  if (!isTv && !room.players[senderId]) return room
  const canRun = isTv || senderId === leaderId(room)

  switch (message.type) {
    case 'settings':
      if (!canRun || room.phase !== 'lobby') return room
      return { ...room, settings: sanitizeDictSettings(message.settings) }

    case 'library':
      if (!isTv || (room.phase !== 'lobby' && room.phase !== 'finale')) return room
      return { ...room, library: normalizeLibrary(message.library) }

    case 'start': {
      if (!canRun || (room.phase !== 'lobby' && room.phase !== 'finale')) return room
      if (Object.keys(room.players).length < DICT_MIN_PLAYERS) {
        return { error: `You need at least ${DICT_MIN_PLAYERS} players.` }
      }
      const players = Object.fromEntries(
        Object.values(room.players).map((player) => [player.id, { ...player, score: 0 }]),
      )
      const left = freshWords(room).length
      if (left === 0) return { error: 'You’ve played every word. Bring them back on the TV to play again.' }
      return beginRound(
        {
          ...room,
          players,
          round: 0,
          usedWordIds: [],
          total: Math.min(room.settings.rounds, left),
          startedBy: isTv ? null : (room.players[senderId]?.name ?? null),
        },
        now,
        random,
      )
    }

    case 'write': {
      const word = room.wordId ? wordById(room.wordId) : undefined
      if (isTv || room.phase !== 'writing' || message.round !== room.round || !word) return room
      if (room.entries[senderId]) return room
      const text = tidy(message.text.slice(0, DICT_MAX_TEXT))
      if (!plain(text)) return { error: 'Write a definition first.' }
      const real = matchesReal(text, word.definition)
      const next = { ...room, entries: { ...room.entries, [senderId]: { text, real } } }
      return settle(next, now)
    }

    case 'vote': {
      if (isTv || room.phase !== 'voting' || message.round !== room.round) return room
      if (room.votes[senderId] || room.entries[senderId]?.real) return room
      const option = room.options.find((item) => item.id === message.optionId)
      if (!option) return room
      if (option.authorIds.includes(senderId)) return { error: 'You can’t vote for your own.' }
      const next = { ...room, votes: { ...room.votes, [senderId]: option.id } }
      return settle(next, now)
    }

    case 'change': {
      if (message.round !== room.round) return room
      const reopened = { ...room, closing: false, deadlineMs: room.fullDeadlineMs }
      if (room.phase === 'writing' && room.entries[senderId] && !room.entries[senderId].real) {
        const entries = { ...room.entries }
        delete entries[senderId]
        return { ...reopened, entries }
      }
      if (room.phase === 'voting' && room.votes[senderId]) {
        const votes = { ...room.votes }
        delete votes[senderId]
        return { ...reopened, votes }
      }
      return room
    }

    case 'timesUp':
      if (message.round !== room.round || message.phase !== room.phase) return room
      if (room.phase === 'writing') {
        if (!room.deadlineMs || now < room.deadlineMs + GRACE_MS) return room
        return openVoting(room, now, random)
      }
      if (room.phase === 'voting') {
        if (!room.deadlineMs || now < room.deadlineMs + GRACE_MS) return room
        return reveal(room, now)
      }
      return room

    case 'newWord':
      if (!canRun || room.phase !== 'writing' || message.round !== room.round) return room
      {
        const next = retire(room)
        const left = freshWords(next).length
        if (left === 0) return { ...next, phase: 'finale', deadlineMs: null, closing: false }
        const round = room.round - 1
        return beginRound({ ...next, round, total: Math.min(room.total, round + left) }, now, random)
      }

    case 'fix':
      if (!canRun || (room.phase !== 'reveal' && room.phase !== 'finale')) return room
      return fixScore(room, message.playerId, message.delta)

    case 'undo':
      if (!canRun || (room.phase !== 'reveal' && room.phase !== 'finale')) return room
      return undoFix(room)

    case 'next':
      if (!canRun || room.phase !== 'reveal' || message.round !== room.round) return room
      if (room.round >= room.total || freshWords(room).length === 0) return { ...room, phase: 'finale', deadlineMs: null }
      return beginRound(room, now, random)

    case 'backToLobby':
      if (!canRun) return room
      return {
        ...emptyDictRoom(room.hostId, room.createdAt),
        settings: room.settings,
        library: room.library,
        players: Object.fromEntries(
          Object.values(room.players).map((player) => [player.id, { ...player, score: 0 }]),
        ),
      }

    case 'remove': {
      if (!canRun && message.playerId !== senderId) return room
      const players = { ...room.players }
      delete players[message.playerId]
      const next = { ...room, players }
      if (Object.keys(players).length === 0) return next
      return settle(next, now)
    }
  }
}

/** Words nobody has played yet. */
export function freshWords(room: Pick<DictRoom, 'library' | 'usedWordIds'>) {
  const gone = new Set([...room.library.played, ...room.usedWordIds])
  return DICT_WORDS.filter((word) => !gone.has(word.id))
}

/** A word leaves the pool for good once its meaning is shown or it's swapped out. */
function retire(room: DictRoom): DictRoom {
  if (!room.wordId || room.library.played.includes(room.wordId)) return room
  return { ...room, library: { ...room.library, played: [...room.library.played, room.wordId] } }
}

/** Everyone's in: close soon, but leave a moment to take an answer back. */
function settle(room: DictRoom, now: number): DictRoom {
  if (room.closing || !room.deadlineMs) return room
  const done =
    room.phase === 'writing'
      ? everyone(room, now, (id) => Boolean(room.entries[id]))
      : room.phase === 'voting' && everyone(room, now, (id) => hasVoted(room, id))
  return done ? { ...room, closing: true, deadlineMs: Math.min(room.deadlineMs, now + CLOSE_MS) } : room
}

export function hasVoted(room: DictRoom, id: string) {
  return Boolean(room.votes[id]) || room.entries[id]?.real === true
}

export function isAway(player: DictPlayer, now: number) {
  return now - player.seenAt > AWAY_MS
}

function everyone(room: DictRoom, now: number, done: (id: string) => boolean) {
  const players = Object.values(room.players)
  return players.some((player) => done(player.id)) &&
    players.every((player) => done(player.id) || isAway(player, now))
}

function beginRound(room: DictRoom, now: number, random: () => number): DictRoom {
  const word = pickWord(room.usedWordIds, room.library.played, random)
  if (!word) return { ...room, phase: 'finale', deadlineMs: null }
  return {
    ...room,
    phase: 'writing',
    round: room.round + 1,
    wordId: word.id,
    usedWordIds: [...room.usedWordIds, word.id],
    deadlineMs: now + room.settings.writeSeconds * 1000,
    fullDeadlineMs: now + room.settings.writeSeconds * 1000,
    closing: false,
    entries: {},
    options: [],
    votes: {},
    gains: {},
    fixes: [],
    revealedAtMs: null,
  }
}

function openVoting(room: DictRoom, now: number, random: () => number): DictRoom {
  const word = room.wordId ? wordById(room.wordId) : undefined
  if (!word) return room
  const fakes = new Map<string, DictOption>()
  for (const [playerId, entry] of Object.entries(room.entries)) {
    if (entry.real || !room.players[playerId]) continue
    const key = plain(entry.text)
    const same = fakes.get(key)
    if (same) same.authorIds.push(playerId)
    else fakes.set(key, { id: '', text: entry.text, authorIds: [playerId], real: false })
  }
  const options = shuffle(
    [...fakes.values(), { id: '', text: word.definition, authorIds: [], real: true }],
    random,
  ).map((option, index) => ({ ...option, text: titleCase(option.text), id: String.fromCharCode(65 + index) }))
  const next: DictRoom = {
    ...room,
    phase: 'voting',
    options,
    votes: {},
    deadlineMs: now + VOTE_SECONDS * 1000,
    fullDeadlineMs: now + VOTE_SECONDS * 1000,
    closing: false,
  }
  // Nothing to choose between if nobody wrote a fake.
  return fakes.size === 0 ? reveal(next, now) : next
}

function reveal(room: DictRoom, now: number): DictRoom {
  const gains: Record<string, number> = {}
  const give = (id: string, points: number) => {
    if (room.players[id]) gains[id] = (gains[id] ?? 0) + points
  }
  for (const [id, entry] of Object.entries(room.entries)) {
    if (entry.real) give(id, POINTS.wroteReal)
  }
  for (const [voterId, optionId] of Object.entries(room.votes)) {
    const option = room.options.find((item) => item.id === optionId)
    if (!option || !room.players[voterId]) continue
    if (option.real) give(voterId, POINTS.foundReal)
    for (const authorId of option.authorIds) give(authorId, POINTS.fooledOne)
  }
  return {
    ...retire(room),
    phase: 'reveal',
    deadlineMs: null,
    closing: false,
    revealedAtMs: now,
    gains,
    players: Object.fromEntries(
      Object.values(room.players).map((player) => [
        player.id,
        { ...player, score: player.score + (gains[player.id] ?? 0) },
      ]),
    ),
  }
}

/** Fakes that fooled somebody, smallest catch first, then the real one last. */
export function revealOrder(room: DictRoom) {
  const catches = (option: DictOption) =>
    Object.values(room.votes).filter((id) => id === option.id).length
  const fakes = room.options
    .filter((option) => !option.real && catches(option) > 0)
    .sort((a, b) => catches(a) - catches(b))
  return [...fakes, ...room.options.filter((option) => option.real)]
}

function shuffle<T>(items: T[], random: () => number) {
  const list = [...items]
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[list[i], list[j]] = [list[j]!, list[i]!]
  }
  return list
}

function isPhase(value: unknown): value is DictPhase {
  return ['lobby', 'writing', 'voting', 'reveal', 'finale'].includes(value as string)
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

function onlyValues<T>(raw: unknown, check: (value: unknown) => value is T): Record<string, T> {
  if (!isRecord(raw)) return {}
  return Object.fromEntries(
    Object.entries(raw).filter((pair): pair is [string, T] => check(pair[1])),
  )
}
