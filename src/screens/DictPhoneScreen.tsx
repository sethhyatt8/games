import { useEffect, useRef, useState } from 'react'
import { DICT_GAME_TITLE, DICT_MAX_TEXT, DICT_MIN_PLAYERS, POINTS } from '../dict/protocol'
import { freshWords, leaderId, rankedPlayers, sortedPlayers, type DictRoom } from '../dict/roomLogic'
import { revealProgress, secondsLeft } from '../dict/hooks'
import { GameButton, PhoneScores } from '../party/Controls'
import { useStayAwake, useTick } from '../party/hooks'
import { useDictRoom } from '../dict/useDictRoom'
import { wordById, type DictWord } from '../dict/words'

type PhoneProps = { roomCode: string; name: string; onLeave: () => void }

export function DictPhoneScreen({ roomCode, name, onLeave }: PhoneProps) {
  const { room, selfId, now, send, fatal, notice } = useDictRoom({ roomCode, name, role: 'player' })
  const time = useTick(now)
  const [draft, setDraft] = useState({ wordId: '', text: '' })
  useStayAwake()

  function quit() {
    if (room && room.phase !== 'lobby' && !window.confirm('Leave the game? You’ll lose your points.')) return
    void send({ type: 'remove', playerId: selfId })
    onLeave()
  }

  if (fatal) {
    return (
      <main className="screen">
        <h1>Couldn’t join</h1>
        <p className="lede">{fatal}</p>
        <button className="btn primary" type="button" onClick={onLeave}>
          Try again
        </button>
      </main>
    )
  }
  const me = room?.players[selfId]
  if (!room || !me) {
    return (
      <main className="screen">
        <p className="eyebrow">{roomCode}</p>
        <h1>Joining…</h1>
      </main>
    )
  }

  const word = room.wordId ? wordById(room.wordId) : undefined
  const leads = leaderId(room) === selfId
  const scores = (
    <PhoneScores
      players={sortedPlayers(room)}
      canUndo={room.fixes.length > 0}
      onFix={(playerId, delta) => void send({ type: 'fix', playerId, delta })}
      onUndo={() => void send({ type: 'undo' })}
    />
  )

  return (
    <main className="screen room dict-phone">
      <header className="dict-bar">
        <span>{me.name}</span>
        {room.phase === 'writing' || room.phase === 'voting' ? (
          <span className={secondsLeft(room, time) <= 10 ? 'timer urgent' : 'timer'}>
            {secondsLeft(room, time)}
          </span>
        ) : null}
        <button type="button" onClick={quit}>
          Leave
        </button>
      </header>
      {body()}
      {notice ? (
        <p className="hint" role="alert">
          {notice}
        </p>
      ) : null}
    </main>
  )

  function body() {
    if (!room) return null
    if (room.phase === 'lobby') {
      const count = Object.keys(room.players).length
      return (
        <>
          <h1>You’re in</h1>
          <p className="lede">
            {DICT_GAME_TITLE}: write a fake definition, then find the real one. You get {POINTS.foundReal} points
            for finding it and {POINTS.fooledOne} for each player you fool.
          </p>
          {leads ? (
            <>
              <GameButton
                key={count}
                confirm={`Tap again to start for all ${count}`}
                disabled={count < DICT_MIN_PLAYERS || freshWords(room).length === 0}
                onPress={() => void send({ type: 'start' })}
              >
                {count < DICT_MIN_PLAYERS ? 'Waiting for more players' : `Start with ${count} players`}
              </GameButton>
              <p className="hint">You joined first, so your phone can start the game. So can the TV.</p>
            </>
          ) : (
            <p className="hint">Watch the TV. The game starts soon.</p>
          )}
        </>
      )
    }
    if (!word) return null
    if (room.phase === 'writing') {
      const entry = room.entries[selfId]
      if (entry?.real) {
        return (
          <>
            <h1>You got it!</h1>
            <p className="lede">
              That’s the real definition, so you get {POINTS.wroteReal} points and sit out the vote. Don’t give it away.
            </p>
          </>
        )
      }
      if (entry) {
        return (
          <>
            <h1>It’s in</h1>
            <p className="dict-mine">{entry.text}</p>
            <p className="hint">
              {room.closing ? 'That’s everyone. Voting is about to start…' : 'Keep a straight face. Voting starts when everyone’s done.'}
            </p>
            <button
              className="btn ghost"
              type="button"
              onClick={() => {
                setDraft({ wordId: word.id, text: entry.text })
                void send({ type: 'change', round: room.round })
              }}
            >
              Change it
            </button>
          </>
        )
      }
      return (
        <WriteForm
          key={room.wordId}
          word={word}
          initial={draft.wordId === word.id ? draft.text : ''}
          timeUp={room.deadlineMs !== null && time >= room.deadlineMs}
          onSend={(text) => send({ type: 'write', round: room.round, text })}
        />
      )
    }
    if (room.phase === 'voting') {
      if (room.entries[selfId]?.real) {
        return (
          <>
            <h1>Sit this one out</h1>
            <p className="lede">You already know the answer. Enjoy watching them guess.</p>
          </>
        )
      }
      return (
        <VoteForm
          key={room.round}
          room={room}
          selfId={selfId}
          word={word}
          timeUp={room.deadlineMs !== null && time >= room.deadlineMs}
          onVote={(optionId) => send({ type: 'vote', round: room.round, optionId })}
          onChange={() => void send({ type: 'change', round: room.round })}
        />
      )
    }
    if (room.phase === 'reveal') {
      if (!revealProgress(room, time).done) {
        return (
          <>
            <h1>Eyes on the TV</h1>
            <p className="lede">Let’s see who fooled whom.</p>
          </>
        )
      }
      const gained = room.gains[selfId] ?? 0
      return (
        <>
          <h1>{gained === 0 ? 'No points' : `${gained > 0 ? '+' : ''}${gained}`}</h1>
          <p className="lede">
            {word.word}: {word.definition}
          </p>
          <p className="hint">
            You have {me?.score} {me?.score === 1 ? 'point' : 'points'}.
          </p>
          {leads ? (
            <>
              <GameButton key={room.round} onPress={() => void send({ type: 'next', round: room.round })}>
                {room.round >= room.total ? 'See who won' : 'Next word'}
              </GameButton>
              {scores}
            </>
          ) : null}
        </>
      )
    }
    const ranked = rankedPlayers(room)
    const place = 1 + ranked.filter((player) => player.score > (me?.score ?? 0)).length
    return (
      <>
        <h1>{place === 1 ? 'You won!' : `You came ${ordinal(place)}`}</h1>
        <p className="lede">
          {me?.score} {me?.score === 1 ? 'point' : 'points'}
        </p>
        {leads ? (
          <>
            <GameButton onPress={() => void send({ type: 'backToLobby' })}>Play more words</GameButton>
            {scores}
          </>
        ) : null}
      </>
    )
  }
}

