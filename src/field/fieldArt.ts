import { mulberry32 } from '../lib/random.ts'
import {
  END_ZONE_YARDS,
  FIELD_BOTTOM,
  FIELD_HEIGHT,
  FIELD_TOP,
  FIELD_YARDS,
  PX_PER_YARD,
  SEGMENT_HEIGHT,
  SEGMENT_PX,
  SEGMENT_TOP,
  SEGMENT_YARDS,
  STANDS_TOP,
  WALL_TOP,
  FAR_SIDELINE_TOP,
  yardArrowAt,
  yardNumberAt,
} from './layout.ts'
import { CROWD_SHIRTS, PALETTE, SKIN_TONES } from './palette.ts'
import { drawText, textWidth } from './pixelFont.ts'
import {
  AWAY_LEGEND,
  BENCH_PLAYER,
  drawSprite,
  GOAL_POST,
  GOAL_POST_LEGEND,
  HOME_LEGEND,
  PHOTOGRAPHER,
  PHOTOGRAPHER_LEGEND,
  STANDING_PLAYER,
  type Sprite,
  type Legend,
} from './sprites.ts'

// Pre-draws the static art once. Each frame then only copies these images,
// which is what keeps very long runs smooth.

export type Canvas = HTMLCanvasElement | OffscreenCanvas
type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D

export interface FieldArt {
  /** One full field: far sideline, end zone, 100 yards, end zone, near sideline. */
  segment: Canvas
  /** Crowd tiles, repeated across the stands: [calm, cheer A, cheer B]. */
  crowd: Canvas[]
  /** Stadium wall with boards, repeated along the far side. */
  wall: Canvas
  goalPost: Canvas
  /** Out-of-bounds ground behind field 1's end line (there's no field before field 1). */
  beyond: Canvas
}

/**
 * An end zone's colored area, inside its white lines (end line, goal line,
 * both sidelines). Laid over the field segment at END_ZONE_INSET.
 */
export const END_ZONE_INSET = { x: 1, y: FIELD_TOP - SEGMENT_TOP + 1 }
export const END_ZONE_W = END_ZONE_YARDS * PX_PER_YARD - 2
export const END_ZONE_H = FIELD_HEIGHT - 2

export const CROWD_TILE_W = 64
export const CROWD_H = WALL_TOP - STANDS_TOP
export const WALL_TILE_W = 160
export const WALL_H = FAR_SIDELINE_TOP - WALL_TOP

let cached: FieldArt | null = null

/** The field art, drawn the first time it's needed. */
export function getFieldArt(): FieldArt {
  cached ??= {
    segment: drawSegment(),
    crowd: [0, 1, 2].map(drawCrowd),
    wall: drawWall(),
    goalPost: spriteCanvas(GOAL_POST, GOAL_POST_LEGEND),
    beyond: drawBeyond(),
  }
  return cached
}

const endZones = new Map<string, Canvas>()

/**
 * One end zone in a color, with "BALL KNOWLEDGE" on two lines running along
 * it like real lettering: the left end zone reads bottom to top, the right one
 * top to bottom (each faces its own end line). Drawn once per color and side.
 */
export function endZoneArt(color: { fill: string; speck: string }, side: 'left' | 'right'): Canvas {
  const key = `${color.fill}-${side}`
  let art = endZones.get(key)
  if (!art) {
    const { canvas, ctx } = makeCanvas(END_ZONE_W, END_ZONE_H)
    ctx.fillStyle = color.fill
    ctx.fillRect(0, 0, END_ZONE_W, END_ZONE_H)
    speckle(ctx, 0, 0, END_ZONE_W, END_ZONE_H, color.speck, 0.05, side === 'left' ? 14 : 15)
    drawRotatedLines(ctx, ['BALL', 'KNOWLEDGE'], END_ZONE_W / 2, Math.round(END_ZONE_H / 2), side === 'left' ? 3 : 1, 2)
    art = canvas
    endZones.set(key, art)
  }
  return art
}

function makeCanvas(w: number, h: number): { canvas: Canvas; ctx: Ctx } {
  const canvas: Canvas = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h })
  const ctx = canvas.getContext('2d') as Ctx | null
  if (!ctx) throw new Error('2D canvas not supported')
  ctx.imageSmoothingEnabled = false
  return { canvas, ctx }
}

