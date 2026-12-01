/** Oplæsning med enhedens egen stemme (Web Speech API). Intet sendes ud af enheden. */

export const speechSupported = typeof window !== 'undefined' && 'speechSynthesis' in window

export function danishVoices(): SpeechSynthesisVoice[] {
  if (!speechSupported) return []
  return speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().replace('_', '-').startsWith('da'))
}

/** Stemmer indlæses asynkront i nogle browsere. */
export function onVoicesChanged(cb: () => void): () => void {
  if (!speechSupported) return () => {}
  speechSynthesis.addEventListener('voiceschanged', cb)
  return () => speechSynthesis.removeEventListener('voiceschanged', cb)
}

export interface SpeakOptions {
  voiceURI?: string
  rate?: number
  onStart?: () => void
  onEnd?: () => void
}

export function speak(text: string, opts: SpeakOptions = {}) {
  if (!speechSupported) return
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'da-DK'
  const voices = danishVoices()
  const v = voices.find((x) => x.voiceURI === opts.voiceURI) ?? voices.find((x) => x.localService) ?? voices[0]
  try {
    if (v) u.voice = v
  } catch {
    /* brug standardstemmen */
  }
  u.rate = opts.rate ?? 0.9
  u.onstart = () => opts.onStart?.()
  u.onend = () => opts.onEnd?.()
  u.onerror = () => opts.onEnd?.()
  speechSynthesis.speak(u)
}

export function stopSpeaking() {
  if (speechSupported) speechSynthesis.cancel()
}

/** iOS: oplåser oplæsning, skal kaldes direkte fra et klik. */
export function unlockSpeech() {
  if (!speechSupported) return
  const u = new SpeechSynthesisUtterance(' ')
  u.volume = 0
  speechSynthesis.speak(u)
}
