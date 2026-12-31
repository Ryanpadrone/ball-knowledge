// The fixed retro palette. All field art uses only these colors, which keeps
// it looking like one 8-bit game. Change a color here and it changes everywhere.

export const PALETTE = {
  black: '#0d0d14',
  white: '#f4f4ea',
  shadow: '#1a2a1a',

  // Turf: two mowing-stripe shades plus a speckle shade for texture.
  turfLight: '#3f9a3b',
  turfDark: '#358934',
  turfSpeck: '#2e7a2f',
  sideline: '#2a6a2b',
  sidelineSpeck: '#245d26',

  goalPost: '#f2c230',
  goalPostShade: '#c89a1c',

  // Stadium.
  stands: '#3b3b52',
  standsDark: '#2b2b3d',
  stairs: '#5a5a70',
  wall: '#1c2236',
  boardA: '#1b5e20',
  boardB: '#7a1f6b',
  boardText: '#f4f4ea',

  // Sideline props.
  bench: '#6b4a2b',
  benchTop: '#8f6a3c',
  camera: '#0d0d14',
  cameraLens: '#6a8cff',
  vest: '#c9c9c9',

  // Generic team colors.
  homeJersey: '#2a5bd7',
  homeTrim: '#f4f4ea',
  awayJersey: '#c83a2a',
  awayTrim: '#f2c230',
} as const

export type PaletteColor = keyof typeof PALETTE

/** Fans' shirt colors in the stands. */
export const CROWD_SHIRTS = ['#e04848', '#f0c040', '#4a82e0', '#f4f4ea', '#46b060', '#e080c0', '#f08a30', '#8a58c8', '#2a5bd7', '#c83a2a']
/** Skin tones for fans and sideline people. */
export const SKIN_TONES = ['#f2c9a0', '#e2ae80', '#c98d5a', '#9a6238', '#6b4226']

/**
 * End zone colors, one per field: field 1 uses the first color in both end
 * zones, field 2 the next, and so on, starting over after the last one.
 * Each is dark enough for the white lettering. (No green: it would blend
 * into the turf.) `speck` is the texture shade.
 */
export const END_ZONE_COLORS: { name: string; fill: string; speck: string }[] = [
  { name: 'red', fill: '#b02a26', speck: '#94221f' },
  { name: 'orange', fill: '#d0641c', speck: '#b05416' },
  { name: 'gold', fill: '#b8871a', speck: '#9a7114' },
  { name: 'teal', fill: '#14807b', speck: '#0f6a66' },
  { name: 'blue', fill: '#2448a8', speck: '#1d3b8c' },
  { name: 'purple', fill: '#6a2fa0', speck: '#572686' },
  { name: 'maroon', fill: '#7a1f3a', speck: '#631830' },
  { name: 'charcoal', fill: '#363c4a', speck: '#2b303c' },
]

/** The end zone color for a field segment (segment 0 = field 1). */
export function endZoneColorFor(segment: number) {
  const n = END_ZONE_COLORS.length
  return END_ZONE_COLORS[((segment % n) + n) % n]
}
