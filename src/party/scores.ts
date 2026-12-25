/** Score fixes made by hand, newest last, so Undo can take them back one at a time. */
export type ScoreFix = { playerId: string; delta: number }

type Scored = {
  players: Record<string, { score: number }>
  gains: Record<string, number>
  fixes: ScoreFix[]
}

export function fixScore<Room extends Scored>(room: Room, playerId: string, delta: number): Room {
  if (!room.players[playerId] || (delta !== 1 && delta !== -1)) return room
  return shift(room, playerId, delta, [...room.fixes, { playerId, delta }].slice(-40))
}

export function undoFix<Room extends Scored>(room: Room): Room {
  const last = room.fixes.at(-1)
  if (!last) return room
  const fixes = room.fixes.slice(0, -1)
  return room.players[last.playerId]
    ? shift(room, last.playerId, -last.delta, fixes)
    : { ...room, fixes }
}

function shift<Room extends Scored>(room: Room, id: string, delta: number, fixes: ScoreFix[]): Room {
  const player = room.players[id]!
  return {
    ...room,
    fixes,
    gains: { ...room.gains, [id]: (room.gains[id] ?? 0) + delta },
    players: { ...room.players, [id]: { ...player, score: player.score + delta } },
  }
}

export function normalizeFixes(raw: unknown): ScoreFix[] {
  const list = Array.isArray(raw) ? raw : typeof raw === 'object' && raw ? Object.values(raw) : []
  return list.filter(
    (fix): fix is ScoreFix =>
      typeof fix === 'object' &&
      fix !== null &&
      typeof (fix as ScoreFix).playerId === 'string' &&
      typeof (fix as ScoreFix).delta === 'number',
  )
}
