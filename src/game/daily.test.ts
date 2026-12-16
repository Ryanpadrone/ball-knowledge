import { describe, expect, it } from 'vitest'
import { cycleOrder, DAILY_POOL, dayNumber, LAUNCH_DATE, poolIndexForDay } from './daily.ts'
import { loadDaily, saveDaily, type DailyRecord, type RecordStore } from './dailyRecord.ts'

const local = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min)

describe('dayNumber', () => {
  const { year, month, day } = LAUNCH_DATE

  it('is 1 all through launch day', () => {
    expect(dayNumber(local(year, month, day, 0, 0))).toBe(1)
    expect(dayNumber(local(year, month, day, 12))).toBe(1)
    expect(dayNumber(local(year, month, day, 23, 59))).toBe(1)
  })

  it('goes up by one at local midnight', () => {
    expect(dayNumber(local(year, month, day + 1, 0, 0))).toBe(2)
    expect(dayNumber(local(year, month, day + 30))).toBe(31)
  })

  it('crosses month and year ends', () => {
    expect(dayNumber(local(2026, 12, 31))).toBe(16)
    expect(dayNumber(local(2027, 1, 1))).toBe(17)
    expect(dayNumber(local(2027, 12, 16))).toBe(366)
  })

  it('is not thrown off by daylight saving changes', () => {
    // Every day for two years is exactly one more than the day before,
    // including the days the clocks change.
    let prev = dayNumber(local(2027, 1, 1, 0, 30))
    for (let i = 1; i < 730; i++) {
      const next = dayNumber(local(2027, 1, 1 + i, 0, 30))
      expect(next).toBe(prev + 1)
      prev = next
    }
  })
})

describe('daily schedule', () => {
  it('shuffles the pool into a full order with no repeats', () => {
    const order = cycleOrder(217, 0)
    expect([...order].sort((a, b) => a - b)).toEqual(Array.from({ length: 217 }, (_, i) => i))
  })

  it('gives the same order every time (same day, same start for everyone)', () => {
    expect(cycleOrder(217, 0)).toEqual(cycleOrder(217, 0))
    expect(cycleOrder(217, 3)).toEqual(cycleOrder(217, 3))
  })

  it('uses a different order each cycle', () => {
    expect(cycleOrder(217, 1)).not.toEqual(cycleOrder(217, 0))
  })

  it('uses every pool entry exactly once per cycle', () => {
    const size = 50
    for (const cycle of [0, 1, 2]) {
      const days = Array.from({ length: size }, (_, i) => cycle * size + i + 1)
      const used = days.map((d) => poolIndexForDay(d, size))
      expect(new Set(used).size).toBe(size)
    }
  })

  it('treats days before launch as day 1', () => {
    expect(poolIndexForDay(0, 50)).toBe(poolIndexForDay(1, 50))
    expect(poolIndexForDay(-10, 50)).toBe(poolIndexForDay(1, 50))
  })

  it('has no duplicate pool entries', () => {
    const keys = DAILY_POOL.map(([kind, name]) => `${kind}:${name}`)
    expect(new Set(keys).size).toBe(keys.length)
  })
})

describe('daily record', () => {
  function memoryStore(): RecordStore & { items: Map<string, string> } {
    const items = new Map<string, string>()
    return { items, getItem: (k) => items.get(k) ?? null, setItem: (k, v) => void items.set(k, v) }
  }
  const finished: DailyRecord = {
    day: 4,
    chain: [
      { kind: 'college', label: 'LSU' },
      { kind: 'player', label: "Ja'Marr Chase" },
    ],
    score: 1,
    finished: true,
    reason: 'timeout',
  }

  it('returns null when today was not played', () => {
    expect(loadDaily(4, memoryStore())).toBeNull()
  })

  it('saves and loads a finished run', () => {
    const store = memoryStore()
    saveDaily(finished, store)
    expect(loadDaily(4, store)).toEqual(finished)
  })

  it('keeps each day separate', () => {
    const store = memoryStore()
    saveDaily(finished, store)
    expect(loadDaily(5, store)).toBeNull()
  })

  it('ends a run that was left mid-way, and remembers that', () => {
    const store = memoryStore()
    saveDaily({ ...finished, finished: false, reason: null }, store)
    const loaded = loadDaily(4, store)
    expect(loaded).toEqual({ ...finished, reason: 'left' })
    expect(JSON.parse(store.items.get('ball-knowledge:daily:4')!).finished).toBe(true)
  })

  it('ignores broken or mismatched saved data', () => {
    const store = memoryStore()
    store.items.set('ball-knowledge:daily:4', '{not json')
    expect(loadDaily(4, store)).toBeNull()
    store.items.set('ball-knowledge:daily:4', JSON.stringify({ ...finished, day: 9 }))
    expect(loadDaily(4, store)).toBeNull()
  })

  it('works without storage (blocked by the browser)', () => {
    expect(loadDaily(4, null)).toBeNull()
    expect(() => saveDaily(finished, null)).not.toThrow()
    const throwing: RecordStore = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('full')
      },
    }
    expect(loadDaily(4, throwing)).toBeNull()
    expect(() => saveDaily(finished, throwing)).not.toThrow()
  })
})
