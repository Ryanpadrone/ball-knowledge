import { useEffect, useState } from 'react'
import type { NflData } from '../data/types.ts'
import { buildIndex, type GameIndex } from './answer.ts'

export type GameDataState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; index: GameIndex }

/** Downloads public/data/nfl.json once and builds the lookup index. */
export function useGameData(): GameDataState {
  const [state, setState] = useState<GameDataState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetch(`${import.meta.env.BASE_URL}data/nfl.json`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return res.json() as Promise<NflData>
      })
      .then((data) => {
        if (!cancelled) setState({ status: 'ready', index: buildIndex(data) })
      })
      .catch((err: unknown) => {
        if (!cancelled) setState({ status: 'error', message: err instanceof Error ? err.message : String(err) })
      })
    return () => {
      cancelled = true
    }
  }, [])

  return state
}
