import { useEffect } from 'react'
import {
  DICT_GAME_TITLE,
  DICT_MAX_PLAYERS,
  DICT_MIN_PLAYERS,
  GRACE_MS,
  ROUND_OPTIONS,
  WRITE_SECONDS_OPTIONS,
} from '../dict/protocol'
import { hasVoted, isAway, rankedPlayers, sortedPlayers, type DictRoom } from '../dict/roomLogic'
import { revealProgress, secondsLeft } from '../dict/hooks'
import { useStayAwake, useTick } from '../party/hooks'
import { seenWordIds, useDictRoom } from '../dict/useDictRoom'
import { wordById } from '../dict/words'
import { listNames } from '../party/names'
import { Choice, JoinPanel, Timer } from '../party/TvParts'

export function DictTvScreen({ roomCode, onLeave }: { roomCode: string; onLeave: () => void }) {
  const { room, now, send, fatal, notice } = useDictRoom({ roomCode, name: 'TV', role: 'tv' })
  const time = useTick(now)
  useStayAwake()

  const phase = room?.phase
  const round = room?.round ?? 0
  const deadlineMs = room?.deadlineMs ?? null
  useEffect(() => {
    if (!deadlineMs || (phase !== 'writing' && phase !== 'voting')) return
    const id = window.setInterval(() => {
      if (now() >= deadlineMs + GRACE_MS) void send({ type: 'timesUp', round, phase })
    }, 700)
    return () => window.clearInterval(id)
  }, [deadlineMs, now, phase, round, send])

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

  const word = room.wordId ? wordById(room.wordId) : undefined
  const next = () => void send({ type: 'next', round: room.round, avoidIds: seenWordIds() })
  const start = () => void send({ type: 'start', avoidIds: seenWordIds() })

  if (room.phase === 'lobby') {
    return <Lobby room={room} roomCode={roomCode} notice={notice} send={send} onStart={start} onLeave={onLeave} />
  }

  if (room.phase === 'finale') {
    const ranked = rankedPlayers(room)
    const best = ranked[0]?.score ?? 0
    const winners = ranked.filter((player) => player.score === best).map((player) => player.name)
    return (
      <main className="tv tv-finale">
        <p className="tv-kicker">Final scores</p>
        <h1>{winners.length === 1 ? `${winners[0]} wins` : `${listNames(winners)} tie`}</h1>
        <Scores room={room} />
        <div className="tv-buttons">
          <button className="btn primary" type="button" autoFocus onClick={start}>
            Play again
          </button>
          <button className="btn ghost" type="button" onClick={() => void send({ type: 'backToLobby' })}>
            Back to the lobby
          </button>
        </div>
      </main>
    )
  }

  const header = (
    <header className="tv-top">
      <p>
        Round {room.round} of {room.settings.rounds}
      </p>
      <p>
        Room <strong>{roomCode}</strong>
      </p>
    </header>
  )

  if (room.phase === 'writing') {
    const seconds = secondsLeft(room, time)
    return (
      <main className="tv">
        {header}
        <section className="tv-word">
          <h1 style={{ fontSize: wordSize(word?.word ?? '') }}>{word?.word}</h1>
          <p className="tv-say">
            {word?.say} <em>{word?.partOfSpeech}</em>
          </p>
          <p className="tv-task">Write a definition on your phone. Make it sound real.</p>
        </section>
        <footer className="tv-bottom">
          <Status room={room} time={time} done={(id) => Boolean(room.entries[id])} />
          <button
            className="btn ghost compact"
            type="button"
            onClick={() => void send({ type: 'newWord', round: room.round, avoidIds: seenWordIds() })}
          >
            Someone knows it: new word
          </button>
          <Timer seconds={seconds} />
        </footer>
      </main>
    )
  }

  if (room.phase === 'voting') {
    return (
      <main className="tv">
        {header}
        <h1 className="tv-word-small">
          {word?.word} <em>{word?.partOfSpeech}</em>
        </h1>
        <ol className={room.options.length > 5 ? 'tv-options two' : 'tv-options'}>
          {room.options.map((option) => (
            <li key={option.id}>
              <b>{option.id}</b>
              <span>{option.text}</span>
            </li>
          ))}
        </ol>
        <footer className="tv-bottom">
          <Status room={room} time={time} done={(id) => hasVoted(room, id)} />
          <Timer seconds={secondsLeft(room, time)} />
        </footer>
      </main>
    )
  }

  const { option, done } = revealProgress(room, time)
  if (!done && option) {
    const names = (ids: string[]) => listNames(ids.flatMap((id) => room.players[id]?.name ?? []))
    const caught = Object.entries(room.votes)
      .filter(([, id]) => id === option.id)
      .map(([id]) => id)
    return (
      <main className="tv">
        {header}
        <h1 className="tv-word-small">{word?.word}</h1>
        <section key={option.id} className={option.real ? 'tv-spot real' : 'tv-spot'}>
          <p className="tv-kicker">
            {option.real ? 'The real definition' : `${names(option.authorIds) || 'Someone'} made this up`}
          </p>
          <p className="tv-spot-text">{option.text}</p>
          <p className="tv-task">
            {option.real
              ? caught.length > 0
                ? `Found by ${names(caught)}`
                : 'Nobody found it'
              : `Fooled ${names(caught)}`}
          </p>
        </section>
      </main>
    )
  }

  return (
    <main className="tv">
      {header}
      <section className="tv-recap">
        <h1 className="tv-word-small">{word?.word}</h1>
        <p className="tv-task">{word?.definition}</p>
      </section>
      <Scores room={room} />
      <div className="tv-buttons">
        <button className="btn primary" type="button" autoFocus onClick={next}>
          {room.round >= room.settings.rounds ? 'See who won' : 'Next word'}
        </button>
      </div>
    </main>
  )
}

