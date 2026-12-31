import { PALETTE } from './palette.ts'
import type { PixelTarget } from './pixelFont.ts'

// Sprites are drawn as text grids: one character per pixel, '.' is see-through,
// and every other character is looked up in a legend (character → color).
// This is the temporary-art format: replacing the art means editing the grids
// below, no code changes. Animated characters (#5) build on the same format.

export interface Sprite {
  w: number
  h: number
  rows: string[]
}

export type Legend = Record<string, string>

export function sprite(rows: string[]): Sprite {
  const w = rows[0]?.length ?? 0
  if (rows.some((r) => r.length !== w)) throw new Error(`sprite rows must all be ${w} wide`)
  return { w, h: rows.length, rows }
}

/** Draws a sprite with its top-left at (x, y); `flip` mirrors it left-right. */
export function drawSprite(ctx: PixelTarget, s: Sprite, legend: Legend, x: number, y: number, flip = false): void {
  for (let row = 0; row < s.h; row++) {
    const line = s.rows[row]
    for (let col = 0; col < s.w; col++) {
      const ch = line[flip ? s.w - 1 - col : col]
      if (ch === '.') continue
      const color = legend[ch]
      if (!color) throw new Error(`sprite uses '${ch}' but the legend has no color for it`)
      ctx.fillStyle = color
      ctx.fillRect(x + col, y + row, 1, 1)
    }
  }
}

// ---- Sideline people (tiny, seen from the press box side) ----

/** A player sitting on the near bench, back to the camera. */
export const BENCH_PLAYER = sprite([
  '.hh.',
  'hhhh',
  'jttj',
  'jjjj',
  '.pp.',
])

/** A player standing on the far sideline, facing the camera. */
export const STANDING_PLAYER = sprite([
  '.hh.',
  '.ss.',
  'jttj',
  'jjjj',
  '.jj.',
  '.pp.',
  '.p.p',
])

/** A photographer kneeling on the near sideline, camera pointed upfield. */
export const PHOTOGRAPHER = sprite([
  '.kk..',
  '.ss..',
  'vvccl',
  '.vv..',
  'vvv..',
])

/** Goal post, seen from the side: two uprights, crossbar and gooseneck. */
export const GOAL_POST = sprite([
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'y........y.',
  'yyyyyyyyyyo',
  '....yo.....',
  '....yo.....',
  '....yo.....',
  '....yo.....',
  '...yyo.....',
  '...y.......',
  '...yo......',
  '...yo......',
  '...yo......',
  '...yo......',
  '..ooooo....',
])

export const GOAL_POST_LEGEND: Legend = { y: PALETTE.goalPost, o: PALETTE.goalPostShade }

export const HOME_LEGEND = (skin: string): Legend => ({
  h: PALETTE.homeJersey,
  j: PALETTE.homeJersey,
  t: PALETTE.homeTrim,
  p: PALETTE.white,
  s: skin,
})

export const AWAY_LEGEND = (skin: string): Legend => ({
  h: PALETTE.awayJersey,
  j: PALETTE.awayJersey,
  t: PALETTE.awayTrim,
  p: PALETTE.white,
  s: skin,
})

export const PHOTOGRAPHER_LEGEND = (skin: string): Legend => ({
  k: PALETTE.black,
  s: skin,
  v: PALETTE.vest,
  c: PALETTE.camera,
  l: PALETTE.cameraLens,
})
