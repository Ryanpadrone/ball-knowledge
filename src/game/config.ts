// Tunable gameplay values, in one place. Game rules elsewhere read these
// instead of hardcoding numbers, so they can be adjusted without code changes.

export type AnimationName = 'kickoff' | 'gain' | 'tackle' | 'measurement'

export interface AnimationConfig {
  /**
   * Safety limit: if the screen hasn't reported the animation as finished by
   * then (a stuck animation, a background tab), the game moves on by itself.
   * The answer clock never runs during an animation, so this never costs time.
   */
  maxMs: number
  /** Whether the player can skip it (tap / Enter / Skip button). */
  skippable: boolean
}

export const GAME_CONFIG = {
  /** Seconds to answer each link. */
  linkSeconds: 20,

  animations: {
    kickoff: { maxMs: 8_000, skippable: true },
    gain: { maxMs: 4_000, skippable: false },
    tackle: { maxMs: 5_000, skippable: false },
    measurement: { maxMs: 45_000, skippable: true },
  } satisfies Record<AnimationName, AnimationConfig>,
}
