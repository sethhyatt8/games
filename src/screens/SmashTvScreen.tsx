import { useCallback, useEffect, useMemo } from 'react'
import { GameButton, PlusMinus } from '../party/Controls'
import type { Library } from '../party/played'
import { useLibrarySync } from '../party/useLibrarySync'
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
  freshCards,
  roundName,
  smashAway,
  smashLeaderId,
  smashPlayers,
  smashRanked,
  type SmashRoom,
} from '../smash/roomLogic'
import { useSmashLibrary, useSmashRoom } from '../smash/useSmashRoom'

type Send = ReturnType<typeof useSmashRoom>['send']

export function SmashTvScreen({ roomCode, onLeave }: { roomCode: string; onLeave: () => void }) {
  const { room, now, send, fatal, notice } = useSmashRoom({ roomCode, name: 'TV', role: 'tv' })
  const time = useTick(now)
  useStayAwake()

  const shared = useSmashLibrary()
  const used = useMemo(
    () => ({
      usedIds: room?.usedCardIds ?? [],
      set: room?.settings.pack ?? 'mix',
      number: room?.setNumber ?? 1,
    }),
    [room?.settings.pack, room?.setNumber, room?.usedCardIds],
  )
  const tell = useCallback((library: Library) => void send({ type: 'library', library }), [send])
  useLibrarySync(room, shared, used, tell)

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

  const start = () => void send({ type: 'start' })
  if (room.phase === 'lobby') {
    return <Lobby room={room} roomCode={roomCode} notice={notice} send={send} onStart={start} onLeave={onLeave} ready={shared.library !== null} onBringBack={shared.bringBack} />
  }

  const fix = (playerId: string, delta: number) => void send({ type: 'fix', playerId, delta })
  const undo = (
    <button className="btn ghost" type="button" disabled={room.fixes.length === 0} onClick={() => void send({ type: 'undo' })}>
      Undo score change
    </button>
  )

  if (room.phase === 'finale') {
    const ranked = smashRanked(room)
    const winners = ranked.filter((p) => p.score === ranked[0]?.score).map((p) => p.name)
    return (
      <main className="tv">
        <p className="tv-kicker">{roundName(room)}: final scores</p>
        <h1>{winners.length === 1 ? `${winners[0]} wins` : `${listNames(winners)} tie`}</h1>
        <ol className={ranked.length > 4 ? 'tv-scores two' : 'tv-scores'}>
          {ranked.map((p) => (
            <li key={p.id} className={p.score > 0 && p.score === ranked[0]?.score ? 'leader' : undefined}>
              <span>{p.name}</span>
              <PlusMinus name={p.name} score={p.score} onFix={(delta) => fix(p.id, delta)} />
            </li>
          ))}
        </ol>
        <div className="tv-buttons">
          <GameButton autoFocus onPress={() => void send({ type: 'backToLobby' })}>
            Pick the next round
          </GameButton>
          {undo}
        </div>
      </main>
    )
  }

  const card = cardById(room.cardId)
  if (!card) return null
  const swap = card.kind === 'swap'
  const header = (
    <header className="tv-top">
      <p>
        {roundName(room)} · {round} of {room.total}
        {round === 1 && room.startedBy ? ` · started by ${room.startedBy}` : ''}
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
          <GameButton
            key={`stop-${round}`}
            className="btn ghost compact"
            confirm="Really stop?"
            onPress={() => void send({ type: 'backToLobby' })}
          >
            Stop game
          </GameButton>
          <GameButton
            key={`skip-${room.cardId}`}
            className="btn ghost compact"
            confirm="Really skip?"
            onPress={() => void send({ type: 'skip', round })}
          >
            Skip this one
          </GameButton>
          {room.closing ? (
            <p className="tv-closing">That’s everyone</p>
          ) : (
            <Timer seconds={Math.min(room.settings.seconds, Math.max(0, seconds))} />
          )}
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
        {smashPlayers(room).map((p) => {
          const entry = room.entries[p.id]
          const result = room.results[p.id]
          return (
            <li key={p.id} className={result === 'full' ? 'full' : undefined}>
              <div>
                <span>{p.name}</span>
                <small>{entry ? entry.texts.filter(Boolean).join(' / ') : 'No answer'}</small>
              </div>
              {room.gains[p.id] ? (
                <em>
                  {room.gains[p.id]! > 0 ? '+' : ''}
                  {room.gains[p.id]}
                  {room.firstId === p.id ? ' first' : ''}
                </em>
              ) : null}
              <PlusMinus name={p.name} score={p.score} onFix={(delta) => fix(p.id, delta)} />
            </li>
          )
        })}
      </ol>
      <div className="tv-buttons">
        <GameButton key={`next-${round}`} autoFocus onPress={() => void send({ type: 'next', round })}>
          {round >= room.total ? 'See who won' : 'Next one'}
        </GameButton>
        {undo}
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
  ready,
  onBringBack,
}: {
  room: SmashRoom
  roomCode: string
  notice: string | null
  send: Send
  onStart: () => void
  onLeave: () => void
  ready: boolean
  onBringBack: (set: string) => void
}) {
  const players = smashPlayers(room)
  const set = (change: Partial<SmashSettings>) =>
    void send({ type: 'settings', settings: { ...room.settings, ...change } })
  const left = freshCards(room).length
  const length = Math.min(room.settings.count, left)
  const leader = players.find((p) => p.id === smashLeaderId(room))
  const sets = Object.fromEntries(
    PACK_OPTIONS.map((pack) => {
      const n = freshCards({ ...room, settings: { ...room.settings, pack } }).length
      return [pack, n === 0 ? `${PACK_NAMES[pack]} ✓` : `${PACK_NAMES[pack]} (${n})`]
    }),
  )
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
        <Choice label="Cards" options={PACK_OPTIONS} names={sets} value={room.settings.pack} onPick={(pack) => set({ pack })} />
        <Choice label="How many" options={COUNT_OPTIONS} value={room.settings.count} onPick={(count) => set({ count })} />
        <Choice label="Seconds each" options={SECONDS_OPTIONS} value={room.settings.seconds} onPick={(seconds) => set({ seconds })} />
        <p className="tv-next">
          {left === 0 ? (
            <>
              You’ve played all of these.{' '}
              <GameButton
                key={`${room.settings.pack}-${room.settings.style}`}
                className="btn ghost compact"
                confirm="Bring back all the clues?"
                onPress={() => onBringBack(room.settings.pack)}
              >
                Play them again
              </GameButton>
            </>
          ) : (
            <>
              Up next: <strong>{roundName(room)}</strong>, {length} new {length === 1 ? 'clue' : 'clues'}
            </>
          )}
        </p>
        <div className="tv-buttons">
          <GameButton disabled={players.length === 0 || left === 0 || !ready} onPress={onStart}>
            {players.length === 0 ? 'Need a player to start' : `Start ${roundName(room)}`}
          </GameButton>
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
        {leader ? <p className="tv-small">{leader.name}’s phone can also start the game and fix scores.</p> : null}
        {notice ? <p role="alert">{notice}</p> : null}
      </section>
    </main>
  )
}
