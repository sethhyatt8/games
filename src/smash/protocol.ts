import type { Library } from '../party/played'

export const SMASH_GAME_ID = 'smash'
export const SMASH_GAME_TITLE = 'Answer Smash'
export const SMASH_MIN_PLAYERS = 1
export const SMASH_MAX_PLAYERS = 8
export const SMASH_MAX_TEXT = 90

export const STYLE_OPTIONS = ['smash', 'swap', 'both'] as const
export const PACK_OPTIONS = ['mix', 'geography', 'music', 'seinfeld', 'office', 'bell', 'marvel'] as const
export const COUNT_OPTIONS = [5, 10, 15] as const
export const SECONDS_OPTIONS = [30, 45, 60] as const

export type SmashKind = 'smash' | 'swap'
export type SmashStyle = (typeof STYLE_OPTIONS)[number]
export type SmashPack = (typeof PACK_OPTIONS)[number]

export const STYLE_NAMES: Record<SmashStyle, string> = {
  smash: 'Smashes',
  swap: 'Spoonerisms',
  both: 'Both',
}
export const PACK_NAMES: Record<SmashPack, string> = {
  mix: 'Mix',
  geography: 'Geography',
  music: 'Music',
  seinfeld: 'Seinfeld',
  office: 'The Office',
  bell: 'Saved by the Bell',
  marvel: 'Marvel',
}

export type SmashCard = {
  id: string
  kind: SmashKind
  pack: SmashPack
  clues: string[]
  /** The two answers before they collide, or the phrase and its spoonerism. */
  parts: string[]
  answer: string
}

/** Both halves right, one half right, and a bonus for the first player with both. */
export const SMASH_POINTS = { full: 2, half: 1, first: 1 } as const

export type SmashSettings = {
  style: SmashStyle
  pack: SmashPack
  count: number
  seconds: number
}
export const DEFAULT_SMASH_SETTINGS: SmashSettings = {
  style: 'both',
  pack: 'mix',
  count: 10,
  seconds: 45,
}

export type SmashPhase = 'lobby' | 'answering' | 'reveal' | 'finale'
export type SmashPlayer = { id: string; name: string; score: number; joinedAt: number; seenAt: number }
export type SmashEntry = { texts: string[]; at: number }
export type SmashResult = 'full' | 'half' | 'miss'

export type SmashMessage =
  | { type: 'settings'; settings: SmashSettings }
  | { type: 'library'; library: Library }
  | { type: 'start' }
  | { type: 'answer'; round: number; texts: string[] }
  | { type: 'change'; round: number }
  | { type: 'timesUp'; round: number }
  | { type: 'skip'; round: number }
  | { type: 'fix'; playerId: string; delta: number }
  | { type: 'undo' }
  | { type: 'next'; round: number }
  | { type: 'backToLobby' }
  | { type: 'remove'; playerId: string }

export function sanitizeSmashSettings(raw: unknown): SmashSettings {
  const record = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const pick = <T>(options: readonly T[], value: unknown, fallback: T) =>
    options.includes(value as T) ? (value as T) : fallback
  return {
    style: pick(STYLE_OPTIONS, record.style, DEFAULT_SMASH_SETTINGS.style),
    pack: pick(PACK_OPTIONS, record.pack, DEFAULT_SMASH_SETTINGS.pack),
    count: pick<number>(COUNT_OPTIONS, record.count, DEFAULT_SMASH_SETTINGS.count),
    seconds: pick<number>(SECONDS_OPTIONS, record.seconds, DEFAULT_SMASH_SETTINGS.seconds),
  }
}
