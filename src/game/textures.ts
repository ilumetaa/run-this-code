import { BRANCH_PALETTES, BRASS, GOLD_FRAME, INK, STONE, type BranchId } from './palette';
import { getNodeMetrics } from './treeData';

/** 4x4 normalized Bayer threshold matrix (0..15 / 16) */
const BAYER_4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function bayer(x: number, y: number): number {
  return BAYER_4[y & 3]?.[x & 3] ?? 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function blendHex(hexA: string, hexB: string, t: number): string {
  const a = parseInt(hexA.slice(1), 16);
  const b = parseInt(hexB.slice(1), 16);
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return `#${((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1)}`;
}

/**
 * Seamless 128x128 virtual-pixel carved mossy-sanctuary flagstone floor.
 * Rendered at ART_PX (3x) with imageSmoothingEnabled = false.
 */
function bakeFlagstoneTile(): HTMLCanvasElement {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const rand = mulberry32(42083);

  ctx.fillStyle = STONE.mortar;
  ctx.fillRect(0, 0, S, S);

  const rowHeights = [32, 32, 32, 32];
  const rowOffsets = [0, 18, 6, 24];
  const rowSplits = [
    [40, 48, 40],
    [32, 44, 52],
    [48, 36, 44],
    [44, 40, 44],
  ];

  const bases = [STONE.baseA, STONE.baseB, STONE.baseC, STONE.baseA, STONE.baseWarm];

  let ry = 0;
  for (let r = 0; r < rowHeights.length; r++) {
    const rh = rowHeights[r] ?? 0;
    const splits = rowSplits[r] ?? [];
    let rx = rowOffsets[r] ?? 0;

    for (let c = 0; c < splits.length; c++) {
      const rw = splits[c] ?? 0;
      const base = bases[(r * 3 + c + Math.floor(rand() * 3)) % bases.length] ?? STONE.baseA;
      const warmSlab = base === STONE.baseB || base === STONE.baseWarm;
      const litCol = warmSlab ? '#374c4c' : STONE.hi;

      for (let dy = 0; dy < rh; dy++) {
        for (let dx = 0; dx < rw; dx++) {
          const px = (rx + dx) % S;
          const py = (ry + dy) % S;

          const isCorner =
            (dx === 1 && dy === 1) ||
            (dx === rw - 1 && dy === 1) ||
            (dx === 1 && dy === rh - 1) ||
            (dx === rw - 1 && dy === rh - 1);

          if (dx === 0 || dy === 0 || isCorner) {
            ctx.fillStyle = STONE.mortar;
            ctx.fillRect(px, py, 1, 1);
            continue;
          }

          // Top/left crisp 1px weathered bevel catch-light
          if (dy === 1 || (dx === 1 && dy < rh - 2)) {
            ctx.fillStyle = dy === 1 && dx < rw - 3 && rand() > 0.18 ? litCol : STONE.baseB;
            if (dy === 1 && dx >= 3 && dx <= 8 && rand() > 0.42) {
              ctx.fillStyle = STONE.spec;
            }
            ctx.fillRect(px, py, 1, 1);
            continue;
          }

          // Bottom/right 1px recessed shadow bevel
          if (dy === rh - 1 || dx === rw - 1) {
            ctx.fillStyle = dy === rh - 1 ? STONE.deep : STONE.shadow;
            ctx.fillRect(px, py, 1, 1);
            continue;
          }

          // Subtle 4x4 Bayer-dithered shading across each slab
          const b = bayer(px, py) / 16;
          const v = dy / rh;
          let color = base;
          if (v > 0.7 && b < (v - 0.7) * 1.35) {
            color = STONE.shadow;
          } else if (v < 0.28 && warmSlab && b < (0.28 - v) * 0.85) {
            color = '#2c3d3f';
          } else {
            const n = rand();
            if (n < 0.016) color = STONE.shadow;
            else if (n > 0.985) color = litCol;
          }
          ctx.fillStyle = color;
          ctx.fillRect(px, py, 1, 1);
        }
      }

      // Occasional delicate hairline chisel crack
      if (rand() < 0.34) {
        let cx = rx + 6 + Math.floor(rand() * Math.max(4, rw - 16));
        let cy = ry + (rand() < 0.5 ? 2 : rh - 3);
        const dirY = cy < ry + rh / 2 ? 1 : -1;
        const len = 3 + Math.floor(rand() * 4);
        for (let i = 0; i < len; i++) {
          const px = ((cx % S) + S) % S;
          const py = ((cy % S) + S) % S;
          ctx.fillStyle = STONE.deep;
          ctx.fillRect(px, py, 1, 1);
          if (i === 1) {
            ctx.fillStyle = litCol;
            ctx.fillRect((px + 1) % S, py, 1, 1);
          }
          cy += dirY;
          if (rand() < 0.6) cx += rand() < 0.5 ? -1 : 1;
        }
      }

      // Lush creeping sanctuary moss cushions along mortar seams
      if (rand() < 0.58) {
        const mx = rx + (rand() < 0.5 ? 0 : rw - 2);
        const my = ry + (rand() < 0.5 ? 0 : rh - 1);
        const count = 5 + Math.floor(rand() * 8);
        for (let i = 0; i < count; i++) {
          const ox = Math.floor(rand() * 7) - 3;
          const oy = Math.floor(rand() * 5) - 2;
          const px = (((mx + ox) % S) + S) % S;
          const py = (((my + oy) % S) + S) % S;
          const dist = Math.abs(ox) + Math.abs(oy);
          if (dist > 4) continue;
          const pick = rand();
          ctx.fillStyle =
            dist >= 3
              ? STONE.mossDeep
              : pick < 0.35
                ? STONE.mossDark
                : pick < 0.78
                  ? STONE.mossMid
                  : pick < 0.94
                    ? STONE.mossHi
                    : STONE.mossTip;
          ctx.fillRect(px, py, 1, 1);
        }
      }

      // Occasional tiny sunken antique-brass diamond stud inlaid in stone
      if ((r + c) % 3 === 1 && rand() < 0.55) {
        const sx = (rx + Math.floor(rw / 2)) % S;
        const sy = (ry + Math.floor(rh / 2)) % S;
        ctx.fillStyle = STONE.mortar;
        ctx.fillRect((sx - 1 + S) % S, sy, 1, 1);
        ctx.fillRect((sx + 1) % S, sy, 1, 1);
        ctx.fillRect(sx, (sy - 1 + S) % S, 1, 1);
        ctx.fillRect(sx, (sy + 1) % S, 1, 1);
        ctx.fillStyle = STONE.brassMid;
        ctx.fillRect(sx, sy, 1, 1);
        if (rand() < 0.45) {
          ctx.fillStyle = STONE.brassHi;
          ctx.fillRect(sx, sy, 1, 1);
          ctx.fillStyle = STONE.brassDim;
          ctx.fillRect((sx + 1) % S, sy, 1, 1);
        }
      }

      rx += rw;
    }
    ry += rh;
  }

  return canvas;
}

/**
 * 4x4 Bayer-dithered radial pixel-art light halo (no blurry CSS gradients!).
 */
function bakeDitherGlow(rgb: [number, number, number], size = 60, maxAlpha = 0.36): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const half = (size - 1) / 2;
  const [r, g, b] = rgb;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x - half) / half;
      const dy = (y - half) / half;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist >= 1) continue;

      const intensity = Math.pow(1 - dist, 1.8);
      const threshold = (bayer(x, y) + 0.5) / 16;
      const scaled = intensity * 3;
      const band = Math.floor(scaled) + (scaled - Math.floor(scaled) > threshold ? 1 : 0);
      if (band <= 0) continue;

      const alpha = (band / 3) * maxAlpha;
      ctx.fillStyle = `rgba(${r},${g},${b},${alpha.toFixed(3)})`;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

