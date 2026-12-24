import { useEffect, useMemo, useState } from 'react'
import { DICT_GAME_ID } from './dict/protocol'
import { CueRoomScreen } from './screens/CueRoomScreen'
import { isFirebaseConfigured, rtdbListen } from './game/rtdb'
import { normalizeRoomCode } from './game/protocol'
import { DictPhoneScreen } from './screens/DictPhoneScreen'
import { DictTvScreen } from './screens/DictTvScreen'
import { HomeScreen } from './screens/HomeScreen'
import { RoomScreen } from './screens/RoomScreen'
import type { GameKind } from './game/games'
import type { RoomSession } from './game/useGameRoom'
import './App.css'
import './dict/dict.css'

const RESUME_KEY = 'games-dict-player'

function readRoomFromUrl() {
  const params = new URLSearchParams(window.location.search)
  return normalizeRoomCode(params.get('room'))
}

/** Refreshing the TV or a phone mid-game goes straight back into the same Dictionary room. */
function resumeSession(): RoomSession | null {
  const roomCode = readRoomFromUrl()
  if (!roomCode) return null
  if (new URLSearchParams(window.location.search).get('tv') === '1') {
    return { roomCode, name: 'TV', intent: 'create', gameId: DICT_GAME_ID }
  }
  try {
    const saved = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null') as Partial<RoomSession> | null
    if (saved?.roomCode !== roomCode || typeof saved.name !== 'string') return null
    return { roomCode, name: saved.name, intent: 'join', gameId: DICT_GAME_ID }
  } catch {
    return null
  }
}

export default function App() {
  const initialCode = useMemo(() => readRoomFromUrl(), [])
  const [session, setSession] = useState<RoomSession | null>(resumeSession)

  function enter(next: RoomSession) {
    const url = new URL(window.location.href)
    url.searchParams.set('room', next.roomCode)
    if (next.gameId === DICT_GAME_ID && next.intent === 'create') url.searchParams.set('tv', '1')
    window.history.replaceState(null, '', url)
    setSession(next)
  }

  function leave() {
    const url = new URL(window.location.href)
    url.searchParams.delete('room')
    url.searchParams.delete('tv')
    sessionStorage.removeItem(RESUME_KEY)
    window.history.replaceState(null, '', url)
    setSession(null)
  }

  if (!session) {
    return <HomeScreen initialCode={initialCode} onEnter={enter} />
  }

  return <RoomGate session={session} onLeave={leave} />
}

function RoomGate({ session, onLeave }: { session: RoomSession; onLeave: () => void }) {
  const [kind, setKind] = useState<GameKind | null>(session.gameId ?? null)

  useEffect(() => {
    if (session.gameId) {
      setKind(session.gameId)
      return
    }
    if (!isFirebaseConfigured()) {
      setKind('steven')
      return
    }
    return rtdbListen(`games/${session.roomCode}`, (data) => {
      if (!data || typeof data !== 'object' || Array.isArray(data)) {
        // No such room: the default screen explains that instead of connecting forever.
        setKind((current) => current ?? 'steven')
        return
      }
      const gameId = (data as { gameId?: unknown }).gameId
      setKind(gameId === 'cue' || gameId === DICT_GAME_ID ? gameId : 'steven')
    })
  }, [session.gameId, session.roomCode])

  useEffect(() => {
    if (kind !== DICT_GAME_ID || session.intent !== 'join') return
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ roomCode: session.roomCode, name: session.name }))
  }, [kind, session.intent, session.name, session.roomCode])

  if (!kind) {
    return (
      <main className="screen">
        <p className="eyebrow">{session.roomCode}</p>
        <h1>Connecting…</h1>
      </main>
    )
  }

  if (kind === DICT_GAME_ID) {
    if (session.intent === 'create') {
      return <DictTvScreen roomCode={session.roomCode} onLeave={onLeave} />
    }
    return <DictPhoneScreen roomCode={session.roomCode} name={session.name} onLeave={onLeave} />
  }

  if (kind === 'cue') {
    return <CueRoomScreen session={session} onLeave={onLeave} />
  }

  return <RoomScreen session={session} onLeave={onLeave} />
}
