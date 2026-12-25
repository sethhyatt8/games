import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isFirebaseConfigured, rtdbListen, rtdbSet, rtdbTransaction } from '../game/rtdb'

const HEARTBEAT_MS = 8000
const CLOCK_MS = 30_000

export type PartySession = { roomCode: string; name: string; role: 'tv' | 'player' }

type BaseRoom = { hostId: string; players: Record<string, unknown> }

/** The rules of one game. Everything else about a live room is shared. */
export type PartyGame<Room extends BaseRoom, Message> = {
  empty: (hostId: string, now: number) => Room
  normalize: (raw: unknown) => Room | null
  join: (room: Room, id: string, name: string, now: number) => Room | { error: string }
  apply: (room: Room, senderId: string, message: Message, now: number) => Room | { error: string }
}

function tabId() {
  const key = 'games-tab-id'
  const existing = sessionStorage.getItem(key)
  if (existing) return existing
  const id = crypto.randomUUID()
  sessionStorage.setItem(key, id)
  return id
}

/** Every saved change adds one, so a slow, older read can never replace a newer room. */
const revOf = (raw: unknown) => {
  const rev = (raw as { rev?: unknown } | null)?.rev
  return typeof rev === 'number' ? rev : 0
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
  const samples = useRef<{ trip: number; offset: number }[]>([])
  const joined = useRef(false)
  const lastRev = useRef(0)
  const path = `games/${roomCode}`

  const now = useCallback(() => Date.now() + offset.current, [])

  /** Asks the server to stamp its own time, and learns this device's clock error from the reply. */
  const stamp = useCallback(async (at: string) => {
    const before = Date.now()
    const response = await rtdbSet(at, { '.sv': 'timestamp' })
    const after = Date.now()
    const server: unknown = response.ok ? await response.json() : null
    if (typeof server !== 'number') return false
    // The quickest recent round trip gives the most accurate answer.
    samples.current = [
      ...samples.current.slice(-5),
      { trip: after - before, offset: server - (before + after) / 2 },
    ]
    offset.current = samples.current.reduce((a, b) => (b.trip < a.trip ? b : a)).offset
    return true
  }, [])

  const change = useCallback(
    (update: (latest: Room | null, raw: unknown) => Room | undefined) =>
      rtdbTransaction(path, (raw) => {
        const latest = game.normalize(raw)
        const next = update(latest, raw)
        return next === undefined || next === latest ? undefined : { ...next, rev: revOf(raw) + 1 }
      }),
    [game, path],
  )

  const show = useCallback(
    (data: unknown) => {
      if (revOf(data) < lastRev.current) return
      const next = game.normalize(data)
      if (!next) return
      lastRev.current = revOf(data)
      if (joined.current && role === 'player' && !next.players[selfId]) {
        setFatal('You’re no longer in this room.')
        return
      }
      setRoom(next)
    },
    [game, role, selfId],
  )

  useEffect(() => {
    if (!isFirebaseConfigured()) return
    let stopped = false
    joined.current = false
    lastRev.current = 0

    async function enter() {
      // Timers are only fair if the clock is right before the first tap.
      for (let attempt = 0; attempt < 4 && !stopped; attempt += 1) {
        if (await stamp('games/_clock').catch(() => false)) break
      }
      if (stopped) return
      let problem = 'Room not found. Check the code on the TV.'
      const result = await change((existing, raw) => {
        if (role === 'tv') {
          if (existing?.hostId === selfId) return { ...existing }
          if (raw && isRecent(raw, now())) {
            problem = 'That room code is already in use. Go back and start a new one.'
            return undefined
          }
          return game.empty(selfId, Math.round(now()))
        }
        if (!existing) return undefined
        const next = game.join(existing, selfId, name, Math.round(now()))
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
    }

    function beat() {
      if (stopped || role !== 'player' || !joined.current) return
      void stamp(`${path}/players/${selfId}/seenAt`).catch(() => undefined)
    }

    const stopListening = rtdbListen(path, (data) => {
      if (!stopped) show(data)
    })
    enter().catch(() => {
      if (!stopped) setFatal('Couldn’t reach the game server. Check your internet connection.')
    })
    const timer = window.setInterval(beat, HEARTBEAT_MS)
    const clock = window.setInterval(() => {
      if (role === 'tv') void stamp('games/_clock').catch(() => undefined)
    }, CLOCK_MS)
    const onVisible = () => {
      if (document.visibilityState === 'visible') beat()
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      stopped = true
      stopListening()
      window.clearInterval(timer)
      window.clearInterval(clock)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [change, game, name, now, path, role, selfId, show, stamp])

  const send = useCallback(
    async (message: Message) => {
      let problem: string | null = null
      try {
        const result = await change((latest) => {
          problem = null
          if (!latest) return undefined
          const next = game.apply(latest, selfId, message, Math.round(now()))
          if ('error' in next) {
            problem = next.error
            return undefined
          }
          return next
        })
        show(result.snapshot)
        setNotice(problem)
      } catch {
        setNotice('That didn’t go through. Try again.')
      }
    },
    [change, game, now, selfId, show],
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
