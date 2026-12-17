import { INK } from './palette';

/**
 * Handcrafted 7px-tall chiseled pixel-serif bitmap font ("Coinroot Mint")
 * for in-canvas cost pills, 'FREE', 'MAX!', and floating '+$' popups.
 * Designed with thick/thin stroke contrast and crisp 1px serif spurs to pair
 * directly with the Redaction pixel-serif UI typography.
 */
const GLYPHS: Record<string, string[]> = {
  // Numerals — minted-coin serif proportions (2px weighted verticals, 1px spurs)
  '0': [
    '.111.',
    '11.11',
    '11.11',
    '11.11',
    '11.11',
    '11.11',
    '.111.',
  ],
  '1': [
    '..11.',
    '.111.',
    '1.11.',
    '..11.',
    '..11.',
    '..11.',
    '.1111',
  ],
  '2': [
    '.111.',
    '11.11',
    '1..11',
    '..11.',
    '.11..',
    '11..1',
    '11111',
  ],
  '3': [
    '1111.',
    '1..11',
    '...11',
    '..11.',
    '...11',
    '1..11',
    '.111.',
  ],
  '4': [
    '...11.',
    '..111.',
    '.1.11.',
    '1..11.',
    '111111',
    '...11.',
    '..1111',
  ],
  '5': [
    '11111',
    '11...',
    '1111.',
    '...11',
    '...11',
    '1..11',
    '.111.',
  ],
  '6': [
    '..111',
    '.11.1',
    '11...',
    '1111.',
    '11.11',
    '11.11',
    '.111.',
  ],
  '7': [
    '11111',
    '1..11',
    '...11',
    '..11.',
    '..11.',
    '.11..',
    '.11..',
  ],
  '8': [
    '.111.',
    '11.11',
    '11.11',
    '.111.',
    '11.11',
    '11.11',
    '.111.',
  ],
  '9': [
    '.111.',
    '11.11',
    '11.11',
    '.1111',
    '...11',
    '1.11.',
    '111..',
  ],

  // Symbols (note: '$' adds 1px vertical mint bar tips above & below)
  '$': [
    '.1111',
    '11.11',
    '11...',
    '.111.',
    '...11',
    '11.11',
    '1111.',
  ],
  '+': [
    '.....',
    '..1..',
    '..1..',
    '11111',
    '..1..',
    '..1..',
    '.....',
  ],
  '-': [
    '....',
    '....',
    '....',
    '1111',
    '....',
    '....',
    '....',
  ],
  '.': [
    '..',
    '..',
    '..',
    '..',
    '..',
    '11',
    '11',
  ],
  ',': [
    '..',
    '..',
    '..',
    '..',
    '.1',
    '11',
    '1.',
  ],
  '!': [
    '11',
    '11',
    '11',
    '11',
    '..',
    '11',
    '11',
  ],
  '/': [
    '...11',
    '..11.',
    '..1..',
    '.11..',
    '.1...',
    '11...',
    '1....',
  ],
  '%': [
    '11...1',
    '11..1.',
    '...1..',
    '..1...',
    '.1..11',
    '1...11',
    '......',
  ],
  ' ': [
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
  ],

  // Uppercase alphabet — chiseled Roman pixel-serifs
  A: [
    '...1...',
    '..111..',
    '.11.11.',
    '.1..11.',
    '.11111.',
    '.1..11.',
    '111.111',
  ],
  B: [
    '11111.',
    '.11.11',
    '.11.11',
    '.1111.',
    '.11.11',
    '.11.11',
    '11111.',
  ],
  C: [
    '.1111',
    '11..1',
    '11...',
    '11...',
    '11...',
    '11..1',
    '.1111',
  ],
  D: [
    '1111..',
    '.1111.',
    '.11.11',
    '.11.11',
    '.11.11',
    '.1111.',
    '1111..',
  ],
  E: [
    '11111',
    '.11.1',
    '.11..',
    '.111.',
    '.11..',
    '.11.1',
    '11111',
  ],
  F: [
    '11111',
    '.11.1',
    '.11..',
    '.111.',
    '.11..',
    '.11..',
    '1111.',
  ],
  G: [
    '.1111.',
    '11..1.',
    '11....',
    '11.111',
    '11..11',
    '11..11',
    '.1111.',
  ],
  H: [
    '111.111',
    '.11.11.',
    '.11.11.',
    '.11111.',
    '.11.11.',
    '.11.11.',
    '111.111',
  ],
  I: [
    '1111',
    '.11.',
    '.11.',
    '.11.',
    '.11.',
    '.11.',
    '1111',
  ],
  J: [
    '..1111',
    '...11.',
    '...11.',
    '...11.',
    '1..11.',
    '11.11.',
    '.111..',
  ],
  K: [
    '111.11',
    '.11.1.',
    '.111..',
    '.111..',
    '.1111.',
    '.11.11',
    '111.11',
  ],
  L: [
    '1111.',
    '.11..',
    '.11..',
    '.11..',
    '.11..',
    '.11.1',
    '11111',
  ],
  M: [
    '11...11',
    '.11.11.',
    '.11111.',
    '.1.1.1.',
    '.1...1.',
    '.1...1.',
    '111.111',
  ],
  N: [
    '111.111',
    '.111.1.',
    '.11111.',
    '.1.111.',
    '.1..11.',
    '.1..11.',
    '111..1.',
  ],
  O: [
    '.1111.',
    '11..11',
    '11..11',
    '11..11',
    '11..11',
    '11..11',
    '.1111.',
  ],
  P: [
    '11111.',
    '.11.11',
    '.11.11',
    '.1111.',
    '.11...',
    '.11...',
    '1111..',
  ],
  Q: [
    '.1111.',
    '11..11',
    '11..11',
    '11..11',
    '111.11',
    '11.11.',
    '.11.11',
  ],
  R: [
    '11111.',
    '.11.11',
    '.11.11',
    '.1111.',
    '.1111.',
    '.11.11',
    '111.11',
  ],
  S: [
    '.1111',
    '11..1',
    '11...',
    '.111.',
    '...11',
    '1..11',
    '1111.',
  ],
  T: [
    '111111',
    '1.11.1',
    '..11..',
    '..11..',
    '..11..',
    '..11..',
    '.1111.',
  ],
  U: [
    '111.111',
    '.11.11.',
    '.11.11.',
    '.11.11.',
    '.11.11.',
    '.11.11.',
    '..111..',
  ],
  V: [
    '111.111',
    '.11.11.',
    '.11.11.',
    '..111..',
    '..111..',
    '...1...',
    '...1...',
  ],
  W: [
    '111.111',
    '.1...1.',
    '.1.1.1.',
    '.1.1.1.',
    '.11111.',
    '.11.11.',
    '..1.1..',
  ],
  X: [
    '111.111',
    '.11.11.',
    '..111..',
    '...1...',
    '..111..',
    '.11.11.',
    '111.111',
  ],
  Y: [
    '11..11',
    '11..11',
    '.1111.',
    '..11..',
    '..11..',
    '..11..',
    '.1111.',
  ],
  Z: [
    '11111',
    '1..11',
    '..11.',
    '..1..',
    '.11..',
    '11..1',
    '11111',
  ],
};

