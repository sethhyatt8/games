import { useEffect } from 'react'
import { useStayAwake, useTick } from '../party/hooks'
import { listNames } from '../party/names'
import { Choice, JoinPanel, Timer } from '../party/TvParts'
import {
  COUNT_OPTIONS,
  PACK_NAMES,
  PACK_OPTIONS,
  SECONDS_OPTIONS,
  SMASH_GAME_TITLE,
  SMASH_MAX_PLAYERS,
  STYLE_NAMES,
  STYLE_OPTIONS,
  type SmashSettings,
} from '../smash/protocol'
import {
  SMASH_GRACE_MS,
  cardById,
  gameLength,
  smashAway,
  smashPlayers,
  smashRanked,
  type SmashRoom,
} from '../smash/roomLogic'
import { seenCardIds, useSmashRoom } from '../smash/useSmashRoom'

type Send = ReturnType<typeof useSmashRoom>['send']

export function SmashTvScreen({ roomCode, onLeave }: { roomCode: string; onLeave: () => void }) {
  const { room, now, send, fatal, notice } = useSmashRoom({ roomCode, name: 'TV', role: 'tv' })
  const time = useTick(now)
  useStayAwake()

  const answering = room?.phase === 'answering'
  const round = room?.round ?? 0
  const deadlineMs = room?.deadlineMs ?? null
  useEffect(() => {
    if (!answering || !deadlineMs) return
    const id = window.setInterval(() => {
      if (now() >= deadlineMs + SMASH_GRACE_MS) void send({ type: 'timesUp', round })
    }, 700)
    return () => window.clearInterval(id)
  }, [answering, deadlineMs, now, round, send])

  if (fatal || !room) {
    return (
      <main className="tv tv-center">
        <h1>{fatal ?? 'Setting up the room…'}</h1>
        {fatal ? (
          <button className="btn primary" type="button" autoFocus onClick={onLeave}>
            Back to all games
          </button>
        ) : null}
      </main>
    )
  }

  const start = () => void send({ type: 'start', avoidIds: seenCardIds() })
  if (room.phase === 'lobby') {
    return <Lobby room={room} roomCode={roomCode} notice={notice} send={send} onStart={start} onLeave={onLeave} />
  }

  if (room.phase === 'finale') {
    const ranked = smashRanked(room)
    const winners = ranked.filter((p) => p.score === ranked[0]?.score).map((p) => p.name)
    return (
      <main className="tv">
        <p className="tv-kicker">Final scores</p>
        <h1>{winners.length === 1 ? `${winners[0]} wins` : `${listNames(winners)} tie`}</h1>
        <ol className={ranked.length > 4 ? 'tv-scores two' : 'tv-scores'}>
          {ranked.map((p) => (
            <li key={p.id} className={p.score > 0 && p.score === ranked[0]?.score ? 'leader' : undefined}>
              <span>{p.name}</span>
              <strong>{p.score}</strong>
            </li>
          ))}
        </ol>
        <div className="tv-buttons">
          <button className="btn primary" type="button" autoFocus onClick={start}>
            Play again
          </button>
          <button className="btn ghost" type="button" onClick={() => void send({ type: 'backToLobby' })}>
            Change the settings
          </button>
        </div>
      </main>
    )
  }

  const card = cardById(room.cardId)
  if (!card) return null
  const swap = card.kind === 'swap'
  const total = gameLength(room.settings)
  const header = (
    <header className="tv-top">
      <p>
        {round} of {total}
      </p>
      <p>
        Room <strong>{roomCode}</strong>
      </p>
    </header>
  )

  if (room.phase === 'answering') {
    const seconds = deadlineMs ? Math.ceil((deadlineMs - time) / 1000) : 0
    return (
      <main className="tv">
        {header}
        <section className="smash-play">
          <p className="tv-kicker">
            {swap
              ? 'Spoonerism: answer the first clue, then swap its opening sounds'
              : 'Answer Smash: run the two answers together'}
          </p>
          <div className="smash-clues">
            <p>{card.clues[0]}</p>
            <b aria-hidden="true">{swap ? '⇄' : '+'}</b>
            <p>{card.clues[1]}</p>
          </div>
        </section>
        <footer className="tv-bottom">
          <ul className="tv-status">
            {smashPlayers(room).map((p) => (
              <li key={p.id} className={room.entries[p.id] ? 'done' : smashAway(p, time) ? 'away' : undefined}>
                {room.entries[p.id] ? '✓ ' : ''}
                {p.name}
              </li>
            ))}
          </ul>
          <button
            className="btn ghost compact"
            type="button"
            onClick={() => void send({ type: 'skip', round, avoidIds: seenCardIds() })}
          >
            Skip this one
          </button>
          <Timer seconds={Math.min(room.settings.seconds, Math.max(0, seconds))} />
        </footer>
      </main>
    )
  }

  return (
    <main className="tv">
      {header}
      <section className="smash-reveal">
        <p className="tv-task">
          {card.clues[0]} <b>{swap ? '⇄' : '+'}</b> {card.clues[1]}
        </p>
        {swap ? (
          <h1>
            {card.parts[0]} <span>⇄</span> {card.parts[1]}
          </h1>
        ) : (
          <>
            <h1>{card.answer}</h1>
            <p className="tv-task">
              {card.parts[0]} + {card.parts[1]}
            </p>
          </>
        )}
      </section>
      <ol className={Object.keys(room.players).length > 4 ? 'smash-results two' : 'smash-results'}>
        {smashRanked(room).map((p) => {
          const entry = room.entries[p.id]
          const result = room.results[p.id]
          return (
            <li key={p.id} className={result === 'full' ? 'full' : undefined}>
              <div>
                <span>{p.name}</span>
                <small>{entry ? entry.texts.filter(Boolean).join(' / ') : 'No answer'}</small>
              </div>
              {entry && result !== 'full' ? (
                <button
                  className="btn ghost compact"
                  type="button"
                  onClick={() => void send({ type: 'accept', round, playerId: p.id })}
                >
                  Count it
                </button>
              ) : null}
              {room.gains[p.id] ? (
                <em>
                  +{room.gains[p.id]}
                  {room.firstId === p.id ? ' first' : ''}
                </em>
              ) : null}
              <strong>{p.score}</strong>
            </li>
          )
        })}
      </ol>
      <div className="tv-buttons">
        <button
          className="btn primary"
          type="button"
          autoFocus
          onClick={() => void send({ type: 'next', round, avoidIds: seenCardIds() })}
        >
          {round >= total ? 'See who won' : 'Next one'}
        </button>
      </div>
    </main>
  )
}

