import { CROWD_TILE_W, END_ZONE_INSET, endZoneArt, getFieldArt, WALL_TILE_W, type Canvas, type FieldArt } from './fieldArt.ts'
import { endZoneColorFor } from './palette.ts'
import { END_ZONE_YARDS, FIELD_HEIGHT, FIELD_TOP, FIELD_YARDS, PX_PER_YARD, SEGMENT_PX, SEGMENT_TOP, STANDS_TOP, VIEW_H, VIEW_W, WALL_TOP, visibleSegments } from './layout.ts'

// Draws one frame of the field into a small VIEW_W × VIEW_H buffer, then
// scales it onto the visible canvas with hard pixel edges.
// Per frame this only copies pre-drawn images (see fieldArt.ts): a handful of
// drawImage calls no matter how far down the field the run has gone.

/** The stands are farther away than the field, so they scroll a little slower. */
const STANDS_PARALLAX = 0.9

export interface FrameState {
  /** World yard at the center of the screen. */
  cameraYard: number
  /** Time in ms, for crowd animation. */
  timeMs: number
  /** 0 = quiet crowd, 1 = going wild. */
  excitement: number
}

export class FieldRenderer {
  readonly buffer: Canvas
  private readonly ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
  private readonly art: FieldArt

  constructor() {
    this.buffer = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(VIEW_W, VIEW_H) : Object.assign(document.createElement('canvas'), { width: VIEW_W, height: VIEW_H })
    const ctx = this.buffer.getContext('2d') as CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D | null
    if (!ctx) throw new Error('2D canvas not supported')
    ctx.imageSmoothingEnabled = false
    this.ctx = ctx
    this.art = getFieldArt()
  }

  draw({ cameraYard, timeMs, excitement }: FrameState): void {
    const { ctx, art } = this
    // Whole art pixels only, so nothing ever lands between pixels.
    const leftPx = Math.round(cameraYard * PX_PER_YARD) - VIEW_W / 2

    // Stands: pick the crowd pose. Quiet = still; louder = faster bouncing.
    const crowd = excitement < 0.15 ? art.crowd[0] : art.crowd[1 + (Math.floor(timeMs / (520 - 380 * Math.min(1, excitement))) % 2)]
    tile(ctx, crowd, CROWD_TILE_W, Math.round(leftPx * STANDS_PARALLAX), STANDS_TOP)
    tile(ctx, art.wall, WALL_TILE_W, leftPx, WALL_TOP)

    // Field segments on screen (one or two), each with both end zones in
    // that field's color. Field 1 (segment 0) is the first: behind it there's
    // only out-of-bounds ground.
    for (const s of visibleSegments(leftPx / PX_PER_YARD)) {
      const x = s * SEGMENT_PX - leftPx
      if (s < 0) {
        ctx.drawImage(art.beyond, x, SEGMENT_TOP)
        continue
      }
      ctx.drawImage(art.segment, x, SEGMENT_TOP)
      const color = endZoneColorFor(s)
      const y = SEGMENT_TOP + END_ZONE_INSET.y
      ctx.drawImage(endZoneArt(color, 'left'), x + END_ZONE_INSET.x, y)
      ctx.drawImage(endZoneArt(color, 'right'), x + (END_ZONE_YARDS + FIELD_YARDS) * PX_PER_YARD + END_ZONE_INSET.x, y)
    }

    // Goal posts stand on every end line (where two segments meet).
    const postBaseY = FIELD_TOP + Math.round(FIELD_HEIGHT / 2)
    const post = art.goalPost
    for (let s = Math.max(0, Math.floor(leftPx / SEGMENT_PX)); s <= Math.floor((leftPx + VIEW_W) / SEGMENT_PX) + 1; s++) {
      const x = s * SEGMENT_PX - leftPx
      if (x > -post.width && x < VIEW_W + post.width) ctx.drawImage(post, x - 4, postBaseY - post.height)
    }
  }

  /** Copies the buffer onto `display`, scaled to fill it, with hard pixel edges. */
  present(display: HTMLCanvasElement): void {
    const out = display.getContext('2d')
    if (!out) return
    out.imageSmoothingEnabled = false
    out.drawImage(this.buffer, 0, 0, display.width, display.height)
  }
}

/** Repeats a tile across the screen width, scrolled by `offsetPx`. */
function tile(ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, image: Canvas, tileW: number, offsetPx: number, y: number) {
  const start = -(((offsetPx % tileW) + tileW) % tileW)
  for (let x = start; x < VIEW_W; x += tileW) ctx.drawImage(image, x, y)
}