function WordHeading({ word }: { word: DictWord }) {
  return (
    <div>
      <h1 className="dict-word">{word.word}</h1>
      <p className="hint">
        {word.say} · {word.partOfSpeech}
      </p>
    </div>
  )
}

function WriteForm({
  word,
  initial,
  timeUp,
  onSend,
}: {
  word: DictWord
  initial: string
  timeUp: boolean
  onSend: (text: string) => Promise<void>
}) {
  const [text, setText] = useState(initial)
  const [busy, setBusy] = useState(false)
  const sentLate = useRef(false)

  async function submit() {
    if (!text.trim() || busy) return
    setBusy(true)
    await onSend(text)
    setBusy(false)
  }

  // Time ran out mid-sentence: send what's there instead of losing it.
  useEffect(() => {
    if (!timeUp || sentLate.current || !text.trim()) return
    sentLate.current = true
    void onSend(text)
  }, [onSend, text, timeUp])

  return (
    <form
      className="dict-form"
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
    >
      <WordHeading word={word} />
      <label className="field">
        <span>Your fake definition</span>
        <textarea
          rows={3}
          maxLength={DICT_MAX_TEXT}
          value={text}
          enterKeyHint="send"
          disabled={timeUp}
          onChange={(event) => setText(event.target.value.replace(/\n/g, ' '))}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return
            event.preventDefault()
            void submit()
          }}
        />
      </label>
      <p className="hint">{DICT_MAX_TEXT - text.length} characters left</p>
      <button className="btn primary" type="submit" disabled={!text.trim() || busy || timeUp}>
        {timeUp ? 'Time’s up' : 'Send it'}
      </button>
    </form>
  )
}

function VoteForm({
  room,
  selfId,
  word,
  timeUp,
  onVote,
  onChange,
}: {
  room: DictRoom
  selfId: string
  word: DictWord
  timeUp: boolean
  onVote: (optionId: string) => Promise<void>
  onChange: () => void
}) {
  const [choice, setChoice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const voted = room.votes[selfId]
  const picked = voted ?? choice
  const sentLate = useRef(false)

  // Time ran out before they locked it in: count the one they'd tapped.
  useEffect(() => {
    if (!timeUp || !choice || voted || sentLate.current) return
    sentLate.current = true
    void onVote(choice)
  }, [choice, onVote, timeUp, voted])

  return (
    <>
      <WordHeading word={word} />
      <p className="lede">{voted ? 'Vote locked in.' : 'Which one is real?'}</p>
      <div className="dict-options">
        {room.options.map((option) => {
          const mine = option.authorIds.includes(selfId)
          return (
            <button
              key={option.id}
              type="button"
              className={picked === option.id ? 'picked' : undefined}
              aria-pressed={picked === option.id}
              disabled={mine || Boolean(voted)}
              onClick={() => setChoice(option.id)}
            >
              <b>{option.id}</b>
              <span>
                {option.text}
                {mine ? <em> Yours</em> : null}
              </span>
            </button>
          )
        })}
      </div>
      {voted ? (
        <button
          className="btn ghost"
          type="button"
          onClick={() => {
            sentLate.current = false
            onChange()
          }}
        >
          Change my vote
        </button>
      ) : (
        <button
          className="btn primary dict-lock"
          type="button"
          disabled={!choice || busy}
          onClick={async () => {
            if (!choice) return
            setBusy(true)
            await onVote(choice)
            setBusy(false)
          }}
        >
          {choice ? `Lock in ${choice}` : 'Pick one'}
        </button>
      )}
    </>
  )
}

function ordinal(n: number) {
  return `${n}${n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`
}
