import type { PinData } from './db'

const ITERATIONS = 200_000

const b64 = (buf: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

async function derive(pin: string, salt: Uint8Array, iterations: number): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256)
  return b64(bits)
}

export async function createPin(pin: string): Promise<PinData> {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return { hash: await derive(pin, salt, ITERATIONS), salt: b64(salt), length: pin.length, iterations: ITERATIONS }
}

export async function verifyPin(pin: string, data: PinData): Promise<boolean> {
  const h = await derive(pin, unb64(data.salt), data.iterations)
  // sammenlign uden at afsløre hvor tidligt de afviger
  if (h.length !== data.hash.length) return false
  let diff = 0
  for (let i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ data.hash.charCodeAt(i)
  return diff === 0
}

/* ---------- Forsinkelse efter forkerte forsøg ---------- */

const FAIL_KEY = 'mct.pinFails'
const FREE_ATTEMPTS = 5

interface Fails {
  count: number
  until: number
}

function readFails(): Fails {
  try {
    const v = JSON.parse(localStorage.getItem(FAIL_KEY) ?? '')
    if (typeof v?.count === 'number' && typeof v?.until === 'number') return v
  } catch {
    /* ignore */
  }
  return { count: 0, until: 0 }
}

function writeFails(f: Fails | null) {
  try {
    if (f) localStorage.setItem(FAIL_KEY, JSON.stringify(f))
    else localStorage.removeItem(FAIL_KEY)
  } catch {
    /* ignore */
  }
}

/** Millisekunder til næste forsøg er tilladt (0 = nu). */
export function lockoutRemaining(): number {
  return Math.max(0, readFails().until - Date.now())
}

export function registerFailure(): number {
  const f = readFails()
  const count = f.count + 1
  // efter 5 forkerte: 30 s, derefter fordobling op til 15 min
  const wait = count < FREE_ATTEMPTS ? 0 : Math.min(15 * 60_000, 30_000 * 2 ** (count - FREE_ATTEMPTS))
  writeFails({ count, until: Date.now() + wait })
  return wait
}

export function clearFailures() {
  writeFails(null)
}
