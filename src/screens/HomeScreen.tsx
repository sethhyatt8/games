import { useMemo, useState } from 'react'
import { GAMES, type GameKind } from '../game/games'
import {
  MAX_NAME_LENGTH,
  MAX_PLAYERS,
  ROOM_CODE_LENGTH,
  normalizeRoomCode,
  sanitizeName,
} from '../game/protocol'
import { generateRoomCode } from '../game/roomCode'
import type { RoomSession } from '../game/useGameRoom'

/** Standalone pages in public/. They need no room, so they are plain links. */
const HEADSET_GAMES = [
  { href: './custard/', title: 'Custard Countdown', blurb: 'One player in a Quest 3, one with the manual on a phone. Talk fast.' },
  { href: './no-touch/', title: 'No Touch', blurb: 'Steer the ball by moving walls. Never touch it. Quest 3 or a mouse.' },
  { href: './your-room-locked/', title: 'Your Room, Locked', blurb: 'An escape room on your own walls. Hands only. Quest 3 or a mouse.' },
  { href: './dollhouse-escape/', title: 'Dollhouse Escape', blurb: 'A dollhouse on your table. Move its rooms around to get tiny Pip out. Quest 3 or a mouse.' },
  { href: './shadow-lantern/', title: 'Shadow Lantern', blurb: 'Hold things in the light so their shadows make a road on your wall. Quest 3 or a mouse.' },
  { href: './echo-cave/', title: 'Echo Cave', blurb: 'A pitch-dark cave. You only see what sound touches, and something is listening. Quest 3 or a computer.' },
  { href: './keepers-tide/', title: 'The Keeper’s Tide', blurb: 'Escape a flooding sea cave under a lighthouse in about 20 minutes. Quest 3 or a computer.' },
  { href: './storm-conductor/', title: 'Storm Conductor', blurb: 'Make the weather over a tiny island with your hands, and the music follows. Quest 3 or a mouse.' },
  { href: './crew-of-me/', title: 'Crew of Me', blurb: 'Run a star foundry built for four by teaming up with recordings of yourself. Quest 3 or a mouse.' },
  { href: './the-orrery/', title: 'The Orrery', blurb: 'Fit gears in a clockwork observatory and swing the planets into line around you. Quest 3 or a mouse.' },
  { href: './paper-plane-post/', title: 'Paper Plane Post', blurb: 'Fold letters into planes and throw them across a floating paper city. Quest 3, a mouse or a phone.' },
]

type HomeScreenProps = {
  initialCode?: string
  onEnter: (session: RoomSession) => void
}

export function HomeScreen({ initialCode = '', onEnter }: HomeScreenProps) {
  const [name, setName] = useState(() => localStorage.getItem('games-name') ?? '')
  const [code, setCode] = useState(initialCode)
  const [mode, setMode] = useState<'choose' | 'join'>(initialCode ? 'join' : 'choose')
  const [gameId, setGameId] = useState<GameKind>('steven')

  const tvPlayers = GAMES.find((game) => game.id === gameId)?.tvPlayers
  const onTv = mode === 'choose' && Boolean(tvPlayers)

  const cleanedName = useMemo(() => sanitizeName(name), [name])
  const cleanedCode = useMemo(() => normalizeRoomCode(code), [code])

  function persistName() {
    localStorage.setItem('games-name', cleanedName)
  }

  function createRoom() {
    if (!onTv) persistName()
    onEnter({
      intent: 'create',
      name: cleanedName,
      roomCode: generateRoomCode(),
      gameId,
    })
  }

  function joinRoom() {
    if (cleanedCode.length !== ROOM_CODE_LENGTH) return
    persistName()
    onEnter({
      intent: 'join',
      name: cleanedName,
      roomCode: cleanedCode,
    })
  }

  return (
    <main className="screen home">
      <p className="eyebrow">Party rooms</p>
      <h1>Games</h1>
      <p className="lede">Create a room, share a code, play on your own phones.</p>

      {mode === 'choose' ? (
        <div className="game-list">
          {GAMES.map((game) => (
            <button
              key={game.id}
              className={game.id === gameId ? 'game-card selected' : 'game-card'}
              type="button"
              onClick={() => setGameId(game.id)}
            >
              <p className="eyebrow">{game.title}</p>
              <p>{game.blurb}</p>
            </button>
          ))}
        </div>
      ) : null}

      {onTv ? (
        <p className="hint">Open this page on the TV or a laptop plugged into it. Players join on their phones.</p>
      ) : (
      <label className="field">
        <span>Your name</span>
        <input
          autoComplete="nickname"
          maxLength={MAX_NAME_LENGTH}
          value={name}
          placeholder="Player"
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && mode === 'join') joinRoom()
          }}
        />
      </label>
      )}

      {mode === 'choose' ? (
        <div className="actions">
          <button className="btn primary" type="button" onClick={createRoom}>
            {onTv ? 'Open the TV screen' : 'Create room'}
          </button>
          <button className="btn ghost" type="button" onClick={() => setMode('join')}>
            Join with a code
          </button>
        </div>
      ) : (
        <form
          className="join-form"
          onSubmit={(event) => {
            event.preventDefault()
            joinRoom()
          }}
        >
          <label className="field">
            <span>Room code</span>
            <input
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              maxLength={ROOM_CODE_LENGTH}
              value={code}
              placeholder="K7QM"
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
          </label>
          <div className="actions">
            <button
              className="btn primary"
              type="submit"
              disabled={cleanedCode.length !== ROOM_CODE_LENGTH}
            >
              Join room
            </button>
            <button className="btn ghost" type="button" onClick={() => setMode('choose')}>
              Back
            </button>
          </div>
        </form>
      )}

      <p className="hint">
        {mode === 'choose' ? `Up to ${tvPlayers ?? MAX_PLAYERS} players. ` : ''}No accounts needed.
      </p>

      {mode === 'choose' ? (
        <section className="headset-games">
          <h2>For the Quest 3</h2>
          <div className="game-list">
            {HEADSET_GAMES.map((game) => (
              <a key={game.href} className="game-card" href={game.href}>
                <p className="eyebrow">{game.title}</p>
                <p>{game.blurb}</p>
              </a>
            ))}
          </div>
        </section>
      ) : null}
    </main>
  )
}
