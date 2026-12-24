import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isFirebaseConfigured, rtdbListen, rtdbSet, rtdbTransaction } from '../game/rtdb'
import type { DictMessage } from './protocol'
import {
  applyDictMessage,
  emptyDictRoom,
  joinDictRoom,
  normalizeDictRoom,
  type DictRoom,
} from './roomLogic'

const HEARTBEAT_MS = 8000
const SEEN_KEY = 'games-dict-seen'

export type DictSession = { roomCode: string; name: string; role: 'tv' | 'player' }

function tabId() {
  const key = 'games-tab-id'
  const existing = sessionStorage.getItem(key)
  if (existing) return existing
  const id = crypto.randomUUID()
  sessionStorage.setItem(key, id)
  return id
}

/** Words this TV has already shown, so the next game night starts with new ones. */
export function seenWordIds(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function rememberWord(id: string) {
  const list = seenWordIds()
  if (list.includes(id)) return
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...list, id].slice(-200)))
  } catch {
    // Private browsing: words may repeat, nothing else breaks.
  }
}

export function useDictRoom({ roomCode, name, role }: DictSession) {
  const [room, setRoom] = useState<DictRoom | null>(null)
  const [fatal, setFatal] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const selfId = useMemo(() => tabId(), [])
  /** Server clock minus this device's clock, so every countdown agrees. */
  const offset = useRef(0)
  const joined = useRef(false)
  const path = `games/${roomCode}`

  const now = useCallback(() => Date.now() + offset.current, [])

  useEffect(() => {
    if (!isFirebaseConfigured()) return
    let stopped = false
    joined.current = false

    const show = (data: unknown) => {
      if (stopped) return
      const next = normalizeDictRoom(data)
      if (!next) return
      if (joined.current && role === 'player' && !next.players[selfId]) {
        setFatal('You’re no longer in this room.')
        return
      }
      if (role === 'tv' && next.wordId) rememberWord(next.wordId)
      setRoom(next)
    }

    async function syncClock() {
      const before = Date.now()
      const response = await rtdbSet(`${path}/clock/${selfId}`, { '.sv': 'timestamp' })
      const after = Date.now()
      const server: unknown = response.ok ? await response.json() : null
      if (typeof server === 'number' && after - before < 3000) {
        offset.current = server - (before + after) / 2
      }
    }

    async function enter() {
      let problem = 'Room not found. Check the code on the TV.'
      const result = await rtdbTransaction(path, (current) => {
        const existing = normalizeDictRoom(current)
        if (role === 'tv') {
          if (existing?.hostId === selfId) return existing
          if (current && isRecent(current, now())) {
            problem = 'That room code is already in use. Go back and start a new one.'
            return undefined
          }
          return emptyDictRoom(selfId, now())
        }
        if (!existing) return undefined
        const next = joinDictRoom(existing, selfId, name, now())
        if ('error' in next) {
          problem = next.error
          return undefined
        }
        return next
      })
      if (stopped) return
      if (!result.committed) {
        setFatal(problem)
        return
      }
      joined.current = true
      show(result.snapshot)
      await syncClock()
      beat()
    }

    function beat() {
      if (stopped || role !== 'player' || !joined.current) return
      void rtdbSet(`${path}/players/${selfId}/seenAt`, Math.round(now())).catch(() => undefined)
    }

    const stopListening = rtdbListen(path, show)
    enter().catch(() => {
      if (!stopped) setFatal('Couldn’t reach the game server. Check your internet connection.')
    })
    const timer = window.setInterval(beat, HEARTBEAT_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') beat()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      stopped = true
      stopListening()
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [name, now, path, role, selfId])

  const send = useCallback(
    async (message: DictMessage) => {
      let problem: string | null = null
      try {
        const result = await rtdbTransaction(path, (current) => {
          problem = null
          const latest = normalizeDictRoom(current)
          if (!latest) return undefined
          const next = applyDictMessage(latest, selfId, message, Math.round(now()))
          if ('error' in next) {
            problem = next.error
            return undefined
          }
          return next === latest ? undefined : next
        })
        const next = normalizeDictRoom(result.snapshot)
        if (next) setRoom(next)
        setNotice(problem)
      } catch {
        setNotice('That didn’t go through. Try again.')
      }
    },
    [now, path, selfId],
  )

  const leave = useCallback(() => {
    joined.current = false
    if (role === 'player') void send({ type: 'remove', playerId: selfId })
  }, [role, selfId, send])

  const configured = isFirebaseConfigured()
  return {
    room,
    selfId,
    now,
    send,
    leave,
    notice,
    fatal: configured ? fatal : 'The game server isn’t set up yet.',
  }
}

function isRecent(raw: unknown, now: number) {
  const created = (raw as { createdAt?: unknown }).createdAt
  return typeof created !== 'number' || now - created < 12 * 3600_000
}
