import { useEffect, useMemo, useState } from 'react'
import { CueRoomScreen } from './screens/CueRoomScreen'
import { isFirebaseConfigured, rtdbListen } from './game/rtdb'
import { normalizeRoomCode } from './game/protocol'
import { DictPhoneScreen } from './screens/DictPhoneScreen'
import { DictTvScreen } from './screens/DictTvScreen'
import { HomeScreen } from './screens/HomeScreen'
import { SmashPhoneScreen } from './screens/SmashPhoneScreen'
import { SmashTvScreen } from './screens/SmashTvScreen'
import { RoomScreen } from './screens/RoomScreen'
import { isTvGame, type GameKind } from './game/games'
import type { RoomSession } from './game/useGameRoom'
import './App.css'
import './dict/dict.css'
import './smash/smash.css'
import './party/party.css'

const RESUME_KEY = 'games-tv-player'

function readRoomFromUrl() {
  const params = new URLSearchParams(window.location.search)
  return normalizeRoomCode(params.get('room'))
}

/** Refreshing the TV or a phone mid-game goes straight back into the same room. */
function resumeSession(): RoomSession | null {
  const roomCode = readRoomFromUrl()
  if (!roomCode) return null
  const tvGame = new URLSearchParams(window.location.search).get('tv')
  if (isTvGame(tvGame)) return { roomCode, name: 'TV', intent: 'create', gameId: tvGame }
  try {
    const saved = JSON.parse(sessionStorage.getItem(RESUME_KEY) ?? 'null') as Partial<RoomSession> | null
    if (saved?.roomCode !== roomCode || typeof saved.name !== 'string') return null
    if (!isTvGame(saved.gameId)) return null
    return { roomCode, name: saved.name, intent: 'join', gameId: saved.gameId }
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
    if (isTvGame(next.gameId) && next.intent === 'create') url.searchParams.set('tv', next.gameId)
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
      setKind(gameId === 'cue' || isTvGame(gameId) ? gameId : 'steven')
    })
  }, [session.gameId, session.roomCode])

  useEffect(() => {
    if (!isTvGame(kind) || session.intent !== 'join') return
    sessionStorage.setItem(RESUME_KEY, JSON.stringify({ roomCode: session.roomCode, name: session.name, gameId: kind }))
  }, [kind, session.intent, session.name, session.roomCode])

  if (!kind) {
    return (
      <main className="screen">
        <p className="eyebrow">{session.roomCode}</p>
        <h1>Connecting…</h1>
      </main>
    )
  }

  if (kind === 'dictionary' || kind === 'smash') {
    const { roomCode, name } = session
    if (session.intent === 'create') {
      const Tv = kind === 'smash' ? SmashTvScreen : DictTvScreen
      return <Tv roomCode={roomCode} onLeave={onLeave} />
    }
    const Phone = kind === 'smash' ? SmashPhoneScreen : DictPhoneScreen
    return <Phone roomCode={roomCode} name={name} onLeave={onLeave} />
  }

  if (kind === 'cue') {
    return <CueRoomScreen session={session} onLeave={onLeave} />
  }

  return <RoomScreen session={session} onLeave={onLeave} />
}
