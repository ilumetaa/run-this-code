export type BranchId = 'gold' | 'mint' | 'sky' | 'amber' | 'rose';

export interface BranchPalette {
  id: BranchId;
  label: string;
  /** Brightest specular bevel / spark */
  hi: string;
  /** Primary vibrant accent */
  mid: string;
  /** Shaded rim / conduit body */
  low: string;
  /** Deep 3D extruded side bevel */
  deep: string;
  /** Inner jewel cushion center (luminous), mid, and outer shadow */
  fillHi: string;
  fillMid: string;
  fillLow: string;
  /** Subtle tint inside unowned (locked) stone sockets */
  lockedFill: string;
  /** RGB tuple for Bayer-dithered radial glow */
  glowRgb: [number, number, number];
}

export const INK = '#120e17';
export const INK_SOFT = '#1a1c26';
export const CREAM = '#fcf5e3';
export const CREAM_DIM = '#c7c3b4';

/** Warm sanctuary slate flagstones with crisp depth and creeping moss */
export const STONE = {
  mortar: '#11171d',
  deep: '#172028',
  shadow: '#1d2933',
  baseA: '#24343f',
  baseB: '#28393c',
  baseC: '#21303b',
  baseWarm: '#2c3a39',
  hi: '#364c57',
  spec: '#48636e',
  mossDeep: '#1a3b30',
  mossDark: '#265740',
  mossMid: '#3a7a53',
  mossHi: '#5fad6d',
  mossTip: '#94d97e',
  brassDim: '#6e5630',
  brassMid: '#a88444',
  brassHi: '#e0bc6a',
  // Unowned/locked node stone frame
  nodeHi: '#6b7e87',
  nodeMid: '#485963',
  nodeLow: '#2e3b44',
  nodeDeep: '#1b242c',
  nodeFillHi: '#2f3d47',
  nodeFillMid: '#25313a',
  nodeFillLow: '#1b242c',
};

export const GOLD_FRAME = {
  spec: '#fff9cc',
  hi: '#ffe35c',
  mid: '#eb9f17',
  low: '#ad5b0c',
  deep: '#692f07',
};

export const BRASS = {
  spec: '#fff2be',
  hi: '#e6bb5e',
  mid: '#b08234',
  low: '#704d1b',
  deep: '#3f280d',
};

export const BRANCH_PALETTES: Record<BranchId, BranchPalette> = {
  gold: {
    id: 'gold',
    label: 'Origin',
    hi: '#fff5b0',
    mid: '#f7b924',
    low: '#bd6c10',
    deep: '#6e3608',
    fillHi: '#42bf6c',
    fillMid: '#24944e',
    fillLow: '#115933',
    lockedFill: '#243630',
    glowRgb: [255, 222, 98],
  },
  mint: {
    id: 'mint',
    label: 'Mint',
    hi: '#c4ffb8',
    mid: '#4ce67c',
    low: '#1c9652',
    deep: '#0f4f32',
    fillHi: '#297a4f',
    fillMid: '#185438',
    fillLow: '#0e3325',
    lockedFill: '#1f3230',
    glowRgb: [86, 240, 138],
  },
  sky: {
    id: 'sky',
    label: 'Touch',
    hi: '#c2f6ff',
    mid: '#4cc4ff',
    low: '#1b73c4',
    deep: '#103b73',
    fillHi: '#24628f',
    fillMid: '#164266',
    fillLow: '#0e2842',
    lockedFill: '#1e2e3d',
    glowRgb: [88, 206, 255],
  },
  amber: {
    id: 'amber',
    label: 'Tempo',
    hi: '#ffe69e',
    mid: '#ff9d2e',
    low: '#c25213',
    deep: '#6e2809',
    fillHi: '#7d4b22',
    fillMid: '#543016',
    fillLow: '#331b0c',
    lockedFill: '#322b29',
    glowRgb: [255, 174, 66],
  },
  rose: {
    id: 'rose',
    label: 'Fortune',
    hi: '#ffc7da',
    mid: '#ff5e91',
    low: '#b52459',
    deep: '#661133',
    fillHi: '#7a2b49',
    fillMid: '#521a32',
    fillLow: '#300e1e',
    lockedFill: '#322631',
    glowRgb: [255, 112, 162],
  },
};

/**
 * Clean, high-contrast hue-shifted palette for handcrafted 16x16 & 20x20 pixel art icons.
 * Kept disciplined so every icon reads cleanly in bold 2–3 tone planes without speckling.
 */
export const SPRITE_COLORS: Record<string, string> = {
  // Ink & Neutrals
  k: '#120e17', // rich warm-indigo-black ink outline
  K: '#2a2b3d', // soft slate-indigo interior dark
  w: '#fffef7', // crisp white highlight
  W: '#f3ebd4', // warm ivory / cream
  a: '#d1ccb8', // soft ivory shadow
  s: '#d8e4ed', // bright cool silver
  S: '#91a7ba', // mid steel-blue
  d: '#52687d', // shaded steel
  D: '#2f3e4e', // deep iron

  // Gold / Brass ramp
  y: '#fff9c4', // brightest specular gold
  Y: '#ffe047', // vivid sunlit gold
  g: '#f0a214', // rich warm gold
  G: '#b8620b', // burnished shadow gold
  b: '#6e3107', // deep bronze
  B: '#3f1906', // darkest mahogany-bronze

  // Emerald / Mint ramp
  l: '#d4ffb2', // crisp lime-mint highlight
  L: '#63eb7b', // vivid mint-emerald
  e: '#23ab59', // rich emerald mid
  E: '#117045', // cool teal-emerald shadow
  n: '#0a402c', // deep pine shadow

  // Sky / Cerulean ramp
  c: '#d9fbff', // ice-cyan highlight
  C: '#6be0ff', // bright sky-aqua
  u: '#2694e8', // vivid cerulean
  U: '#1554a3', // cobalt shadow
  i: '#0f2f66', // deep navy

  // Amber / Copper ramp
  o: '#ffd894', // bright warm apricot
  O: '#ff8c26', // vivid orange
  r: '#cf4815', // deep copper-orange
  R: '#82230c', // dark rust

  // Rose / Ruby ramp
  p: '#ffd1e1', // soft blush highlight
  P: '#ff5c8f', // vivid rose-pink
  m: '#cc2357', // rich ruby
  M: '#7a1236', // deep wine

  // Terracotta / Wood ramp
  x: '#edb17c', // light clay / wood highlight
  t: '#c97b47', // terracotta mid
  T: '#8a4622', // terracotta shadow
  h: '#4f2212', // deep soil / umber
};