type LobbyProps = {
  room: DictRoom
  roomCode: string
  notice: string | null
  send: ReturnType<typeof useDictRoom>['send']
  onStart: () => void
  onLeave: () => void
}

function Lobby({ room, roomCode, notice, send, onStart, onLeave }: LobbyProps) {
  const players = sortedPlayers(room)
  const missing = DICT_MIN_PLAYERS - players.length

  return (
    <main className="tv tv-lobby">
      <section className="tv-join">
        <h1>{DICT_GAME_TITLE}</h1>
        <p className="tv-task">Bluff your friends with a fake definition. Spot the real one.</p>
        <JoinPanel roomCode={roomCode} />
      </section>
      <section className="tv-setup">
        <h2>
          Players {players.length} of {DICT_MAX_PLAYERS}
        </h2>
        <ul className="tv-players">
          {players.map((player) => (
            <li key={player.id}>
              {player.name}
              <button
                type="button"
                aria-label={`Remove ${player.name}`}
                onClick={() => void send({ type: 'remove', playerId: player.id })}
              >
                ×
              </button>
            </li>
          ))}
          {players.length === 0 ? <li className="empty">Waiting for the first phone</li> : null}
        </ul>
        <Choice
          label="Words"
          options={ROUND_OPTIONS}
          value={room.settings.rounds}
          onPick={(rounds) => void send({ type: 'settings', settings: { ...room.settings, rounds } })}
        />
        <Choice
          label="Seconds to write"
          options={WRITE_SECONDS_OPTIONS}
          value={room.settings.writeSeconds}
          onPick={(writeSeconds) =>
            void send({ type: 'settings', settings: { ...room.settings, writeSeconds } })
          }
        />
        <div className="tv-buttons">
          <button className="btn primary" type="button" disabled={missing > 0} onClick={onStart}>
            {missing > 0 ? `Need ${missing} more to start` : 'Start game'}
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

function Status({ room, time, done }: { room: DictRoom; time: number; done: (id: string) => boolean }) {
  return (
    <ul className="tv-status">
      {sortedPlayers(room).map((player) => (
        <li key={player.id} className={done(player.id) ? 'done' : isAway(player, time) ? 'away' : undefined}>
          {done(player.id) ? '✓ ' : ''}
          {player.name}
        </li>
      ))}
    </ul>
  )
}

function Scores({ room }: { room: DictRoom }) {
  const ranked = rankedPlayers(room)
  return (
    <ol className={ranked.length > 4 ? 'tv-scores two' : 'tv-scores'}>
      {ranked.map((player) => (
        <li key={player.id} className={player.score > 0 && player.score === ranked[0]?.score ? 'leader' : undefined}>
          <span>{player.name}</span>
          {room.phase === 'reveal' && room.gains[player.id] ? <em>+{room.gains[player.id]}</em> : null}
          <strong>{player.score}</strong>
        </li>
      ))}
    </ol>
  )
}

function wordSize(word: string) {
  return `min(${Math.min(15, 150 / Math.max(word.length, 1)).toFixed(1)}vw, 30vh)`
}