export type BitmapTextStyle = 'outline' | 'shadow' | 'deboss' | 'plain';

const textCache = new Map<string, HTMLCanvasElement>();
const MAX_CACHE = 360;

function parseHex(hex: string): [number, number, number] | null {
  if (!hex.startsWith('#') || hex.length !== 7) return null;
  const n = parseInt(hex.slice(1), 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function mixHex(hex: string, target: [number, number, number], amount: number): string {
  const rgb = parseHex(hex);
  if (!rgb) return hex;
  const r = Math.round(rgb[0] + (target[0] - rgb[0]) * amount);
  const g = Math.round(rgb[1] + (target[1] - rgb[1]) * amount);
  const b = Math.round(rgb[2] + (target[2] - rgb[2]) * amount);
  return `rgb(${r},${g},${b})`;
}

export function getBitmapTextCanvas(
  rawText: string,
  color: string,
  style: BitmapTextStyle = 'outline',
  accentColor = INK
): HTMLCanvasElement {
  const text = rawText.toUpperCase();
  const key = `${text}|${color}|${style}|${accentColor}`;
  const hit = textCache.get(key);
  if (hit) return hit;

  let width = 0;
  for (let i = 0; i < text.length; i++) {
    const char = text[i] ?? ' ';
    const g = GLYPHS[char] ?? GLYPHS[' '] ?? [];
    width += (g[0]?.length ?? 0) + (i < text.length - 1 ? 1 : 0);
  }
  const hasDollar = text.includes('$');
  const pad = style === 'outline' ? 1 : style === 'shadow' ? 1 : 0;
  const topExtra = hasDollar ? 1 : 0;
  const botExtra = hasDollar ? 1 : 0;
  const dropExtra = style === 'outline' || style === 'deboss' ? 1 : 0;
  const cw = Math.max(1, width + pad * 2);
  const ch = 7 + topExtra + botExtra + pad * 2 + dropExtra;

  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  const pixels: [number, number, number][] = []; // [x, y, rowInGlyph 0..6]
  let cx = pad;
  const baseY = pad + topExtra;

  for (let i = 0; i < text.length; i++) {
    const chCode = text[i] ?? ' ';
    const g = GLYPHS[chCode] ?? GLYPHS[' '] ?? [];
    for (let y = 0; y < g.length; y++) {
      const row = g[y] ?? '';
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '1') {
          pixels.push([cx + x, baseY + y, y]);
        }
      }
    }
    // Crisp mint-bar tips on '$' so it reads like a stamped coin mark
    if (chCode === '$') {
      pixels.push([cx + 2, baseY - 1, 0]);
      pixels.push([cx + 2, baseY + 7, 6]);
    }
    cx += (g[0]?.length ?? 0) + 1;
  }

  if (style === 'outline') {
    ctx.fillStyle = accentColor;
    for (const [px, py] of pixels) {
      // Crisp 8-neighbor dark ink casing + 1px chunky keycap drop shadow
      ctx.fillRect(px - 1, py - 1, 3, 3);
      ctx.fillRect(px, py + 2, 1, 1);
    }
  } else if (style === 'shadow') {
    ctx.fillStyle = accentColor;
    for (const [px, py] of pixels) {
      ctx.fillRect(px, py + 1, 1, 1);
    }
  } else if (style === 'deboss') {
    // 1px bright highlight directly below gives a crisp stamped-coin inset look on light pills
    ctx.fillStyle = accentColor;
    for (const [px, py] of pixels) {
      ctx.fillRect(px, py + 1, 1, 1);
    }
  }

  if (style === 'outline') {
    // Subtle 3-band metallic vertical bevel preserving each hue (gold, sky, rose, mint)
    const hi = mixHex(color, [255, 254, 246], 0.48);
    const rgb = parseHex(color);
    const lo = rgb
      ? `rgb(${Math.round(rgb[0] * 0.78)},${Math.round(rgb[1] * 0.7)},${Math.round(rgb[2] * 0.72)})`
      : color;
    for (const [px, py, ry] of pixels) {
      ctx.fillStyle = ry <= 1 ? hi : ry >= 5 ? lo : color;
      ctx.fillRect(px, py, 1, 1);
    }
  } else {
    ctx.fillStyle = color;
    for (const [px, py] of pixels) {
      ctx.fillRect(px, py, 1, 1);
    }
  }

  if (textCache.size >= MAX_CACHE) {
    const firstKey = textCache.keys().next().value;
    if (firstKey !== undefined) textCache.delete(firstKey);
  }
  textCache.set(key, canvas);
  return canvas;
}

export function drawBitmapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  pixelScale: number,
  color: string,
  style: BitmapTextStyle = 'outline',
  align: 'center' | 'left' | 'right' = 'center',
  accentColor = INK
): { w: number; h: number } {
  const img = getBitmapTextCanvas(text, color, style, accentColor);
  const w = img.width * pixelScale;
  const h = img.height * pixelScale;
  const dx = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  const dy = y - h / 2;
  ctx.drawImage(img, dx, dy, w, h);
  return { w, h };
}