/**
 * Grand 128x128 inlaid stone-and-antique-brass sanctuary compass dais beneath root '$'.
 * Anchors the opening screen and gently hints at the 4 cardinal branches.
 */
function bakeOriginMedallion(): HTMLCanvasElement {
  const S = 128;
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  const c = (S - 1) / 2;

  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const dx = x - c;
      const dy = y - c;
      const d = Math.sqrt(dx * dx + dy * dy);
      const ang = Math.atan2(dy, dx);
      const topLeft = dx + dy < 0;
      const b = bayer(x, y) / 16;

      if (d > 58) continue;

      // Outer carved recess + raised stone rim
      if (d >= 56.2) {
        ctx.fillStyle = STONE.mortar;
      } else if (d >= 54.4) {
        ctx.fillStyle = topLeft ? '#3a5059' : '#141c24';
      } else if (d >= 51.2) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#273740' : '#213038';
      } else if (Math.abs(d - 49.8) < 0.9) {
        // Antique brass inlaid outer ring!
        const notch = Math.abs(Math.sin(ang * 8)) > 0.94;
        ctx.fillStyle = notch ? STONE.mortar : topLeft ? BRASS.hi : BRASS.mid;
      } else if (Math.abs(d - 48.0) < 0.7) {
        ctx.fillStyle = STONE.mortar;
      } else if (d >= 36.5) {
        // Textured recessed slate ring with subtle 16-ray spoke etching
        const spoke = Math.abs(Math.sin(ang * 8)) < 0.045;
        if (spoke) {
          ctx.fillStyle = '#18232b';
        } else {
          ctx.fillStyle = b < 0.35 ? '#1c2831' : '#202e37';
        }
      } else if (Math.abs(d - 35.4) < 0.85) {
        ctx.fillStyle = topLeft ? BRASS.mid : BRASS.low;
      } else if (Math.abs(d - 33.8) < 0.65) {
        ctx.fillStyle = STONE.mortar;
      } else if (Math.abs(d - 28.5) < 0.6 && (x + y) % 2 === 0) {
        ctx.fillStyle = '#3d525c';
      } else {
        // Warm recessed emerald-slate inner sanctuary altar
        ctx.fillStyle = d < 24 && b < 0.45 ? '#203335' : '#1b2b30';
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }

  // 4 cardinal jewel-inlaid compass chevrons pointing softly toward Mint, Touch, Tempo, Fortune
  const cardinals: { dx: number; dy: number; hi: string; mid: string }[] = [
    { dx: 0, dy: -1, hi: '#a6ffba', mid: '#35b868' }, // North - Mint
    { dx: -1, dy: 0, hi: '#b0f2ff', mid: '#389fe0' }, // West  - Touch
    { dx: 1, dy: 0, hi: '#ffe49e', mid: '#e08928' }, // East  - Tempo
    { dx: 0, dy: 1, hi: '#ffc2d4', mid: '#d94e7c' }, // South - Fortune
  ];

  const cx = 64;
  const cy = 64;
  for (const dir of cardinals) {
    const px = -dir.dy;
    const py = dir.dx;
    // Faceted beveled brass compass pointer seated on the outer ring (radius ~39..57)
    for (let s = 39; s <= 57; s++) {
      const half = s <= 43 ? s - 39 : s <= 51 ? 3 : Math.max(0, 57 - s);
      for (let t = -half; t <= half; t++) {
        const x = cx + dir.dx * s + px * t - (dir.dx < 0 ? 1 : 0);
        const y = cy + dir.dy * s + py * t - (dir.dy < 0 ? 1 : 0);
        const edge = Math.abs(t) === half || s === 39 || s === 57;
        const lit = t < 0 || (t === 0 && (dir.dx < 0 || dir.dy < 0));
        ctx.fillStyle = edge ? STONE.mortar : t === 0 ? BRASS.hi : lit ? BRASS.mid : BRASS.low;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    // Tiny gleaming branch gem dot embedded inside the compass socket (r=46..47)
    const gx = cx + dir.dx * 46 - (dir.dx < 0 ? 1 : 0);
    const gy = cy + dir.dy * 46 - (dir.dy < 0 ? 1 : 0);
    ctx.fillStyle = dir.mid;
    ctx.fillRect(gx - (px ? 0 : 1), gy - (py ? 0 : 1), 2, 2);
    ctx.fillStyle = dir.hi;
    ctx.fillRect(gx - (px ? 0 : 1), gy - (py ? 0 : 1), 1, 1);
  }

  // 4 delicate diagonal brass studs at radius 43
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const x = Math.round(c + sx * 30.5);
      const y = Math.round(c + sy * 30.5);
      ctx.fillStyle = STONE.mortar;
      ctx.fillRect(x - 1, y - 1, 3, 3);
      ctx.fillStyle = BRASS.mid;
      ctx.fillRect(x, y, 1, 1);
      ctx.fillStyle = BRASS.hi;
      ctx.fillRect(x, y, 1, 1);
    }
  }

  return canvas;
}