function spriteCanvas(s: Sprite, legend: Legend): Canvas {
  const { canvas, ctx } = makeCanvas(s.w, s.h)
  drawSprite(ctx, s, legend, 0, 0)
  return canvas
}

/** Scatter single darker pixels over an area for texture. */
function speckle(ctx: Ctx, x: number, y: number, w: number, h: number, color: string, density: number, seed: number) {
  const random = mulberry32(seed)
  ctx.fillStyle = color
  const count = Math.round(w * h * density)
  for (let i = 0; i < count; i++) ctx.fillRect(x + Math.floor(random() * w), y + Math.floor(random() * h), 1, 1)
}

/** 3×5 arrow pointing toward the nearer goal, as painted next to yard numbers. */
function drawArrow(ctx: Ctx, x: number, y: number, dir: 'left' | 'right') {
  const rows = ['001', '011', '111', '011', '001']
  ctx.fillStyle = PALETTE.white
  rows.forEach((row, r) => {
    for (let c = 0; c < 3; c++) {
      const bit = row[dir === 'left' ? c : 2 - c]
      if (bit === '1') ctx.fillRect(x + c, y + r, 1, 1)
    }
  })
}

/**
 * Lines of text, each centered, as one block turned a quarter turn around its
 * center (1 = clockwise, 3 = counterclockwise). Stays pixel-exact.
 */
function drawRotatedLines(ctx: Ctx, lines: string[], cx: number, cy: number, turns: 1 | 3, scale: number) {
  const lineH = 5 * scale
  const gap = 2 * scale
  const blockH = lines.length * lineH + (lines.length - 1) * gap
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate((turns * Math.PI) / 2)
  lines.forEach((line, i) => {
    const w = textWidth(line, scale)
    drawText(ctx, line, -Math.round(w / 2), -Math.round(blockH / 2) + i * (lineH + gap), PALETTE.white, scale)
  })
  ctx.restore()
}

