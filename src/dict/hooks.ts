import { REVEAL_STEP_MS, VOTE_SECONDS } from './protocol'
import { revealOrder, type DictRoom } from './roomLogic'

export function secondsLeft(room: DictRoom, time: number) {
  if (!room.deadlineMs) return 0
  const most = room.phase === 'voting' ? VOTE_SECONDS : room.settings.writeSeconds
  return Math.min(most, Math.max(0, Math.ceil((room.deadlineMs - time) / 1000)))
}

/** Which answer is in the spotlight. `done` means the scores can be shown. */
export function revealProgress(room: DictRoom, time: number) {
  const order = revealOrder(room)
  const step = Math.floor((time - (room.revealedAtMs ?? time)) / REVEAL_STEP_MS)
  return { option: order[Math.min(Math.max(step, 0), order.length - 1)], done: step >= order.length }
}
