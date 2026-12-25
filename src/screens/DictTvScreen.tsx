import { useCallback, useEffect, useMemo } from 'react'
import { GameButton, PlusMinus } from '../party/Controls'
import type { Library } from '../party/played'
import { useLibrarySync } from '../party/useLibrarySync'
import {
  DICT_GAME_TITLE,
  DICT_MAX_PLAYERS,
  DICT_MIN_PLAYERS,
  GRACE_MS,
  ROUND_OPTIONS,
  WRITE_SECONDS_OPTIONS,
} from '../dict/protocol'
import {
  freshWords,
  hasVoted,
  isAway,
  leaderId,
  rankedPlayers,
  sortedPlayers,
  type DictRoom,
} from '../dict/roomLogic'
import { revealProgress, secondsLeft } from '../dict/hooks'
import { useStayAwake, useTick } from '../party/hooks'
import { WORD_SET, useDictLibrary, useDictRoom } from '../dict/useDictRoom'
import { wordById } from '../dict/words'
import { listNames } from '../party/names'
import { Choice, JoinPanel, Timer } from '../party/TvParts'

export function DictTvScreen({ roomCode, onLeave }: { roomCode: string; onLeave: () => void }) {
  const { room, now, send, fatal, notice } = useDictRoom({ roomCode, name: 'TV', role: 'tv' })
  const time = useTick(now)
  useStayAwake()

  const shared = useDictLibrary()
  const used = useMemo(
    () => ({ usedIds: room?.usedWordIds ?? [], set: WORD_SET, number: 1 }),
    [room?.usedWordIds],
  )
  const tell = useCallback((library: Library) => void send({ type: 'library', library }), [send])
  useLibrarySync(room, shared, used, tell)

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
  const next = () => void send({ type: 'next', round: room.round })
  const start = () => void send({ type: 'start' })

  if (room.phase === 'lobby') {
    return <Lobby room={room} roomCode={roomCode} notice={notice} send={send} onStart={start} onLeave={onLeave} ready={shared.library !== null} onBringBack={() => shared.bringBack(WORD_SET)} />
  }

  const fix = (playerId: string, delta: number) => void send({ type: 'fix', playerId, delta })
  const undo = (
    <button className="btn ghost" type="button" disabled={room.fixes.length === 0} onClick={() => void send({ type: 'undo' })}>
      Undo score change
    </button>
  )

  if (room.phase === 'finale') {
    const ranked = rankedPlayers(room)
    const best = ranked[0]?.score ?? 0
    const winners = ranked.filter((player) => player.score === best).map((player) => player.name)
    return (
      <main className="tv tv-finale">
        <p className="tv-kicker">Final scores</p>
        <h1>{winners.length === 1 ? `${winners[0]} wins` : `${listNames(winners)} tie`}</h1>
        <Scores room={room} onFix={fix} />
        <div className="tv-buttons">
          <GameButton autoFocus onPress={() => void send({ type: 'backToLobby' })}>
            Play more words
          </GameButton>
          {undo}
        </div>
      </main>
    )
  }

  const header = (
    <header className="tv-top">
      <p>
        Word {room.round} of {room.total}
        {room.round === 1 && room.startedBy ? ` · started by ${room.startedBy}` : ''}
      </p>
      <p>
        Room <strong>{roomCode}</strong>
      </p>
    </header>
  )

  const closing = room.closing ? <p className="tv-closing">That’s everyone</p> : null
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
          <GameButton
            key={`stop-${room.round}`}
            className="btn ghost compact"
            confirm="Really stop?"
            onPress={() => void send({ type: 'backToLobby' })}
          >
            Stop game
          </GameButton>
          <GameButton
            key={`new-${room.wordId}`}
            className="btn ghost compact"
            confirm="Really swap it?"
            onPress={() => void send({ type: 'newWord', round: room.round })}
          >
            Someone knows it: new word
          </GameButton>
          {closing ?? <Timer seconds={seconds} />}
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
          {closing ?? <Timer seconds={secondsLeft(room, time)} />}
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
      <Scores room={room} onFix={fix} />
      <div className="tv-buttons">
        <GameButton key={room.round} autoFocus onPress={next}>
          {room.round >= room.total ? 'See who won' : 'Next word'}
        </GameButton>
        {undo}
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
  ready: boolean
  onBringBack: () => void
}

function Lobby({ room, roomCode, notice, send, onStart, onLeave, ready, onBringBack }: LobbyProps) {
  const players = sortedPlayers(room)
  const missing = DICT_MIN_PLAYERS - players.length
  const left = freshWords(room).length
  const leader = players.find((player) => player.id === leaderId(room))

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
        <p className="tv-next">
          {left === 0 ? (
            <>
              You’ve played every word.{' '}
              <GameButton className="btn ghost compact" confirm="Bring back all the words?" onPress={onBringBack}>
                Play them again
              </GameButton>
            </>
          ) : (
            `${left} new ${left === 1 ? 'word' : 'words'} left`
          )}
        </p>
        <div className="tv-buttons">
          <GameButton disabled={missing > 0 || left === 0 || !ready} onPress={onStart}>
            {missing > 0 ? `Need ${missing} more to start` : 'Start game'}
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

function Scores({ room, onFix }: { room: DictRoom; onFix: (playerId: string, delta: number) => void }) {
  // Rows hold still while scores are being fixed, and only sort at the end.
  const ranked = room.phase === 'finale' ? rankedPlayers(room) : sortedPlayers(room)
  const best = Math.max(...ranked.map((player) => player.score))
  return (
    <ol className={ranked.length > 4 ? 'tv-scores two' : 'tv-scores'}>
      {ranked.map((player) => (
        <li key={player.id} className={player.score > 0 && player.score === best ? 'leader' : undefined}>
          <span>{player.name}</span>
          {room.phase === 'reveal' && room.gains[player.id] ? <em>{room.gains[player.id]! > 0 ? '+' : ''}{room.gains[player.id]}</em> : null}
          <PlusMinus name={player.name} score={player.score} onFix={(delta) => onFix(player.id, delta)} />
        </li>
      ))}
    </ol>
  )
}

function wordSize(word: string) {
  return `min(${Math.min(15, 150 / Math.max(word.length, 1)).toFixed(1)}vw, 30vh)`
}
