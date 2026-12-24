import { useEffect, useState } from 'react'

export function useTick(now: () => number) {
  const [time, setTime] = useState(now)
  useEffect(() => {
    const id = window.setInterval(() => setTime(now()), 250)
    return () => window.clearInterval(id)
  }, [now])
  return time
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
