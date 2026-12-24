import { useMemo } from 'react'
import qrcode from 'qrcode-generator'

export function JoinPanel({ roomCode }: { roomCode: string }) {
  const joinUrl = useMemo(() => {
    const url = new URL(window.location.href)
    url.search = `?room=${roomCode}`
    url.hash = ''
    return url.toString()
  }, [roomCode])
  const short = joinUrl.replace(/^https?:\/\//, '').replace(/(index\.html)?\?.*$/, '').replace(/\/$/, '')
  return (
    <div className="tv-join-row">
      <QrCode text={joinUrl} />
      <div>
        <p className="tv-task">Scan to join, or go to</p>
        <p className="tv-url">{short}</p>
        <p className="tv-task">and enter</p>
        <p className="tv-code">{roomCode}</p>
      </div>
    </div>
  )
}

export function Choice<T extends string | number>({
  label,
  options,
  names,
  value,
  onPick,
}: {
  label: string
  options: readonly T[]
  names?: Partial<Record<T, string>>
  value: T
  onPick: (value: T) => void
}) {
  return (
    <div className="tv-choice">
      <span>{label}</span>
      {options.map((option) => (
        <button
          key={option}
          className={option === value ? 'btn primary compact' : 'btn ghost compact'}
          type="button"
          aria-pressed={option === value}
          onClick={() => onPick(option)}
        >
          {names?.[option] ?? option}
        </button>
      ))}
    </div>
  )
}

function QrCode({ text }: { text: string }) {
  const { path, size } = useMemo(() => {
    const qr = qrcode(0, 'M')
    qr.addData(text)
    qr.make()
    const count = qr.getModuleCount()
    let d = ''
    for (let y = 0; y < count; y += 1) {
      for (let x = 0; x < count; x += 1) if (qr.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`
    }
    return { path: d, size: count + 6 }
  }, [text])
  return (
    <svg className="tv-qr" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code to join" shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={path} fill="#1a1410" />
    </svg>
  )
}

export function Timer({ seconds }: { seconds: number }) {
  return <p className={seconds <= 10 ? 'tv-timer urgent' : 'tv-timer'}>{seconds}</p>
}

