import { useEffect, useState } from 'react'
import { deleteEverything, type PinData } from '../lib/db'
import { clearFailures, lockoutRemaining, registerFailure, verifyPin } from '../lib/pin'
import PinPad from './PinPad'

interface Props {
  pin: PinData
  onUnlock: () => void
}

export default function LockScreen({ pin, onUnlock }: Props) {
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const [wait, setWait] = useState(lockoutRemaining)
  const [forgot, setForgot] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  useEffect(() => {
    if (wait <= 0) return
    const i = setInterval(() => setWait(lockoutRemaining()), 500)
    return () => clearInterval(i)
  }, [wait])

  const submit = async (value: string) => {
    if (lockoutRemaining() > 0) return
    setBusy(true)
    const ok = await verifyPin(value, pin)
    setBusy(false)
    if (ok) {
      clearFailures()
      onUnlock()
      return
    }
    const w = registerFailure()
    setError(true)
    setMsg(w > 0 ? 'Forkert pinkode.' : `Forkert pinkode. Prøv igen.`)
    setWait(w)
    setTimeout(() => setError(false), 500)
  }

  if (forgot) {
    return (
      <div className="lock">
        <div className="lock-inner">
          <h1>Glemt pinkode?</h1>
          <p>
            Dine data findes kun på denne enhed, og pinkoden kan ikke nulstilles. Den eneste mulighed er at slette alle data
            i appen og starte forfra.
          </p>
          <p className="muted-text">
            Har du en backup-fil, kan du importere den bagefter under Indstillinger.
          </p>
          <label className="form-label">
            Skriv <strong>SLET</strong> for at slette alt
            <input value={confirmText} onChange={(e) => setConfirmText(e.target.value)} autoCapitalize="characters" />
          </label>
          <button
            className="primary danger-btn"
            disabled={confirmText.trim().toUpperCase() !== 'SLET'}
            onClick={async () => {
              await deleteEverything()
              location.hash = ''
              location.reload()
            }}
          >
            Slet alle data
          </button>
          <div className="actions center">
            <button className="link" onClick={() => setForgot(false)}>
              Tilbage
            </button>
          </div>
        </div>
      </div>
    )
  }

  const secs = Math.ceil(wait / 1000)
  return (
    <div className="lock">
      <div className="lock-inner">
        <PinPad
          length={pin.length}
          title="Indtast pinkode"
          message={wait > 0 ? `For mange forsøg. Vent ${secs > 60 ? `${Math.ceil(secs / 60)} min` : `${secs} sek`}.` : msg}
          error={error}
          disabled={busy || wait > 0}
          onComplete={submit}
        />
        <div className="actions center">
          <button className="link" onClick={() => setForgot(true)}>
            Glemt pinkode?
          </button>
        </div>
      </div>
    </div>
  )
}
