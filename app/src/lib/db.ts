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
}

export const DEFAULT_SETTINGS: Settings = {
  worryTime: '18:00',
  worryDuration: 15,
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
}

let dbPromise: Promise<IDBPDatabase<MctDB>> | null = null

function db() {
  if (!dbPromise) {
    dbPromise = openDB<MctDB>('mct-app', 2, {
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

/* ---------- Eksport / import ---------- */

export interface Backup {
  app: 'mct-app'
  version: 1 | 2
  exportedAt: string
  settings: Settings
  worries: Worry[]
  cas?: CasEntry[]
}

export async function exportData(): Promise<Backup> {
  return {
    app: 'mct-app',
    version: 2,
    exportedAt: new Date().toISOString(),
    settings: await getSettings(),
    worries: await listWorries(),
    cas: await listCas(),
  }
}

const isScore = (n: unknown) => typeof n === 'number' && n >= 0 && n <= 100

export async function importData(raw: unknown): Promise<{ worries: number; cas: number }> {
  const b = raw as Partial<Backup>
  if (!b || b.app !== 'mct-app' || !Array.isArray(b.worries)) {
    throw new Error('Filen ligner ikke en backup fra denne app.')
  }
  const d = await db()
  const tx = d.transaction(['worries', 'settings', 'cas'], 'readwrite')
  let worries = 0
  let cas = 0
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
  if (b.settings) await tx.objectStore('settings').put({ ...DEFAULT_SETTINGS, ...b.settings }, 'main')
  await tx.done
  return { worries, cas }
}
