import { SPRITE_COLORS } from './palette';
import type { NodeArchetype } from './treeData';

type Grid = string[];

function bakeGrid(
  grid: Grid,
  mode: 'normal' | 'muted' | 'flash' | 'shadow' = 'normal'
): HTMLCanvasElement {
  const h = grid.length;
  const w = grid.reduce((m, r) => Math.max(m, r.length), 0);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  for (let y = 0; y < h; y++) {
    const row = grid[y] ?? '';
    for (let x = 0; x < row.length; x++) {
      const ch = row[x] ?? '.';
      if (ch === '.' || ch === ' ') continue;
      const hex = SPRITE_COLORS[ch];
      if (!hex) continue;

      if (mode === 'normal') {
        ctx.fillStyle = hex;
      } else if (mode === 'flash') {
        ctx.fillStyle = ch === 'k' ? '#594214' : '#fffde6';
      } else if (mode === 'shadow') {
        ctx.fillStyle = 'rgba(10, 7, 16, 0.42)';
      } else {
        ctx.fillStyle = muteHex(hex, ch === 'k');
      }
      ctx.fillRect(x, y, 1, 1);
    }
  }
  return canvas;
}

function muteHex(hex: string, isInk: boolean): string {
  if (isInk) return '#151b23';
  const n = parseInt(hex.slice(1), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const sr = 62 + lum * 0.42;
  const sg = 74 + lum * 0.44;
  const sb = 84 + lum * 0.46;
  const mr = Math.round(sr * 0.72 + r * 0.28 * 0.85);
  const mg = Math.round(sg * 0.72 + g * 0.28 * 0.85);
  const mb = Math.round(sb * 0.72 + b * 0.28 * 0.85);
  return `rgb(${mr},${mg},${mb})`;
}

// ---------------------------------------------------------------------------
// 20x20 HERO SYMBOL — Root '$' (strictly centered in x=3..16, y=1..18)
// ---------------------------------------------------------------------------

const ROOT_DOLLAR: Grid = [
  '........kkkk........',
  '.......kyYYgk.......',
  '.......kYggGk.......',
  '.....kkkyYYgkkk.....',
  '....kyyyYYYYYggk....',
  '...kyywYYYYYYYggk...',
  '...kywYYgkkkgYYgk...',
  '...kyYYGk...kGgbk...',
  '...kyYYggkkk.kkk....',
  '....kggYYYYYggkk....',
  '.....kkkgggYYYYgk...',
  '....kkk..kkkgYYgk...',
  '...kyYgk...kggYgk...',
  '...kyYYgkkkgYYYgk...',
  '...kgYYYYYYYYYggk...',
  '....kgggYYYYGGgk....',
  '.....kkkgYYGkkk.....',
  '.......kYggGk.......',
  '.......kgGGbk.......',
  '........kkkk........',
];

// ---------------------------------------------------------------------------
// 16x16 SKILL TREE SYMBOLS
// Every icon is centered inside x=1..14, y=1..14 with clean 1px ink outlines,
// consistent top-left lighting, bold 3-tone shading planes, and zero stray
// sparkle noise. Multi-frame icons keep their core silhouette locked in place.
// ---------------------------------------------------------------------------

// 1. Mint Coin — exact 14x14 milled gold coin with crisp recessed inner ring & clean vertical ridge
const COIN: Grid = [
  '................',
  '.....kkkkkk.....',
  '...kkyyyyyykk...',
  '..kyywYYYYYggk..',
  '..kyYggggggYGk..',
  '.kyYgyyggYYyGGk.',
  '.kyYgyYyGYyyGGk.',
  '.kyYgyYyGYyyGGk.',
  '.kyYgyYyGYyyGGk.',
  '.kyYgyYyGYyyGGk.',
  '.kgYgyyYYYYgGbk.',
  '..kgYyyyyyyGGk..',
  '..kggYYYYYYGbk..',
  '...kkGGGGGGkk...',
  '.....kkkkkk.....',
  '................',
];

// 2. Cash Stack — 14x12 crisp emerald banknote bundle with layered edges & centered gold strap
const BILL: Grid = [
  '................',
  '................',
  '..kkkkkkkkkkkk..',
  '.kllllGyyGllllk.',
  '.kleeEGYYGEeELk.',
  '.kleLLGYYGLLeEk.',
  '.kleLLGYYGLLeEk.',
  '.kleeEGggGEeEEk.',
  '.keeeeGGGGeeeEk.',
  '.kWWWWgyYgWWWak.',
  '.keeeeGYYGeeEEk.',
  '.kWWWWGYgGWWWak.',
  '.kEEEEGGGGEEEnk.',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
];

// 3. Coin Sprout — 12x14 rounded terracotta pot, symmetric vivid leaves & gold coin bud (pad T/B=1/1)
const SPROUT_F0: Grid = [
  '................',
  '.....kkkkkk.....',
  '....kywYYYgk....',
  '....kyYYYYgk....',
  '..kk.kgGGgk.kk..',
  '.kllk.kLek.kLLk.',
  '.klLLkkEekkLLek.',
  '..keEEkEekeEEk..',
  '..kkkkkkkkkkkk..',
  '.kxxttttttttTtk.',
  '.kttttTTTTTTThk.',
  '..khhhhhhhhhhk..',
  '...kttttttTThk..',
  '...kttTTTTThhk..',
  '....kkkkkkkkk...',
  '................',
];

const SPROUT_F1: Grid = [
  '................',
  '.....kkkkkk.....',
  '....kywYYYgk....',
  '....kyYYYYgk....',
  '.kkk.kgGGgk.kkk.',
  '.kllLkkLekkkLLk.',
  '..kLLekEekelLek.',
  '...keEkEekeEEk..',
  '..kkkkkkkkkkkk..',
  '.kxxttttttttTtk.',
  '.kttttTTTTTTThk.',
  '..khhhhhhhhhhk..',
  '...kttttttTThk..',
  '...kttTTTTThhk..',
  '....kkkkkkkkk...',
  '................',
];

// 4. Gold Bar — crisp 14x10 3/4-angled gold bullion bar with soft beveled internal crease (no black bar!)
const INGOT: Grid = [
  '................',
  '................',
  '................',
  '.....kkkkkkkk...',
  '....kyywwyyyYk..',
  '...kywwyyyyYYgk.',
  '..kyyyyyyYYYYgGk',
  '..kyYYYYYYYYgGbk',
  '.kgygGGGGGGggGbk',
  '.kgyYYYYYYYYgGbk',
  '.kgggggggggGGbbk',
  '.kGGGGGGGGGbbbkk',
  '..kkkkkkkkkkkk..',
  '................',
  '................',
  '................',
];

// 5. Mint Gem — exact even-symmetric 14x12 brilliant-cut emerald diamond
const GEM: Grid = [
  '................',
  '................',
  '....kkkkkkkk....',
  '...klllLLLLek...',
  '..kllwwLLLLeEk..',
  '.klwwllLLLLeeEk.',
  '.kllllllllLLEEk.',
  '.kLLeeeeeeeEEEk.',
  '..kLLeeeeEEEnk..',
  '...kLLeeEEEnk...',
  '....kLLeEEnk....',
  '.....kLeEnk.....',
  '......kEnk......',
  '.......kk.......',
  '................',
  '................',
];

// 6. Pocket Tap — clean, centered 14x14 white gloved pointing hand with gold-trimmed sky cuff
const TAP: Grid = [
  '................',
  '......kkkk......',
  '.....kwwwwk.....',
  '.....kwwWWk.....',
  '.....kwwWWk.....',
  '.....kwwWWkkk...',
  '..kk.kwwWWkwwkk.',
  '.kwwkkwwWWkwWkwk',
  '.kwWwkwwwwwwwWwk',
  '..kwWWwwwwwwwWWk',
  '..kwWWwwwwwwwWsk',
  '...kWWWWWWWWssk.',
  '...kyyYYYYYYggk.',
  '...kccCCCCCCuuk.',
  '....kkkkkkkkkk..',
  '................',
];

// 7. Gold Glove — unmistakable open-palm royal golden glove with thumb & cyan cuff gem (14x14)
const GLOVE: Grid = [
  '................',
  '......kkkk......',
  '....kkyYYgkk....',
  '...kyYgyYgYgk...',
  '...kyYgyYgYgkk..',
  '...kYGgyYgYgygk.',
  '.kk.kGgyYgYgYgk.',
  'kyykkyyyyyyyYgk.',
  'kYygkywYYYYYYgk.',
  '.kYggyyyyYYYYGk.',
  '..kGggYYYYYYGGk.',
  '...kgggYYYYGGbk.',
  '...kYGGgccGGYbk.',
  '...kGGGgCCgGGbk.',
  '....kkkkkkkkkk..',
  '................',
];

// 8. Auto Tap — crisp angled pixel cursor arrow + clean symmetric click-pulse at tip (14x14)
const HAND_F0: Grid = [
  '................',
  '..y...y.........',
  '...y.y..........',
  '.y..kk..y.......',
  '....kwk.........',
  '..y.kwwk........',
  '....kwWwk.......',
  '....kwWWwk......',
  '....kwWWWwk.....',
  '....kwWWWWwk....',
  '....kwWWwwwwk...',
  '....kwWkkwWsk...',
  '....kwk..kwWsk..',
  '....kk....kssk..',
  '...........kk...',
  '................',
];

const HAND_F1: Grid = [
  '................',
  '....c...........',
  '..c...c.........',
  '....kk..........',
  '.c..kwk..c......',
  '....kwwk........',
  '....kwWwk.......',
  '....kwWWwk......',
  '....kwWWWwk.....',
  '....kwWWWWwk....',
  '....kwWWwwwwk...',
  '....kwWkkwWsk...',
  '....kwk..kwWsk..',
  '....kk....kssk..',
  '...........kk...',
  '................',
];

// 9. Tempo — centered 14x14 antique gold pocket watch with crisp 1px ticking hands & ruby pin
const CLOCK_F0: Grid = [
  '................',
  '......kkkk......',
  '.....kyYYgk.....',
  '....kkyggGkk....',
  '..kkyyYYYYggkk..',
  '..kykwwswwwkGk..',
  '.kykwwwkwwwwkGk.',
  '.kykwwwkwwwwkGk.',
  '.kykwwwkwwwwkGk.',
  '.kYkwwwmkkwskbk.',
  '.kgkwwwwwwwskbk.',
  '.kgkWwwwwwsskbk.',
  '..kgkWWsssskbk..',
  '..kkggGGGGbbkk..',
  '....kkkkkkkk....',
  '................',
];

const CLOCK_F1: Grid = [
  '................',
  '......kkkk......',
  '.....kyYYgk.....',
  '....kkyggGkk....',
  '..kkyyYYYYggkk..',
  '..kykwwswwwkGk..',
  '.kykwwwwwwwwkGk.',
  '.kykwwwkwwwwkGk.',
  '.kykwwwkwwwwkGk.',
  '.kYkwwwmkkkskbk.',
  '.kgkwwwwwwwskbk.',
  '.kgkWwwwwwsskbk.',
  '..kgkWWsssskbk..',
  '..kkggGGGGbbkk..',
  '....kkkkkkkk....',
  '................',
];

const CLOCK_F2: Grid = [
  '................',
  '......kkkk......',
  '.....kyYYgk.....',
  '....kkyggGkk....',
  '..kkyyYYYYggkk..',
  '..kykwwswwwkGk..',
  '.kykwwwwwwwwkGk.',
  '.kykwwwwwwwwkGk.',
  '.kykwwwwwwwwkGk.',
  '.kYkwwwmkkwskbk.',
  '.kgkwwwkwwwskbk.',
  '.kgkWwwkwwsskbk.',
  '..kgkWWsssskbk..',
  '..kkggGGGGbbkk..',
  '....kkkkkkkk....',
  '................',
];

const CLOCK_F3: Grid = [
  '................',
  '......kkkk......',
  '.....kyYYgk.....',
  '....kkyggGkk....',
  '..kkyyYYYYggkk..',
  '..kykwwswwwkGk..',
  '.kykwwwwwwwwkGk.',
  '.kykwwwkwwwwkGk.',
  '.kykwwwkwwwwkGk.',
  '.kYkwkkkmwwskbk.',
  '.kgkwwwwwwwskbk.',
  '.kgkWwwwwwsskbk.',
  '..kgkWWsssskbk..',
  '..kkggGGGGbbkk..',
  '....kkkkkkkk....',
  '................',
];

// 10. Clockwork — exact 14x14 centered symmetrical 8-tooth gold cogwheel
const GEAR: Grid = [
  '................',
  '......kkkk......',
  '......kyYk......',
  '..kk.kkyYgk.kk..',
  '.kyYkyYYYYgkgGk.',
  '..kYYYYYYYYgGk..',
  '.kkyYYkkkkggGbk.',
  '.kyYYgk..kggGbk.',
  '.kgYYgk..kggGbk.',
  '.kkggGkkkkGGbbk.',
  '..kgGGGGGGGGbk..',
  '.kGGbkGGGGbkbbk.',
  '..kk.kkGGbk.kk..',
  '......kbbk......',
  '......kkkk......',
  '................',
];

// 11. Power Surge — razor-sharp centered symmetric lightning bolt (12x14, pad L/R=2/2)
const SURGE: Grid = [
  '................',
  '.......kkkk.....',
  '......kyywk.....',
  '.....kywwYk.....',
  '....kywwYgk.....',
  '...kywwYYgk.....',
  '..kywwYYYgkkkk..',
  '..kOOYYYYwwYYgk.',
  '...kkkkOOwwYgk..',
  '......kOOwYgk...',
  '.....kOOwYgk....',
  '....kOOwYgk.....',
  '...kOOwYgk......',
  '...kOrrgk.......',
  '....kkkk........',
  '................',
];

// 12. Lucky Leaf — lush exact-symmetric 4-leaf emerald clover with cute curved stem (12x14)
const CLOVER: Grid = [
  '................',
  '...kkk....kkk...',
  '..klllkk.kllLk..',
  '.klwwLLeklLLLek.',
  '.klLLLeEklLLeEk.',
  '..keEEekkeEEek..',
  '...kkkyyyYkkk...',
  '..kllleYYellLk..',
  '.kllLLeEneLLLek.',
  '.klLLeEkkeLLeEk.',
  '..keEEekkeEEek..',
  '...kkk.kLk.kkk..',
  '......kLeEk.....',
  '.....kLeEk......',
  '.....kkkk.......',
  '................',
];

// 13. Lucky Die — crisp 14x14 rounded beveled ivory die with 5 spacious 2x2 ruby pips
const DICE: Grid = [
  '................',
  '..kkkkkkkkkkkk..',
  '.kwwwwwwwwwwwWk.',
  '.kwMMwwwwwwMMWk.',
  '.kwPmwwwwwwPmWk.',
  '.kwwwwwwwwwwwwk.',
  '.kwwwwwMMwwwwwk.',
  '.kwwwwwPmwwwwwk.',
  '.kwwwwwwwwwwwwk.',
  '.kwMMwwwwwwMMWk.',
  '.kwPmwwwwwwPmWk.',
  '.kWWWWWWWWWWWsk.',
  '.kaaaaaaaaaSSsk.',
  '.kSSSSSSSSSSSsk.',
  '..kkkkkkkkkkkk..',
  '................',
];

// 14. Drift Coin — exact-mirrored plump 8x8 round gold coin with feathered angel wings (coin locked!)
const FIREFLY_F0: Grid = [
  '................',
  '................',
  '................',
  '.kkk........kkk.',
  'kwwpkkkkkkkkpwwk',
  'kwpPkyyyyyykPpwk',
  'kPpmkywYYggkmpPk',
  '.kkpkyYyGYgkpkk.',
  '..kkkyYyGYgkkk..',
  '....kgYYYYgk....',
  '....kggYYGbk....',
  '.....kkkkkk.....',
  '................',
  '................',
  '................',
  '................',
];

const FIREFLY_F1: Grid = [
  '................',
  '................',
  '................',
  '................',
  '.....kkkkkk.....',
  '....kyyyyyyk....',
  '.kkkkywYYggkkkk.',
  'kwwpkyYyGYgkpwwk',
  'kwpPkyYyGYgkPpwk',
  'kPpmkgYYYYgkmpPk',
  '.kkkkggYYGbkkkk.',
  '.....kkkkkk.....',
  '................',
  '................',
  '................',
  '................',
];

// ---------------------------------------------------------------------------
// WORLD & ANIMATION SPRITES (all strict integer dimensions)
// ---------------------------------------------------------------------------

// 12x12 milled gold coin (HUD emblem rendered at exact 24x24, plus drifting bonus coins)
const SPIN_COIN_FRAMES: Grid[] = [
  [
    '...kkkkkk...',
    '.kkyyyyyykk.',
    '.kywYYYYggk.',
    'kywYYggYYGgk',
    'kyYGywYGYGbk',
    'kyYGywYGYGbk',
    'kyYGywYGYGbk',
    'kyYGYgYGYGbk',
    'kgYYYggYYGbk',
    '.kgYYYYYGbk.',
    '.kkGGGGGGbk.',
    '...kkkkkk...',
  ],
  [
    '....kkkk....',
    '...kyyyyk...',
    '..kywYYYgk..',
    '..kyYgYggk..',
    '..kyYgwYgk..',
    '..kyYgYYgk..',
    '..kyYgYggk..',
    '..kyYgGggk..',
    '..kgYgYGbk..',
    '..kgGGgGbk..',
    '...kGGGbk...',
    '....kkkk....',
  ],
  [
    '.....kk.....',
    '....kywk....',
    '....kyYk....',
    '....kygk....',
    '....kYgk....',
    '....kYgk....',
    '....kgGk....',
    '....kgGk....',
    '....kGbk....',
    '....kGbk....',
    '....kbbk....',
    '.....kk.....',
  ],
  [
    '....kkkk....',
    '...kyyygk...',
    '..kyYYgggk..',
    '..kyYgYggk..',
    '..kyYgYYgk..',
    '..kyYgwYgk..',
    '..kyYgYggk..',
    '..kgYgGgbk..',
    '..kgGgGGbk..',
    '..kGGGGbbk..',
    '...kGbbbk...',
    '....kkkk....',
  ],
];

// 12x12 crisp orbiting auto-tap cursor (points cleanly upper-left toward root '$')
const TINY_HAND: Grid = [
  'kk..........',
  'kwk.........',
  'kwwk........',
  'kwWwk.......',
  'kwWWwk......',
  'kwWWWwk.....',
  'kwWWWWwk....',
  'kwWWwwwwk...',
  'kwWkkwWck...',
  'kwk..kwCck..',
  'kk....kcck..',
  '.......kk...',
];

// 10x10 gentle sprouting flora around owned nodes
const FLORA_GRIDS: Grid[] = [
  [
    '..........',
    '..l....l..',
    '..lL..lL..',
    '.lLL..Le..',
    '..Le.eEL..',
    '.lLeeeEEe.',
    '..eEEEEE..',
    '..nEnnEn..',
    '..........',
    '..........',
  ],
  [
    '....y.....',
    '...ywY....',
    '...yYg....',
    '..l.e..l..',
    '.lLLe.Le..',
    '..eEEeEE..',
    '...nEEn...',
    '....nn....',
    '..........',
    '..........',
  ],
  [
    '....p.....',
    '...pwP....',
    '...pPm....',
    '..l.e..l..',
    '.lLLe.lL..',
    '..eEEeE...',
    '...nEn....',
    '..........',
    '..........',
    '..........',
  ],
  [
    '...cc.....',
    '..cwC.....',
    '..Cuu.l...',
    '....elL...',
    '..l.eEE...',
    '..LeEEn...',
    '...nnn....',
    '..........',
    '..........',
    '..........',
  ],
  [
    '..........',
    '...kkkk...',
    '..kOwwOk..',
    '.kOOrOOrk.',
    '.krrrrrrk.',
    '...kWWk...',
    '..lkWak...',
    '..eEkkEn..',
    '..........',
    '..........',
  ],
];

// ---------------------------------------------------------------------------
// 12x12 UNIFORM UI ICONS — EVERY icon strictly centered inside 12x12 (1..10)
// Rendered at exact 24x24 (2x) or 12x12 (1x) in React — zero mixels!
// ---------------------------------------------------------------------------

const UI_ICON_GRIDS: Record<string, Grid> = {
  soundOn: [
    '............',
    '.....kk..c..',
    '....kyk...c.',
    '..kkyYk.c.u.',
    '.kssYYk..Cu.',
    '.kswwYk..Cu.',
    '.ksSSgk..Cu.',
    '.kSdGgk..Cu.',
    '..kkGgk.c.u.',
    '....kbk...c.',
    '.....kk..c..',
    '............',
  ],
  soundOff: [
    '............',
    '.....kk.....',
    '....ksk.....',
    '..kksSk.....',
    '.kssSdk.p.p.',
    '.kswwdk..P..',
    '.ksSSdk..m..',
    '.kSdddk.p.p.',
    '..kkDdk.....',
    '....kDk.....',
    '.....kk.....',
    '............',
  ],
  fit: [
    '............',
    '.kkk....kkk.',
    '.kyk....kyk.',
    '.kk..kk..kk.',
    '....kyyk....',
    '...kywYgk...',
    '...kYggGk...',
    '....kggk....',
    '.kk..kk..kk.',
    '.kgk....kgk.',
    '.kkk....kkk.',
    '............',
  ],
  reset: [
    '............',
    '....kkkk....',
    '.k.kyyyyk...',
    'kwkkykkyYk..',
    'kwwyk..kYgk.',
    'kwwYk...kgk.',
    'kkkkk...kGk.',
    '........kGk.',
    '.kk....kGbk.',
    '..kGkkGGbk..',
    '...kkkkkk...',
    '............',
  ],
  // Crisp bold double-chevron upward arrow for Upgrades drawer trigger (12x12)
  upgrades: [
    '............',
    '.....kk.....',
    '....kywk....',
    '...kywYgk...',
    '..kyYkkYgk..',
    '..kkkYYkkk..',
    '...kywYgk...',
    '..kyYkkYgk..',
    '.kyYkkkkYgk.',
    '.kkk....kkk.',
    '............',
    '............',
  ],
  // Crisp sharp mini lightning bolt for Buy All (12x12, exact symmetric balance)
  bolt: [
    '............',
    '.....kkk....',
    '....kywk....',
    '...kywYk....',
    '..kywYgkk...',
    '..kOYwwYgk..',
    '...kkOwYk...',
    '...kOwYk....',
    '..kOrrk.....',
    '...kkk......',
    '............',
    '............',
  ],
  // Crisp minimalist target reticle crosshair for Locate-on-tree (12x12)
  locate: [
    '............',
    '.....ww.....',
    '.....ww.....',
    '...ww..ww...',
    '..w......w..',
    '.ww..YY..ww.',
    '.ww..YY..ww.',
    '..w......w..',
    '...ww..ww...',
    '.....ww.....',
    '.....ww.....',
    '............',
  ],
  // Crisp symmetric X for closing drawer
  close: [
    '............',
    '............',
    '..ww....ww..',
    '..www..www..',
    '...wwwwww...',
    '....wwww....',
    '....wwww....',
    '...wwwwww...',
    '..www..www..',
    '..ww....ww..',
    '............',
    '............',
  ],
};

const NODE_GRIDS: Record<NodeArchetype, Grid[]> = {
  root: [ROOT_DOLLAR],
  coin: [COIN],
  bill: [BILL],
  sprout: [SPROUT_F0, SPROUT_F1],
  ingot: [INGOT],
  gem: [GEM],
  tap: [TAP],
  glove: [GLOVE],
  hand: [HAND_F0, HAND_F1],
  clock: [CLOCK_F0, CLOCK_F1, CLOCK_F2, CLOCK_F3],
  gear: [GEAR],
  surge: [SURGE],
  clover: [CLOVER],
  dice: [DICE],
  firefly: [FIREFLY_F0, FIREFLY_F1],
};

export interface BakedNodeSprite {
  normal: HTMLCanvasElement[];
  shadow: HTMLCanvasElement[];
  muted: HTMLCanvasElement;
  flash: HTMLCanvasElement;
}

export interface SpriteAtlas {
  nodes: Record<NodeArchetype, BakedNodeSprite>;
  spinCoin: HTMLCanvasElement[];
  tinyHand: HTMLCanvasElement;
  flora: HTMLCanvasElement[];
  uiUrls: Record<string, string>;
  nodeUrls: Record<NodeArchetype, string>;
  coinUrl: string;
}

let cachedAtlas: SpriteAtlas | null = null;

export function getSpriteAtlas(): SpriteAtlas {
  if (cachedAtlas) return cachedAtlas;

  const nodes = {} as Record<NodeArchetype, BakedNodeSprite>;
  const nodeUrls = {} as Record<NodeArchetype, string>;
  (Object.keys(NODE_GRIDS) as NodeArchetype[]).forEach((id) => {
    const frames = NODE_GRIDS[id];
    const firstFrame = frames[0];
    if (!firstFrame) throw new Error(`Missing sprite frames for ${id}`);
    const normal = frames.map((g) => bakeGrid(g, 'normal'));
    const firstNormal = normal[0];
    if (!firstNormal) throw new Error(`Missing baked sprite for ${id}`);
    nodes[id] = {
      normal,
      shadow: frames.map((g) => bakeGrid(g, 'shadow')),
      muted: bakeGrid(firstFrame, 'muted'),
      flash: bakeGrid(firstFrame, 'flash'),
    };
    nodeUrls[id] = firstNormal.toDataURL();
  });

  const spinCoin = SPIN_COIN_FRAMES.map((g) => bakeGrid(g, 'normal'));
  const firstCoin = spinCoin[0];
  if (!firstCoin) throw new Error('Missing coin sprite');
  const coinUrl = firstCoin.toDataURL();

  const uiUrls: Record<string, string> = {};
  for (const [key, grid] of Object.entries(UI_ICON_GRIDS)) {
    uiUrls[key] = bakeGrid(grid, 'normal').toDataURL();
  }
  uiUrls['coin'] = coinUrl;

  cachedAtlas = {
    nodes,
    spinCoin,
    tinyHand: bakeGrid(TINY_HAND, 'normal'),
    flora: FLORA_GRIDS.map((g) => bakeGrid(g, 'normal')),
    uiUrls,
    nodeUrls,
    coinUrl,
  };
  return cachedAtlas;
}
