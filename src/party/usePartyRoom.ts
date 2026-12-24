import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isFirebaseConfigured, rtdbListen, rtdbSet, rtdbTransaction } from '../game/rtdb'

const HEARTBEAT_MS = 8000

export type PartySession = { roomCode: string; name: string; role: 'tv' | 'player' }

type BaseRoom = { hostId: string; players: Record<string, unknown> }

/** The rules of one game. Everything else about a live room is shared. */
export type PartyGame<Room extends BaseRoom, Message> = {
  empty: (hostId: string, now: number) => Room
  normalize: (raw: unknown) => Room | null
  join: (room: Room, id: string, name: string, now: number) => Room | { error: string }
  apply: (room: Room, senderId: string, message: Message, now: number) => Room | { error: string }
  /** The prompt on screen, remembered by the TV so later games start with new ones. */
  promptId: (room: Room) => string | null
  seenKey: string
}

function tabId() {
  const key = 'games-tab-id'
  const existing = sessionStorage.getItem(key)
  if (existing) return existing
  const id = crypto.randomUUID()
  sessionStorage.setItem(key, id)
  return id
}

/** Prompts this TV has already shown, so the next game night starts with new ones. */
export function seenPrompts(SEEN_KEY: string): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(SEEN_KEY) ?? '[]')
    return Array.isArray(list) ? list.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function remember(SEEN_KEY: string, id: string) {
  const list = seenPrompts(SEEN_KEY)
  if (list.includes(id)) return
  try {
    localStorage.setItem(SEEN_KEY, JSON.stringify([...list, id].slice(-600)))
  } catch {
    // Private browsing: prompts may repeat, nothing else breaks.
  }
}

export function usePartyRoom<Room extends BaseRoom, Message>(
  game: PartyGame<Room, Message>,
  { roomCode, name, role }: PartySession,
) {
  const [room, setRoom] = useState<Room | null>(null)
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
      const next = game.normalize(data)
      if (!next) return
      if (joined.current && role === 'player' && !next.players[selfId]) {
        setFatal('You’re no longer in this room.')
        return
      }
      const prompt = role === 'tv' ? game.promptId(next) : null
      if (prompt) remember(game.seenKey, prompt)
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
        const existing = game.normalize(current)
        if (role === 'tv') {
          if (existing?.hostId === selfId) return existing
          if (current && isRecent(current, now())) {
            problem = 'That room code is already in use. Go back and start a new one.'
            return undefined
          }
          return game.empty(selfId, now())
        }
        if (!existing) return undefined
        const next = game.join(existing, selfId, name, now())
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
  }, [game, name, now, path, role, selfId])

  const send = useCallback(
    async (message: Message) => {
      let problem: string | null = null
      try {
        const result = await rtdbTransaction(path, (current) => {
          problem = null
          const latest = game.normalize(current)
          if (!latest) return undefined
          const next = game.apply(latest, selfId, message, Math.round(now()))
          if ('error' in next) {
            problem = next.error
            return undefined
          }
          return next === latest ? undefined : next
        })
        const next = game.normalize(result.snapshot)
        if (next) setRoom(next)
        setNotice(problem)
      } catch {
        setNotice('That didn’t go through. Try again.')
      }
    },
    [game, now, path, selfId],
  )

  const configured = isFirebaseConfigured()
  return {
    room,
    selfId,
    now,
    send,
    notice,
    fatal: configured ? fatal : 'The game server isn’t set up yet.',
  }
}

function isRecent(raw: unknown, now: number) {
  const created = (raw as { createdAt?: unknown }).createdAt
  return typeof created !== 'number' || now - created < 12 * 3600_000
}