export type FrameState = 'locked' | 'affordable' | 'owned' | 'ownedAffordable' | 'maxed';

export interface BakedNodeFrame {
  /** Extruded 3D bottom base (drawn at rest offset) */
  base: HTMLCanvasElement;
  /** Top tactile keycap face (moves smoothly up/down on hover & press) */
  cap: HTMLCanvasElement;
  /** Crisp warm-white silhouette for purchase hit-flash */
  flashCap: HTMLCanvasElement;
  /** Soft stepped pixel drop shadow */
  shadow: HTMLCanvasElement;
  capSize: number;
  bevel: number;
}

function insideChamfer(x: number, y: number, s: number, ch: number): boolean {
  if (x < 0 || y < 0 || x >= s || y >= s) return false;
  if (x + y < ch) return false;
  if (s - 1 - x + y < ch) return false;
  if (x + (s - 1 - y) < ch) return false;
  if (s - 1 - x + (s - 1 - y) < ch) return false;
  return true;
}

function distToEdge(x: number, y: number, s: number, ch: number): number {
  const dRect = Math.min(x, y, s - 1 - x, s - 1 - y);
  const dDiag = Math.min(
    x + y - ch,
    s - 1 - x + y - ch,
    x + (s - 1 - y) - ch,
    s - 1 - x + (s - 1 - y) - ch
  );
  return Math.min(dRect, dDiag);
}