function drawSegment(): Canvas {
  const { canvas, ctx } = makeCanvas(SEGMENT_PX, SEGMENT_HEIGHT)
  const top = FIELD_TOP - SEGMENT_TOP // field rows inside this image
  const bottom = FIELD_BOTTOM - SEGMENT_TOP
  const ezLeft = END_ZONE_YARDS * PX_PER_YARD
  const ezRight = (END_ZONE_YARDS + FIELD_YARDS) * PX_PER_YARD
  const x = (yard: number) => yard * PX_PER_YARD

  // Sidelines (outside the field).
  ctx.fillStyle = PALETTE.sideline
  ctx.fillRect(0, 0, SEGMENT_PX, top)
  ctx.fillRect(0, bottom, SEGMENT_PX, SEGMENT_HEIGHT - bottom)
  speckle(ctx, 0, 0, SEGMENT_PX, top, PALETTE.sidelineSpeck, 0.05, 11)
  speckle(ctx, 0, bottom, SEGMENT_PX, SEGMENT_HEIGHT - bottom, PALETTE.sidelineSpeck, 0.05, 12)

  // Mowing stripes every 5 yards. (End zones are colored per field and laid
  // on top when drawing: see endZoneArt.)
  for (let yard = END_ZONE_YARDS; yard < END_ZONE_YARDS + FIELD_YARDS; yard += 5) {
    ctx.fillStyle = ((yard - END_ZONE_YARDS) / 5) % 2 === 0 ? PALETTE.turfLight : PALETTE.turfDark
    ctx.fillRect(x(yard), top, x(5), FIELD_HEIGHT)
  }
  speckle(ctx, ezLeft, top, ezRight - ezLeft, FIELD_HEIGHT, PALETTE.turfSpeck, 0.035, 13)

  // White lines: sidelines, end lines, goal lines (2px), yard lines every 5.
  ctx.fillStyle = PALETTE.white
  ctx.fillRect(0, top, SEGMENT_PX, 1)
  ctx.fillRect(0, bottom - 1, SEGMENT_PX, 1)
  ctx.fillRect(0, top, 1, FIELD_HEIGHT)
  ctx.fillRect(SEGMENT_PX - 1, top, 1, FIELD_HEIGHT)
  ctx.fillRect(ezLeft - 1, top, 2, FIELD_HEIGHT)
  ctx.fillRect(ezRight - 1, top, 2, FIELD_HEIGHT)
  for (let yard = END_ZONE_YARDS + 5; yard < END_ZONE_YARDS + FIELD_YARDS; yard += 5) ctx.fillRect(x(yard), top, 1, FIELD_HEIGHT)

  // Hash marks every yard: inbound marks at both sidelines and two hash rows.
  const hashA = top + Math.round(FIELD_HEIGHT * 0.44)
  const hashB = top + Math.round(FIELD_HEIGHT * 0.56)
  for (let yard = END_ZONE_YARDS + 1; yard < END_ZONE_YARDS + FIELD_YARDS; yard++) {
    if ((yard - END_ZONE_YARDS) % 5 === 0) continue
    const hx = x(yard)
    ctx.fillRect(hx, top + 1, 1, 2)
    ctx.fillRect(hx, bottom - 3, 1, 2)
    ctx.fillRect(hx, hashA - 1, 1, 2)
    ctx.fillRect(hx, hashB, 1, 2)
  }

  // Yard numbers every 10, split by the line, with arrows toward the nearer
  // goal. (Real far-side numbers look upside down from the press box; here
  // they're upright, because "0E" for 30 reads like a glitch.)
  const numberScale = 2
  const nearY = bottom - Math.round(FIELD_HEIGHT * 0.16) - 5 * numberScale
  const farY = top + Math.round(FIELD_HEIGHT * 0.16)
  for (let yard = END_ZONE_YARDS + 10; yard < END_ZONE_YARDS + FIELD_YARDS; yard += 10) {
    const label = String(yardNumberAt(yard))
    const lx = x(yard)
    const w = textWidth(label, numberScale)
    drawText(ctx, label, lx - Math.floor(w / 2), nearY, PALETTE.white, numberScale)
    drawText(ctx, label, lx - Math.floor(w / 2), farY, PALETTE.white, numberScale)
    const arrow = yardArrowAt(yard)
    if (arrow) {
      const ax = arrow === 'left' ? lx - Math.floor(w / 2) - 5 : lx + Math.ceil(w / 2) + 2
      drawArrow(ctx, ax, nearY + 3, arrow)
      drawArrow(ctx, ax, farY + 3, arrow)
    }
  }

  // Far sideline: the visiting team standing between the 30s. The chain crew
  // area stays empty: the chain only appears in the postgame measurement.
  const random = mulberry32(21)
  for (let yard = END_ZONE_YARDS + 32; yard < END_ZONE_YARDS + 68; yard += 1.5) {
    if (random() < 0.3) continue
    const skin = SKIN_TONES[Math.floor(random() * SKIN_TONES.length)]
    drawSprite(ctx, STANDING_PLAYER, AWAY_LEGEND(skin), Math.round(x(yard)), 2 + Math.round(random()), random() < 0.5)
  }

  // Near sideline: home bench with players, photographers by the end zones.
  const benchY = bottom + 9
  const benchFrom = x(END_ZONE_YARDS + 30)
  const benchTo = x(END_ZONE_YARDS + 70)
  for (let bx = benchFrom; bx < benchTo; bx += 6) {
    if (random() < 0.25) continue
    const skin = SKIN_TONES[Math.floor(random() * SKIN_TONES.length)]
    drawSprite(ctx, BENCH_PLAYER, HOME_LEGEND(skin), bx + Math.round(random()), benchY - 4)
  }
  ctx.fillStyle = PALETTE.benchTop
  ctx.fillRect(benchFrom - 2, benchY + 1, benchTo - benchFrom + 4, 1)
  ctx.fillStyle = PALETTE.bench
  ctx.fillRect(benchFrom - 2, benchY + 2, benchTo - benchFrom + 4, 2)
  for (const yard of [2, 5.5, 8, SEGMENT_YARDS - 8.5, SEGMENT_YARDS - 5, SEGMENT_YARDS - 2.5]) {
    const skin = SKIN_TONES[Math.floor(random() * SKIN_TONES.length)]
    const facesRight = yard < SEGMENT_YARDS / 2
    drawSprite(ctx, PHOTOGRAPHER, PHOTOGRAPHER_LEGEND(skin), Math.round(x(yard)), bottom + 5 + Math.round(random() * 2), !facesRight)
  }

  return canvas
}

