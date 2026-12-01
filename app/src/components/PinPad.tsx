import { useEffect, useState } from 'react'

interface Props {
  length: number
  title: string
  message?: string | null
  error?: boolean
  disabled?: boolean
  onComplete: (pin: string) => void
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del']

export default function PinPad({ length, title, message, error, disabled, onComplete }: Props) {
  const [value, setValue] = useState('')

  // Ryd feltet, når der kommer en ny besked (fx forkert kode)
  const [lastMsg, setLastMsg] = useState(message)
  if (message !== lastMsg) {
    setLastMsg(message)
    setValue('')
  }

  const press = (k: string) => {
    if (disabled) return
    if (k === 'del') return setValue((v) => v.slice(0, -1))
    if (value.length >= length) return
    const next = value + k
    setValue(next)
    if (next.length === length) {
      setTimeout(() => {
        onComplete(next)
        setValue('')
      }, 120)
    }
  }

  // fysisk tastatur
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key)
      else if (e.key === 'Backspace') press('del')
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  })

  return (
    <div className="pinpad">
      <h1 className="pin-title">{title}</h1>
      <div className={error ? 'pin-dots shake' : 'pin-dots'} aria-label={`${value.length} af ${length} cifre indtastet`} role="status">
        {Array.from({ length }, (_, i) => (
          <span key={i} className={i < value.length ? 'filled' : ''} />
        ))}
      </div>
      <p className={error ? 'pin-msg error' : 'pin-msg'} aria-live="polite">
        {message ?? ' '}
      </p>
      <div className="keys">
        {KEYS.map((k, i) =>
          k === '' ? (
            <span key={i} />
          ) : (
            <button
              key={i}
              type="button"
              className={k === 'del' ? 'key key-del' : 'key'}
              onClick={() => press(k)}
              disabled={disabled || (k === 'del' && value.length === 0)}
              aria-label={k === 'del' ? 'Slet' : k}
            >
              {k === 'del' ? '⌫' : k}
            </button>
          ),
        )}
      </div>
    </div>
  )
}
