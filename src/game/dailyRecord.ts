import type { EndReason } from './chainGame.ts'
import type { Kind } from './graph.ts'

// Saves each Daily Chain run in the browser (localStorage), one entry per day,
// so the daily can only be played once. Links are saved as text, not data
// indexes, so old results still read correctly after nfl.json is rebuilt.
//
// The record is saved after every link. If the page is closed or reloaded
// mid-run, the next load finds an unfinished record and ends it right there
// ('left'): reloading can't be used to get a second try.

export type DailyEndReason = EndReason | 'left'

export interface DailyRecord {
  day: number
  chain: { kind: Kind; label: string }[]
  score: number
  finished: boolean
  reason: DailyEndReason | null
}

/** Where the records live. Tests pass their own; the app uses localStorage. */
export interface RecordStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const keyFor = (day: number) => `ball-knowledge:daily:${day}`

function browserStore(): RecordStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null // e.g. storage blocked by the browser
  }
}

export function saveDaily(record: DailyRecord, store = browserStore()): void {
  try {
    store?.setItem(keyFor(record.day), JSON.stringify(record))
  } catch {
    // Storage full or blocked: the run still plays, it just isn't remembered.
  }
}

/**
 * Today's record, if the daily was started. An unfinished record means the
 * page was left mid-run: it is closed as 'left' and saved that way.
 */
export function loadDaily(day: number, store = browserStore()): DailyRecord | null {
  let record: DailyRecord
  try {
    const raw = store?.getItem(keyFor(day))
    if (!raw) return null
    record = JSON.parse(raw) as DailyRecord
    if (record.day !== day || !Array.isArray(record.chain)) return null
  } catch {
    return null
  }
  if (!record.finished) {
    record = { ...record, finished: true, reason: 'left' }
    saveDaily(record, store)
  }
  return record
}
