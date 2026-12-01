import { openDB, type DBSchema, type IDBPDatabase } from 'idb'

export type WorryStatus = 'pending' | 'released' | 'reviewed'

export interface Worry {
  id: string
  text: string
  createdAt: number
  status: WorryStatus
  /** Tidspunkt for gennemgang i bekymringstiden */
  resolvedAt?: number
}

export interface Settings {
  /** "HH:MM" */
  worryTime: string
  /** minutter */
  worryDuration: number
  /** læs instruktioner højt i øvelser */
  speak: boolean
  /** valgt stemme (voiceURI) */
  voiceURI?: string
  /** oplæsningshastighed */
  speechRate: number
  /** lydstyrke 0–1 */
  volume: number
  /** varighed af distanceret opmærksomhed (min) */
  dmMinutes: number
  /** pinkode (kun hash + salt gemmes) */
  pin?: PinData
  /** lås efter så mange sekunder i baggrunden (0 = straks) */
  lockAfter: number
}

export interface PinData {
  hash: string
  salt: string
  length: number
  iterations: number
}

export const DEFAULT_SETTINGS: Settings = {
  worryTime: '18:00',
  worryDuration: 15,
  speak: true,
  speechRate: 0.9,
  volume: 0.8,
  dmMinutes: 5,
  lockAfter: 60,
}

export interface ExerciseSession {
  id: string
  type: 'att' | 'dm'
  startedAt: number
  /** sekunder gennemført */
  seconds: number
  completed: boolean
  /** 0–10: hvor let var det at styre opmærksomheden / lade tanken være */
  rating?: number
}

export interface CasEntry {
  /** "YYYY-MM-DD" (lokal dato) */
  date: string
  /** 0–100: tid brugt på bekymring/grubleri */
  worry: number
  /** 0–100: trusselsmonitorering */
  threat: number
  /** 0–100: uhensigtsmæssig mestring */
  coping: number
  note?: string
  updatedAt: number
}

interface MctDB extends DBSchema {
  worries: {
    key: string
    value: Worry
    indexes: { 'by-status': WorryStatus; 'by-created': number }
  }
  settings: {
    key: string
    value: Settings
  }
  cas: {
    key: string
    value: CasEntry
  }
  sessions: {
    key: string
    value: ExerciseSession
  }
}

let dbPromise: Promise<IDBPDatabase<MctDB>> | null = null

function db() {
  if (!dbPromise) {
    dbPromise = openDB<MctDB>('mct-app', 3, {
      upgrade(d, oldVersion) {
        if (oldVersion < 1) {
          const worries = d.createObjectStore('worries', { keyPath: 'id' })
          worries.createIndex('by-status', 'status')
          worries.createIndex('by-created', 'createdAt')
          d.createObjectStore('settings')
        }
        if (oldVersion < 2) {
          d.createObjectStore('cas', { keyPath: 'date' })
        }
        if (oldVersion < 3) {
          d.createObjectStore('sessions', { keyPath: 'id' })
        }
      },
    })
  }
  return dbPromise
}

export async function addWorry(text: string): Promise<Worry> {
  const worry: Worry = {
    id: crypto.randomUUID(),
    text: text.trim(),
    createdAt: Date.now(),
    status: 'pending',
  }
  await (await db()).put('worries', worry)
  return worry
}

export async function listWorries(): Promise<Worry[]> {
  const all = await (await db()).getAllFromIndex('worries', 'by-created')
  return all.reverse()
}

export async function resolveWorry(id: string, status: Exclude<WorryStatus, 'pending'>) {
  const d = await db()
  const w = await d.get('worries', id)
  if (!w) return
  await d.put('worries', { ...w, status, resolvedAt: Date.now() })
}

export async function reopenWorry(id: string) {
  const d = await db()
  const w = await d.get('worries', id)
  if (!w) return
  await d.put('worries', { ...w, status: 'pending', resolvedAt: undefined })
}

export async function deleteWorry(id: string) {
  await (await db()).delete('worries', id)
}

