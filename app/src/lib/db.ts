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
}

let dbPromise: Promise<IDBPDatabase<MctDB>> | null = null

function db() {
  if (!dbPromise) {
    dbPromise = openDB<MctDB>('mct-app', 1, {
      upgrade(d) {
        const worries = d.createObjectStore('worries', { keyPath: 'id' })
        worries.createIndex('by-status', 'status')
        worries.createIndex('by-created', 'createdAt')
        d.createObjectStore('settings')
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

/* ---------- Eksport / import ---------- */

export interface Backup {
  app: 'mct-app'
  version: 1
  exportedAt: string
  settings: Settings
  worries: Worry[]
}

export async function exportData(): Promise<Backup> {
  return {
    app: 'mct-app',
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: await getSettings(),
    worries: await listWorries(),
  }
}

export async function importData(raw: unknown): Promise<number> {
  const b = raw as Partial<Backup>
  if (!b || b.app !== 'mct-app' || !Array.isArray(b.worries)) {
    throw new Error('Filen ligner ikke en backup fra denne app.')
  }
  const d = await db()
  const tx = d.transaction(['worries', 'settings'], 'readwrite')
  for (const w of b.worries) {
    if (typeof w?.id === 'string' && typeof w.text === 'string') {
      await tx.objectStore('worries').put(w)
    }
  }
  if (b.settings) await tx.objectStore('settings').put({ ...DEFAULT_SETTINGS, ...b.settings }, 'main')
  await tx.done
  return b.worries.length
}
