import { useEffect, useState } from 'react'
import { REVEAL_STEP_MS, VOTE_SECONDS } from './protocol'
import { revealOrder, type DictRoom } from './roomLogic'

export function useTick(now: () => number) {
  const [time, setTime] = useState(now)
  useEffect(() => {
    const id = window.setInterval(() => setTime(now()), 250)
    return () => window.clearInterval(id)
  }, [now])
  return time
}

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

/** Keeps the screen from going to sleep mid-game, where the browser allows it. */
export function useStayAwake() {
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    let stopped = false
    async function hold() {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      try {
        const next = await navigator.wakeLock.request('screen')
        if (stopped) void next.release()
        else lock = next
      } catch {
        // Low battery or an older browser. The game still works.
      }
    }
    void hold()
    document.addEventListener('visibilitychange', hold)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', hold)
      void lock?.release()
    }
  }, [])
}
