/**
 * What has already been played, shared by every TV. `played` holds clue ids and
 * `numbers` holds how many rounds each set has had, so the next one can be "Seinfeld 3".
 */
export type Library = { played: string[]; numbers: Record<string, number> }

export const EMPTY_LIBRARY: Library = { played: [], numbers: {} }

export function normalizeLibrary(raw: unknown): Library {
  const record = isRecord(raw) ? raw : {}
  const played = Array.isArray(record.played)
    ? record.played
    : isRecord(record.played)
      ? Object.values(record.played)
      : []
  return {
    played: played.filter((id): id is string => typeof id === 'string'),
    numbers: Object.fromEntries(
      Object.entries(isRecord(record.numbers) ? record.numbers : {}).filter(
        (pair): pair is [string, number] => typeof pair[1] === 'number',
      ),
    ),
  }
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
