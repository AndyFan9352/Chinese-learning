import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { DEFAULT_SETTINGS, type Settings } from './types'

export async function getSettings(): Promise<Settings> {
  const rows = await db.settings.toArray()
  const s: Settings = { ...DEFAULT_SETTINGS }
  for (const r of rows) (s as unknown as Record<string, unknown>)[r.key] = r.value
  return s
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]) {
  await db.settings.put({ key, value })
}

export function useSettings(): Settings {
  return useLiveQuery(getSettings, [], DEFAULT_SETTINGS)
}