function Lobby({
  room,
  roomCode,
  notice,
  send,
  onStart,
  onLeave,
}: {
  room: SmashRoom
  roomCode: string
  notice: string | null
  send: Send
  onStart: () => void
  onLeave: () => void
}) {
  const players = smashPlayers(room)
  const set = (change: Partial<SmashSettings>) =>
    void send({ type: 'settings', settings: { ...room.settings, ...change } })
  const length = gameLength(room.settings)
  return (
    <main className="tv tv-lobby">
      <section className="tv-join">
        <h1>{SMASH_GAME_TITLE}</h1>
        <p className="tv-task">
          Smashes: hot dog + dogfight = hot dogfight.
          <br />
          Spoonerisms: bad salad ⇄ sad ballad.
        </p>
        <JoinPanel roomCode={roomCode} />
      </section>
      <section className="tv-setup tight">
        <h2>
          Players {players.length} of {SMASH_MAX_PLAYERS}
        </h2>
        <ul className="tv-players">
          {players.map((p) => (
            <li key={p.id}>
              <span>{p.name}</span>
              <button
                type="button"
                aria-label={`Remove ${p.name}`}
                onClick={() => void send({ type: 'remove', playerId: p.id })}
              >
                ×
              </button>
            </li>
          ))}
          {players.length === 0 ? <li className="empty">Waiting for the first phone</li> : null}
        </ul>
        <Choice label="Play" options={STYLE_OPTIONS} names={STYLE_NAMES} value={room.settings.style} onPick={(style) => set({ style })} />
        <Choice label="Cards" options={PACK_OPTIONS} names={PACK_NAMES} value={room.settings.pack} onPick={(pack) => set({ pack })} />
        <Choice label="How many" options={COUNT_OPTIONS} value={room.settings.count} onPick={(count) => set({ count })} />
        <Choice label="Seconds each" options={SECONDS_OPTIONS} value={room.settings.seconds} onPick={(seconds) => set({ seconds })} />
        {length < room.settings.count ? <p className="tv-task">This set has {length}, so the game will be shorter.</p> : null}
        <div className="tv-buttons">
          <button className="btn primary" type="button" disabled={players.length === 0} onClick={onStart}>
            {players.length === 0 ? 'Need a player to start' : 'Start game'}
          </button>
          <button
            className="btn ghost"
            type="button"
            onClick={() => void document.documentElement.requestFullscreen?.().catch(() => undefined)}
          >
            Full screen
          </button>
          <button className="btn ghost" type="button" onClick={onLeave}>
            All games
          </button>
        </div>
        {notice ? <p role="alert">{notice}</p> : null}
      </section>
    </main>
  )
}