function bakeNodeFrame(isRoot: boolean, branch: BranchId, state: FrameState): BakedNodeFrame {
  const { capSize: s, bevel, chamfer: ch } = getNodeMetrics(isRoot);
  const pal = BRANCH_PALETTES[branch];

  let rimSpec = '#7f939c';
  let rimHi = STONE.nodeHi;
  let rimMid = STONE.nodeMid;
  let rimLow = STONE.nodeLow;
  let baseMid = STONE.nodeLow;
  let baseDeep = STONE.nodeDeep;
  let fillHi = blendHex(STONE.nodeFillHi, pal.lockedFill, 0.7);
  let fillMid = blendHex(STONE.nodeFillMid, pal.lockedFill, 0.65);
  let fillLow = STONE.nodeFillLow;

  if (state === 'affordable') {
    if (isRoot) {
      rimSpec = GOLD_FRAME.spec;
      rimHi = GOLD_FRAME.hi;
      rimMid = GOLD_FRAME.mid;
      rimLow = GOLD_FRAME.low;
      baseMid = GOLD_FRAME.low;
      baseDeep = GOLD_FRAME.deep;
      fillHi = pal.fillHi;
      fillMid = pal.fillMid;
      fillLow = pal.fillLow;
    } else {
      // Bright inviting sunlit gold rim over a subtly branch-tinted velvet cushion
      rimSpec = GOLD_FRAME.spec;
      rimHi = GOLD_FRAME.hi;
      rimMid = '#db9c25';
      rimLow = '#8f5712';
      baseMid = '#75460e';
      baseDeep = '#422408';
      fillHi = blendHex('#344650', pal.fillHi, 0.56);
      fillMid = blendHex('#27353f', pal.fillMid, 0.52);
      fillLow = blendHex('#19232b', pal.fillLow, 0.48);
    }
  } else if (state === 'owned') {
    rimSpec = pal.hi;
    rimHi = pal.hi;
    rimMid = pal.mid;
    rimLow = pal.low;
    baseMid = pal.low;
    baseDeep = pal.deep;
    fillHi = pal.fillHi;
    fillMid = pal.fillMid;
    fillLow = pal.fillLow;
  } else if (state === 'ownedAffordable') {
    rimSpec = '#fffce3';
    rimHi = '#ffe878';
    rimMid = pal.mid;
    rimLow = pal.low;
    baseMid = pal.low;
    baseDeep = pal.deep;
    fillHi = pal.fillHi;
    fillMid = pal.fillMid;
    fillLow = pal.fillLow;
  } else if (state === 'maxed') {
    if (isRoot) {
      rimSpec = GOLD_FRAME.spec;
      rimHi = GOLD_FRAME.hi;
      rimMid = GOLD_FRAME.mid;
      rimLow = GOLD_FRAME.low;
      baseMid = GOLD_FRAME.low;
      baseDeep = GOLD_FRAME.deep;
    } else {
      // Maxed branch nodes keep their vivid branch hue with gold corner studs drawn on top
      rimSpec = blendHex(pal.hi, '#fffbe0', 0.35);
      rimHi = pal.hi;
      rimMid = pal.mid;
      rimLow = pal.low;
      baseMid = pal.low;
      baseDeep = pal.deep;
    }
    fillHi = pal.fillHi;
    fillMid = pal.fillMid;
    fillLow = pal.fillLow;
  }

  const cap = document.createElement('canvas');
  cap.width = s;
  cap.height = s;
  const cctx = cap.getContext('2d')!;

  const flashCap = document.createElement('canvas');
  flashCap.width = s;
  flashCap.height = s;
  const fctx = flashCap.getContext('2d')!;

  const rimThickness = isRoot ? 3 : 2;
  const innerCenter = (s - 1) / 2;
  const innerRad = Math.max(4, (s - (rimThickness + 2) * 2) * 0.64);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      if (!insideChamfer(x, y, s, ch)) continue;
      const d = distToEdge(x, y, s, ch);

      fctx.fillStyle = d === 0 ? '#ffe999' : '#fffdf0';
      fctx.fillRect(x, y, 1, 1);

      if (d === 0) {
        cctx.fillStyle = INK;
      } else if (d === 1) {
        const isTopLeft = x + y < s - 1 && (y <= 2 || x <= 2 || x + y <= ch + 1);
        const isBottomRight = y >= s - 2 || x >= s - 2 || s - 1 - x + (s - 1 - y) <= ch + 1;
        if (y === 1 && x < s - ch - 1) {
          cctx.fillStyle = rimSpec;
        } else if (isTopLeft && !isBottomRight) {
          cctx.fillStyle = rimHi;
        } else if (isBottomRight) {
          cctx.fillStyle = rimLow;
        } else {
          cctx.fillStyle = rimMid;
        }
      } else if (d < 1 + rimThickness) {
        if (isRoot) {
          if (d === 2) {
            cctx.fillStyle = y < s - 3 && x < s - 3 ? rimMid : rimLow;
          } else {
            cctx.fillStyle = y <= 4 || x <= 4 ? INK : rimHi;
          }
        } else {
          cctx.fillStyle = y === 2 || x === 2 ? rimMid : rimLow;
        }
      } else if (d === 1 + rimThickness) {
        const topOrLeft =
          y <= 1 + rimThickness || x <= 1 + rimThickness || x + y <= ch + 1 + rimThickness;
        cctx.fillStyle = topOrLeft ? '#0c1017' : fillHi;
      } else {
        const b = bayer(x, y) / 16;
        const dx = (x - innerCenter) / innerRad;
        const dy = (y - (innerCenter - 1)) / innerRad;
        const r = Math.min(1.25, Math.sqrt(dx * dx + dy * dy));
        let col = fillMid;
        if (r < 0.62 && b < (0.62 - r) * 1.95) {
          col = fillHi;
        } else if (r > 0.72 && b < (r - 0.72) * 2.2) {
          col = fillLow;
        } else if (state === 'locked' && (x + y) % 4 === 0) {
          col = fillLow;
        }
        cctx.fillStyle = col;
      }
      cctx.fillRect(x, y, 1, 1);
    }
  }

  // Crisp gold rivets on the root '$' keycap
  if (isRoot) {
    const o = 4;
    const pts: [number, number][] = [
      [o, o],
      [s - 1 - o, o],
      [o, s - 1 - o],
      [s - 1 - o, s - 1 - o],
    ];
    for (const [rx, ry] of pts) {
      cctx.fillStyle = GOLD_FRAME.spec;
      cctx.fillRect(rx, ry, 1, 1);
    }
    const mid = Math.floor(s / 2);
    cctx.fillStyle = GOLD_FRAME.spec;
    cctx.fillRect(1, mid - 1, 1, 2);
    cctx.fillRect(s - 2, mid - 1, 1, 2);
  } else if (state === 'locked') {
    cctx.fillStyle = BRASS.low;
    cctx.fillRect(ch, 1, 1, 1);
    cctx.fillRect(s - 1 - ch, 1, 1, 1);
  }

  // Extruded 3D Base canvas (s x (s + bevel))
  const base = document.createElement('canvas');
  base.width = s;
  base.height = s + bevel;
  const bctx = base.getContext('2d')!;

  for (let by = 1; by <= bevel; by++) {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        if (!insideChamfer(x, y, s, ch)) continue;
        const d = distToEdge(x, y, s, ch);
        const py = y + by;
        if (by === bevel && (d === 0 || !insideChamfer(x, y + 1, s, ch))) {
          bctx.fillStyle = INK;
        } else if (
          d === 0 &&
          (x === 0 || x === s - 1 || !insideChamfer(x - 1, y, s, ch) || !insideChamfer(x + 1, y, s, ch))
        ) {
          bctx.fillStyle = INK;
        } else {
          const isLeft = x < s * 0.28;
          const isRight = x > s * 0.72;
          if (by === bevel - 1) {
            bctx.fillStyle = baseDeep;
          } else if (isLeft) {
            bctx.fillStyle = baseMid;
          } else if (isRight) {
            bctx.fillStyle = baseDeep;
          } else {
            bctx.fillStyle = by % 2 === 0 ? baseDeep : baseMid;
          }
        }
        bctx.fillRect(x, py, 1, 1);
      }
    }
  }

  // Soft stepped pixel drop shadow (s + 2 x s + 2)
  const shadow = document.createElement('canvas');
  shadow.width = s + 2;
  shadow.height = s + 2;
  const sctx = shadow.getContext('2d')!;
  sctx.fillStyle = 'rgba(6, 8, 14, 0.56)';
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      if (insideChamfer(x, y, s, ch)) {
        sctx.fillRect(x + 1, y + 1, 1, 1);
      }
    }
  }

  return { base, cap, flashCap, shadow, capSize: s, bevel };
}

