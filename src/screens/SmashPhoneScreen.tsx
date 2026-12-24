import { useEffect, useRef, useState } from 'react'
import { useStayAwake, useTick } from '../party/hooks'
import { SMASH_GAME_TITLE, SMASH_MAX_TEXT, SMASH_POINTS, type SmashCard } from '../smash/protocol'
import { cardById, gameLength, smashLeaderId, smashRanked } from '../smash/roomLogic'
import { useSmashRoom } from '../smash/useSmashRoom'

type PhoneProps = { roomCode: string; name: string; onLeave: () => void }

export function SmashPhoneScreen({ roomCode, name, onLeave }: PhoneProps) {
  const { room, selfId, now, send, fatal, notice } = useSmashRoom({ roomCode, name, role: 'player' })
  const time = useTick(now)
  useStayAwake()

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

  const { round, phase, deadlineMs } = room
  const card = cardById(room.cardId)
  const leads = smashLeaderId(room) === selfId
  const seconds = Math.min(
    room.settings.seconds,
    Math.max(0, Math.ceil(((deadlineMs ?? time) - time) / 1000)),
  )

  function quit() {
    if (phase !== 'lobby' && !window.confirm('Leave the game? You’ll lose your points.')) return
    void send({ type: 'remove', playerId: selfId })
    onLeave()
  }

  let body = null
  if (phase === 'lobby') {
    const count = Object.keys(room.players).length
    body = (
      <>
        <h1>You’re in</h1>
        <p className="lede">
          {SMASH_GAME_TITLE}: {SMASH_POINTS.full} points for the whole answer, {SMASH_POINTS.half} for half, and{' '}
          {SMASH_POINTS.first} extra if you’re first. Spelling doesn’t have to be perfect.
        </p>
        {leads ? (
          <button className="btn primary" type="button" onClick={() => void send({ type: 'start', avoidIds: [] })}>
            {count === 1 ? 'Start on my own' : `Start with ${count} players`}
          </button>
        ) : (
          <p className="hint">Watch the TV. The game starts soon.</p>
        )}
      </>
    )
  } else if (phase === 'answering' && card) {
    const entry = room.entries[selfId]
    body = entry ? (
      <>
        <h1>It’s in</h1>
        {entry.texts.filter(Boolean).map((text, index) => (
          <p key={index} className="dict-mine">
            {text}
          </p>
        ))}
        <p className="hint">Waiting for everyone else.</p>
      </>
    ) : (
      <AnswerForm
        key={`${round}-${card.id}`}
        card={card}
        timeUp={deadlineMs !== null && time >= deadlineMs}
        onSend={(texts) => send({ type: 'answer', round, texts })}
      />
    )
  } else if (phase === 'reveal' && card) {
    const gained = room.gains[selfId] ?? 0
    const result = room.results[selfId]
    body = (
      <>
        <h1>{result === 'full' ? 'Got it!' : result === 'half' ? 'Half right' : room.entries[selfId] ? 'Not this time' : 'No answer'}</h1>
        <p className="lede">{card.kind === 'swap' ? card.parts.join(' ⇄ ') : card.answer}</p>
        <p className="hint">
          {gained > 0 ? `+${gained}${room.firstId === selfId ? ' (you were first)' : ''}. ` : ''}
          You have {me.score} {me.score === 1 ? 'point' : 'points'}.
          {room.entries[selfId] && result !== 'full' ? ' Think yours should count? The TV has a “Count it” button.' : ''}
        </p>
        {leads ? (
          <button className="btn primary" type="button" onClick={() => void send({ type: 'next', round, avoidIds: [] })}>
            {round >= gameLength(room.settings) ? 'See who won' : 'Next one'}
          </button>
        ) : null}
      </>
    )
  } else if (phase === 'finale') {
    const place = 1 + smashRanked(room).filter((p) => p.score > me.score).length
    body = (
      <>
        <h1>{place === 1 ? 'You won!' : `You came ${place}${place === 2 ? 'nd' : place === 3 ? 'rd' : 'th'}`}</h1>
        <p className="lede">
          {me.score} {me.score === 1 ? 'point' : 'points'}
        </p>
        {leads ? (
          <button className="btn primary" type="button" onClick={() => void send({ type: 'start', avoidIds: room.usedCardIds })}>
            Play again
          </button>
        ) : null}
      </>
    )
  }

  return (
    <main className="screen room dict-phone">
      <header className="dict-bar">
        <span>{me.name}</span>
        {phase === 'answering' ? <span className={seconds <= 10 ? 'timer urgent' : 'timer'}>{seconds}</span> : null}
        <button type="button" onClick={quit}>
          Leave
        </button>
      </header>
      {body}
      {notice ? (
        <p className="hint" role="alert">
          {notice}
        </p>
      ) : null}
    </main>
  )
}

function AnswerForm({
  card,
  timeUp,
  onSend,
}: {
  card: SmashCard
  timeUp: boolean
  onSend: (texts: string[]) => Promise<void>
}) {
  const swap = card.kind === 'swap'
  const [texts, setTexts] = useState(['', ''])
  const [busy, setBusy] = useState(false)
  const sentLate = useRef(false)
  const second = useRef<HTMLInputElement>(null)
  const typed = texts.some((text) => text.trim())
  const answer = swap ? texts : texts.slice(0, 1)

  async function submit() {
    if (!typed || busy) return
    setBusy(true)
    await onSend(answer)
    setBusy(false)
  }

  // Time ran out mid-answer: send what's there instead of losing it.
  useEffect(() => {
    if (!timeUp || sentLate.current || !typed) return
    sentLate.current = true
    void onSend(swap ? texts : texts.slice(0, 1))
  }, [onSend, swap, texts, timeUp, typed])

  const input = (index: number) => ({
    type: 'text',
    value: texts[index],
    maxLength: SMASH_MAX_TEXT,
    autoComplete: 'off',
    autoCorrect: 'off',
    spellCheck: false,
    disabled: timeUp,
    onChange: (event: { target: { value: string } }) =>
      setTexts((old) => old.map((text, i) => (i === index ? event.target.value : text))),
  })

  return (
    <form
      className="dict-form"
      onSubmit={(event) => {
        event.preventDefault()
        // Return on the first spoonerism box moves on instead of sending half an answer.
        if (swap && !texts[1]?.trim() && document.activeElement !== second.current) second.current?.focus()
        else void submit()
      }}
    >
      {swap ? (
        <>
          <label className="field smash-field">
            <span>{card.clues[0]}</span>
            <input {...input(0)} enterKeyHint="next" />
          </label>
          <label className="field smash-field">
            <span>Swap the opening sounds: {card.clues[1]}</span>
            <input {...input(1)} ref={second} enterKeyHint="send" />
          </label>
        </>
      ) : (
        <>
          <p className="smash-clue">{card.clues[0]}</p>
          <p className="smash-clue">
            <b>+</b> {card.clues[1]}
          </p>
          <label className="field smash-field">
            <span>Your smashed answer</span>
            <input {...input(0)} enterKeyHint="send" />
          </label>
        </>
      )}
      <button className="btn primary" type="submit" disabled={!typed || busy || timeUp}>
        {timeUp ? 'Time’s up' : 'Send it'}
      </button>
    </form>
  )
}
