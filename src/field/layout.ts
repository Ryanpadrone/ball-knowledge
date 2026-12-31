// Geometry of the pixel-art field. Everything is drawn into a small
// VIEW_W × VIEW_H buffer and scaled up, so all numbers here are "art pixels".
//
// The world is measured in yards along the field, left to right, with no end.
// It is a row of identical field segments, each SEGMENT_YARDS long:
//
//   | end zone 10 | 100-yard field (goal line to goal line) | end zone 10 |
//   0             10                                         110           120
//
// Segment k covers world yards [k·120, (k+1)·120). Only the segments on screen
// are drawn, from one pre-drawn image, so any distance costs the same.

export const VIEW_W = 320
export const VIEW_H = 180
export const PX_PER_YARD = 8
/** How many yards fit across the screen. */
export const VIEW_YARDS = VIEW_W / PX_PER_YARD

export const END_ZONE_YARDS = 10
export const FIELD_YARDS = 100
export const SEGMENT_YARDS = FIELD_YARDS + 2 * END_ZONE_YARDS
export const SEGMENT_PX = SEGMENT_YARDS * PX_PER_YARD

// Vertical bands, top to bottom (art pixels).
export const STANDS_TOP = 0
export const WALL_TOP = 38
/** The far sideline strip (where the chain crew will stand). */
export const FAR_SIDELINE_TOP = 47
/** The playing surface, sideline to sideline (53⅓ yards, squeezed). */
export const FIELD_TOP = 58
export const FIELD_BOTTOM = 164
/** The near sideline strip (benches, photographers), down to the bottom edge. */
export const NEAR_SIDELINE_BOTTOM = VIEW_H

export const FIELD_HEIGHT = FIELD_BOTTOM - FIELD_TOP
/** The pre-drawn segment image covers both sidelines and the field. */
export const SEGMENT_TOP = FAR_SIDELINE_TOP
export const SEGMENT_HEIGHT = NEAR_SIDELINE_BOTTOM - SEGMENT_TOP

/** Which segment a world yard falls in (works for negative yards too). */
export function segmentOf(worldYard: number): number {
  return Math.floor(worldYard / SEGMENT_YARDS)
}

/** Position inside its segment, 0 ≤ local < SEGMENT_YARDS. */
export function localYard(worldYard: number): number {
  return worldYard - segmentOf(worldYard) * SEGMENT_YARDS
}

/**
 * The number painted on the field at a local yard line, like a real field:
 * 10, 20, 30, 40, 50, 40, 30, 20, 10. Null where there's no number
 * (goal lines, end zones, lines that aren't a multiple of 10).
 */
export function yardNumberAt(local: number): number | null {
  const fromLeftGoal = local - END_ZONE_YARDS
  if (fromLeftGoal <= 0 || fromLeftGoal >= FIELD_YARDS || fromLeftGoal % 10 !== 0) return null
  return Math.min(fromLeftGoal, FIELD_YARDS - fromLeftGoal)
}

/** Which way the arrow next to a yard number points: toward the nearer goal. */
export function yardArrowAt(local: number): 'left' | 'right' | null {
  const fromLeftGoal = local - END_ZONE_YARDS
  if (yardNumberAt(local) === null || fromLeftGoal === FIELD_YARDS / 2) return null
  return fromLeftGoal < FIELD_YARDS / 2 ? 'left' : 'right'
}

/** The segments that overlap the screen when its left edge is at `leftYard`. */
export function visibleSegments(leftYard: number): number[] {
  const first = segmentOf(leftYard)
  const last = segmentOf(leftYard + VIEW_YARDS)
  const out: number[] = []
  for (let s = first; s <= last; s++) out.push(s)
  return out
}

/** World yard → screen x (art pixels, whole pixels) for a camera centered on `cameraYard`. */
export function screenX(worldYard: number, cameraYard: number): number {
  return Math.round((worldYard - cameraYard) * PX_PER_YARD + VIEW_W / 2)
}

/** Plain-words position, like a broadcast: "Field 1 · own 35", "Field 2 · end zone". */
export function describeYard(worldYard: number): string {
  const field = `Field ${segmentOf(worldYard) + 1}`
  const fromLeftGoal = localYard(worldYard) - END_ZONE_YARDS
  if (fromLeftGoal < 0 || fromLeftGoal > FIELD_YARDS) return `${field} · end zone`
  const line = Math.round(fromLeftGoal)
  if (line === FIELD_YARDS / 2) return `${field} · midfield`
  return line < FIELD_YARDS / 2 ? `${field} · own ${line}` : `${field} · opp ${FIELD_YARDS - line}`
}
