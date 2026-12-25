import { useEffect, useRef, useState, type ReactNode } from 'react'

/**
 * A button that moves the game along. It ignores taps for a moment after it appears, so a
 * double tap on the last button can't press this one too. With `confirm`, it takes two taps.
 */
export function GameButton({
  children,
  confirm,
  onPress,
  className = 'btn primary',
  disabled = false,
  autoFocus = false,
}: {
  children: ReactNode
  confirm?: string
  onPress: () => void
  className?: string
  disabled?: boolean
  autoFocus?: boolean
}) {
  const [ready, setReady] = useState(false)
  const [asking, setAsking] = useState(false)
  const last = useRef(0)
  useEffect(() => {
    const id = window.setTimeout(() => setReady(true), 1200)
    return () => window.clearTimeout(id)
  }, [])
  useEffect(() => {
    if (!asking) return
    const id = window.setTimeout(() => setAsking(false), 5000)
    return () => window.clearTimeout(id)
  }, [asking])
  return (
    <button
      className={className}
      type="button"
      disabled={disabled}
      aria-disabled={!ready || undefined}
      autoFocus={autoFocus}
      onClick={(event) => {
        const at = event.timeStamp
        // Held-down remote buttons and quick double taps both arrive close together.
        if (!ready || at - last.current < 500) return
        last.current = at
        if (confirm && !asking) {
          setAsking(true)
          return
        }
        setAsking(false)
        onPress()
      }}
    >
      {asking ? confirm : children}
    </button>
  )
}

export function PlusMinus({ name, score, onFix }: { name: string; score: number; onFix: (delta: number) => void }) {
  return (
    <span className="plus-minus">
      <button type="button" aria-label={`Take a point from ${name}`} onClick={() => onFix(-1)}>
        −
      </button>
      <strong>{score}</strong>
      <button type="button" aria-label={`Give a point to ${name}`} onClick={() => onFix(1)}>
        +
      </button>
    </span>
  )
}

/** The same score controls, on the first player's phone. */
export function PhoneScores({
  players,
  notes = {},
  canUndo,
  onFix,
  onUndo,
}: {
  players: { id: string; name: string; score: number }[]
  notes?: Record<string, string>
  canUndo: boolean
  onFix: (playerId: string, delta: number) => void
  onUndo: () => void
}) {
  return (
    <section className="phone-scores" aria-label="Fix the scores">
      <header>
        <h2>Fix the scores</h2>
        <button type="button" disabled={!canUndo} onClick={onUndo}>
          Undo
        </button>
      </header>
      {players.map((player) => (
        <div key={player.id}>
          <p>
            {player.name}
            {notes[player.id] ? <small>{notes[player.id]}</small> : null}
          </p>
          <PlusMinus name={player.name} score={player.score} onFix={(delta) => onFix(player.id, delta)} />
        </div>
      ))}
    </section>
  )
}