/** Plain sideline turf, the same size as a segment, for the area behind field 1. */
function drawBeyond(): Canvas {
  const { canvas, ctx } = makeCanvas(SEGMENT_PX, SEGMENT_HEIGHT)
  ctx.fillStyle = PALETTE.sideline
  ctx.fillRect(0, 0, SEGMENT_PX, SEGMENT_HEIGHT)
  speckle(ctx, 0, 0, SEGMENT_PX, SEGMENT_HEIGHT, PALETTE.sidelineSpeck, 0.05, 16)
  return canvas
}

/**
 * One tile of the stands. Variant 0 is a calm crowd; 1 and 2 are two cheering
 * poses (different fans jumping with arms up) that alternate when it's loud.
 * Fans are 3 px wide with a 1 px gap and rows 6 px apart, so they read as
 * people rather than noise. Most wear the two teams' colors.
 */
function drawCrowd(variant: number): Canvas {
  const { canvas, ctx } = makeCanvas(CROWD_TILE_W, CROWD_H)
  const ROW = 6
  // Seat rows: a dark seat-back line under each row of fans.
  ctx.fillStyle = PALETTE.stands
  ctx.fillRect(0, 0, CROWD_TILE_W, CROWD_H)
  ctx.fillStyle = PALETTE.standsDark
  for (let y = ROW - 1; y < CROWD_H; y += ROW) ctx.fillRect(0, y, CROWD_TILE_W, 1)
  // An aisle with steps at the tile edge.
  ctx.fillStyle = PALETTE.stairs
  ctx.fillRect(0, 0, 3, CROWD_H)
  ctx.fillStyle = PALETTE.standsDark
  for (let y = 1; y < CROWD_H; y += 2) ctx.fillRect(0, y, 3, 1)

  // Fans: same seats and colors in every variant, only the poses change.
  const seats = mulberry32(31)
  const poses = mulberry32(40 + variant)
  for (let row = 0; row * ROW + 5 <= CROWD_H; row++) {
    for (let fx = 4; fx + 3 <= CROWD_TILE_W; fx += 4) {
      const fy = row * ROW
      const empty = seats() < 0.08
      const shirt = crowdShirt(seats())
      const skin = SKIN_TONES[Math.floor(seats() * SKIN_TONES.length)]
      const armLeft = seats() < 0.5
      const up = variant > 0 && poses() < 0.4
      if (empty) continue
      const y = up ? fy - 1 : fy
      // Head (2×2) over a 3-wide body.
      ctx.fillStyle = skin
      ctx.fillRect(fx + 1, Math.max(0, y + 1), 2, 2)
      ctx.fillStyle = shirt
      ctx.fillRect(fx, y + 3, 3, up ? 3 : 2)
      if (up) {
        ctx.fillStyle = shirt
        ctx.fillRect(armLeft ? fx : fx + 2, Math.max(0, y), 1, 3)
      }
    }
  }
  return canvas
}

/** Mostly home blue and white, some away red, a few other colors. */
function crowdShirt(r: number): string {
  if (r < 0.38) return PALETTE.homeJersey
  if (r < 0.55) return PALETTE.white
  if (r < 0.75) return PALETTE.awayJersey
  return CROWD_SHIRTS[Math.floor(((r - 0.75) / 0.25) * CROWD_SHIRTS.length)]
}

function drawWall(): Canvas {
  const { canvas, ctx } = makeCanvas(WALL_TILE_W, WALL_H)
  ctx.fillStyle = PALETTE.wall
  ctx.fillRect(0, 0, WALL_TILE_W, WALL_H)
  ctx.fillStyle = PALETTE.black
  ctx.fillRect(0, WALL_H - 1, WALL_TILE_W, 1)
  const boards: [string, string][] = [
    ['BALL KNOWLEDGE', PALETTE.boardA],
    ['DAILY CHAIN', PALETTE.boardB],
  ]
  const boardW = WALL_TILE_W / 2 - 4
  boards.forEach(([text, color], i) => {
    const bx = 2 + i * (WALL_TILE_W / 2)
    ctx.fillStyle = color
    ctx.fillRect(bx, 1, boardW, 7)
    drawText(ctx, text, bx + Math.round((boardW - textWidth(text)) / 2), 2, PALETTE.boardText)
  })
  return canvas
}