export async function getSettings(): Promise<Settings> {
  const s = await (await db()).get('settings', 'main')
  return { ...DEFAULT_SETTINGS, ...s }
}

export async function saveSettings(s: Settings) {
  await (await db()).put('settings', s, 'main')
}

/** Opdater kun pinkoden – læser de nyeste indstillinger først. */
export async function savePin(pin: PinData | undefined) {
  const s = await getSettings()
  await saveSettings({ ...s, pin })
}

/** Sletter ALLE data på enheden. Kan ikke fortrydes. */
export async function deleteEverything() {
  if (dbPromise) {
    ;(await dbPromise).close()
    dbPromise = null
  }
  await new Promise<void>((resolve, reject) => {
    const r = indexedDB.deleteDatabase('mct-app')
    r.onsuccess = () => resolve()
    r.onerror = () => reject(r.error)
    r.onblocked = () => resolve()
  })
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith('mct.')) localStorage.removeItem(k)
  } catch {
    /* ignore */
  }
}

/* ---------- CAS ---------- */

export async function getCas(date: string): Promise<CasEntry | undefined> {
  return (await db()).get('cas', date)
}

/** Nyeste først */
export async function listCas(): Promise<CasEntry[]> {
  return (await (await db()).getAll('cas')).reverse()
}

export async function saveCas(entry: Omit<CasEntry, 'updatedAt'>) {
  const note = entry.note?.trim()
  await (await db()).put('cas', { ...entry, note: note || undefined, updatedAt: Date.now() })
}

export async function deleteCas(date: string) {
  await (await db()).delete('cas', date)
}

/* ---------- Øvelser ---------- */

export async function saveSession(s: ExerciseSession) {
  await (await db()).put('sessions', s)
}

/** Nyeste først */
export async function listSessions(): Promise<ExerciseSession[]> {
  const all = await (await db()).getAll('sessions')
  return all.sort((a, b) => b.startedAt - a.startedAt)
}

/* ---------- Eksport / import ---------- */

export interface Backup {
  app: 'mct-app'
  version: 1 | 2 | 3
  exportedAt: string
  settings: Settings
  worries: Worry[]
  cas?: CasEntry[]
  sessions?: ExerciseSession[]
}

export async function exportData(): Promise<Backup> {
  return {
    app: 'mct-app',
    version: 3,
    exportedAt: new Date().toISOString(),
    settings: await settingsWithoutPin(),
    worries: await listWorries(),
    cas: await listCas(),
    sessions: await listSessions(),
  }
}

async function settingsWithoutPin(): Promise<Settings> {
  const s = await getSettings()
  delete s.pin
  return s
}

const isScore = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 100

export async function importData(raw: unknown): Promise<{ worries: number; cas: number; sessions: number }> {
  const b = raw as Partial<Backup>
  if (!b || b.app !== 'mct-app' || !Array.isArray(b.worries)) {
    throw new Error('Filen ligner ikke en backup fra denne app.')
  }
  const current = await getSettings()
  const d = await db()
  const tx = d.transaction(['worries', 'settings', 'cas', 'sessions'], 'readwrite')
  let worries = 0
  let cas = 0
  let sessions = 0
  for (const w of b.worries) {
    if (typeof w?.id === 'string' && typeof w.text === 'string') {
      await tx.objectStore('worries').put(w)
      worries++
    }
  }
  for (const c of b.cas ?? []) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(c?.date ?? '') && isScore(c.worry) && isScore(c.threat) && isScore(c.coping)) {
      await tx.objectStore('cas').put(c)
      cas++
    }
  }
  for (const s of b.sessions ?? []) {
    if (typeof s?.id === 'string' && (s.type === 'att' || s.type === 'dm') && typeof s.startedAt === 'number') {
      await tx.objectStore('sessions').put(s)
      sessions++
    }
  }
  if (b.settings) {
    // pinkoden følger enheden, ikke backuppen
    await tx.objectStore('settings').put({ ...DEFAULT_SETTINGS, ...b.settings, pin: current.pin, lockAfter: current.lockAfter }, 'main')
  }
  await tx.done
  return { worries, cas, sessions }
}
