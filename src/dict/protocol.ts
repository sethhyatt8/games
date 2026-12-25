import type { Library } from '../party/played'

export const DICT_GAME_ID = 'dictionary'
export const DICT_GAME_TITLE = 'Dictionary'
export const DICT_MIN_PLAYERS = 2
export const DICT_MAX_PLAYERS = 8
export const DICT_MAX_TEXT = 110
export const ROUND_OPTIONS = [3, 5, 8] as const
export const WRITE_SECONDS_OPTIONS = [60, 90, 120] as const
export const VOTE_SECONDS = 45

export const POINTS = { foundReal: 2, fooledOne: 1, wroteReal: 3 } as const

/** Phones send whatever is typed or picked when time runs out, so each phase waits this long. */
export const GRACE_MS = 1800
/** How long each answer stays in the spotlight during the reveal. */
export const REVEAL_STEP_MS = 3600

export type DictSettings = { rounds: number; writeSeconds: number }
export const DEFAULT_DICT_SETTINGS: DictSettings = { rounds: 5, writeSeconds: 90 }

export type DictPhase = 'lobby' | 'writing' | 'voting' | 'reveal' | 'finale'

export type DictPlayer = {
  id: string
  name: string
  score: number
  joinedAt: number
  seenAt: number
}

export type DictEntry = { text: string; real: boolean }

export type DictOption = {
  id: string
  text: string
  /** Empty for the real definition. Two names if two players wrote the same thing. */
  authorIds: string[]
  real: boolean
}

export type DictMessage =
  | { type: 'settings'; settings: DictSettings }
  | { type: 'library'; library: Library }
  | { type: 'start' }
  | { type: 'write'; round: number; text: string }
  | { type: 'vote'; round: number; optionId: string }
  | { type: 'change'; round: number }
  | { type: 'timesUp'; round: number; phase: DictPhase }
  | { type: 'newWord'; round: number }
  | { type: 'fix'; playerId: string; delta: number }
  | { type: 'undo' }
  | { type: 'next'; round: number }
  | { type: 'backToLobby' }
  | { type: 'remove'; playerId: string }

export function sanitizeDictSettings(raw: unknown): DictSettings {
  const record = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  return {
    rounds: pick(ROUND_OPTIONS, record.rounds, DEFAULT_DICT_SETTINGS.rounds),
    writeSeconds: pick(WRITE_SECONDS_OPTIONS, record.writeSeconds, DEFAULT_DICT_SETTINGS.writeSeconds),
  }
}

function pick(options: readonly number[], value: unknown, fallback: number) {
  return typeof value === 'number' && options.includes(value) ? value : fallback
}