export interface TextureAtlas {
  flagstone: HTMLCanvasElement;
  medallion: HTMLCanvasElement;
  glows: Record<BranchId, HTMLCanvasElement>;
  warmGlow: HTMLCanvasElement;
  getFrame: (isRoot: boolean, branch: BranchId, state: FrameState) => BakedNodeFrame;
}

let cachedTextures: TextureAtlas | null = null;

export function getTextureAtlas(): TextureAtlas {
  if (cachedTextures) return cachedTextures;

  const frameCache = new Map<string, BakedNodeFrame>();
  const glows = {} as Record<BranchId, HTMLCanvasElement>;
  (Object.keys(BRANCH_PALETTES) as BranchId[]).forEach((b) => {
    glows[b] = bakeDitherGlow(BRANCH_PALETTES[b].glowRgb, 64, b === 'gold' ? 0.48 : 0.36);
  });

  cachedTextures = {
    flagstone: bakeFlagstoneTile(),
    medallion: bakeOriginMedallion(),
    glows,
    warmGlow: bakeDitherGlow([255, 236, 165], 76, 0.38),
    getFrame(isRoot, branch, state) {
      const key = `${isRoot ? 1 : 0}|${branch}|${state}`;
      let hit = frameCache.get(key);
      if (!hit) {
        hit = bakeNodeFrame(isRoot, branch, state);
        frameCache.set(key, hit);
      }
      return hit;
    },
  };

  return cachedTextures;
}
