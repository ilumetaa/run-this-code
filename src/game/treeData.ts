import type { BranchId } from './palette';
import { toRoman } from './format';

export type TreeBranch = 'mint' | 'sky' | 'amber' | 'rose';

export type NodeArchetype =
  | 'root'
  | 'coin'
  | 'bill'
  | 'sprout'
  | 'ingot'
  | 'gem'
  | 'tap'
  | 'glove'
  | 'hand'
  | 'clock'
  | 'gear'
  | 'surge'
  | 'clover'
  | 'dice'
  | 'firefly';

export type NodeId = string;

export interface SkillNodeDef {
  id: NodeId;
  branch: BranchId;
  treeBranch: TreeBranch | 'root';
  archetype: NodeArchetype;
  name: string;
  ring: number;
  slot: number;
  x: number;
  y: number;
  /** Outward angle in radians from origin (used for frontier continuation trails) */
  angle: number;
  /** Parent node IDs in the previous ring; ANY owned parent reveals this node */
  parents: NodeId[];
  /** Costs for ranks 1..maxRank */
  costs: number[];
  /** Per-rank effect value (meaning depends on archetype) */
  power: number;
  /** Optional short mechanic hint for non-obvious nodes only */
  hint?: string | undefined;
}

export interface TreeEdgeDef {
  id: string;
  from: NodeId;
  to: NodeId;
}

export const ART_PX = 3;

export const BRANCH_ORDER: TreeBranch[] = ['mint', 'amber', 'rose', 'sky'];

const BRANCH_CENTER_ANGLE: Record<TreeBranch, number> = {
  mint: -Math.PI / 2, // North
  amber: 0, // East
  rose: Math.PI / 2, // South
  sky: Math.PI, // West
};

/** Ring radius: stays mathematically constant (~248px chord spacing between nodes!) forever. */
export function getRingRadius(ring: number): number {
  if (ring <= 0) return 0;
  return 172 + (ring - 1) * 160;
}

/** Deterministic polar angle inside a branch's 90° quadrant. */
export function getNodeAngle(branch: TreeBranch, ring: number, slot: number): number {
  const center = BRANCH_CENTER_ANGLE[branch];
  const span = Math.PI / 2;
  const frac = (slot + 0.5) / ring - 0.5;
  return center + frac * span;
}

export function makeNodeId(branch: TreeBranch, ring: number, slot: number): NodeId {
  return `${branch}_${ring}_${slot}`;
}

export function parseNodeId(
  id: NodeId
): { branch: TreeBranch; ring: number; slot: number } | null {
  if (id === 'root') return null;
  const parts = id.split('_');
  if (parts.length !== 3) return null;
  const branch = parts[0] as TreeBranch | undefined;
  if (!branch || !(branch in BRANCH_CENTER_ANGLE)) return null;
  const ring = parseInt(parts[1] ?? '', 10);
  const slot = parseInt(parts[2] ?? '', 10);
  if (!Number.isInteger(ring) || ring < 1 || !Number.isInteger(slot) || slot < 0 || slot >= ring) {
    return null;
  }
  return { branch, ring, slot };
}

function niceRound(n: number): number {
  if (n <= 0) return 0;
  if (n < 15) return Math.max(1, Math.round(n));
  if (n < 100) return Math.round(n / 5) * 5;
  const mag = Math.pow(10, Math.floor(Math.log10(n)) - 1);
  return Math.round(n / mag) * mag;
}

function buildCostSeries(base: number, growth: number, maxRank: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < maxRank; i++) {
    out.push(niceRound(base * Math.pow(growth, i)));
  }
  return out;
}

function deterministicHash(a: number, b: number, c: number): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  h = h ^ (h >>> 16);
  return (h >>> 0) / 4294967296;
}

export const ROOT_NODE: SkillNodeDef = {
  id: 'root',
  branch: 'gold',
  treeBranch: 'root',
  archetype: 'root',
  name: 'First Dollar',
  ring: 0,
  slot: 0,
  x: 0,
  y: 0,
  angle: -Math.PI / 2,
  parents: [],
  costs: [0],
  power: 1,
};

type CycleEntry = { arch: NodeArchetype; label: string; mult: number; hint?: string | undefined };
type Cycle = [CycleEntry, CycleEntry, CycleEntry, ...CycleEntry[]];

const MINT_CYCLE: Cycle = [
  { arch: 'coin', label: 'Mint Coin', mult: 1.0 },
  { arch: 'bill', label: 'Cash Stack', mult: 1.3 },
  { arch: 'sprout', label: 'Coin Sprout', mult: 1.6 },
  { arch: 'ingot', label: 'Gold Bar', mult: 1.9 },
  { arch: 'gem', label: 'Mint Gem', mult: 2.3 },
];

const TOUCH_CYCLE: Cycle = [
  { arch: 'tap', label: 'Pocket Tap', mult: 1.0, hint: 'Click $ or press Space.' },
  { arch: 'glove', label: 'Gold Glove', mult: 1.25 },
  { arch: 'hand', label: 'Auto Tap', mult: 1.55, hint: 'Auto-taps $ for you.' },
];

const TEMPO_CYCLE: Cycle = [
  { arch: 'clock', label: 'Tempo', mult: 1.0 },
  { arch: 'gear', label: 'Clockwork', mult: 1.25 },
  { arch: 'surge', label: 'Power Surge', mult: 1.55, hint: 'Every 5th tick pays extra.' },
];

const FORTUNE_CYCLE: Cycle = [
  { arch: 'clover', label: 'Lucky Leaf', mult: 1.0 },
  { arch: 'firefly', label: 'Drift Coin', mult: 1.3, hint: 'Bonus coins drift nearby.' },
  { arch: 'dice', label: 'Lucky Die', mult: 1.55 },
];

const defCache = new Map<NodeId, SkillNodeDef>();
defCache.set('root', ROOT_NODE);

function computeNodeDef(branch: TreeBranch, ring: number, slot: number): SkillNodeDef {
  const id = makeNodeId(branch, ring, slot);
  const angle = getNodeAngle(branch, ring, slot);
  const radius = getRingRadius(ring);
  const x = Math.round(Math.cos(angle) * radius);
  const y = Math.round(Math.sin(angle) * radius);

  // Monotonic non-crossing parents in ring - 1
  const parents: NodeId[] =
    ring === 1
      ? ['root']
      : [
          ...(slot > 0 ? [makeNodeId(branch, ring - 1, slot - 1)] : []),
          ...(slot < ring - 1 ? [makeNodeId(branch, ring - 1, slot)] : []),
        ];

  // Hand-tuned Ring 1 for a crisp, memorable opening minute
  if (ring === 1) {
    if (branch === 'mint') {
      return {
        id, branch, treeBranch: branch, archetype: 'coin', name: 'Mint Coin',
        ring, slot, x, y, angle, parents,
        costs: [3, 9, 24, 60, 150],
        power: 1,
      };
    }
    if (branch === 'sky') {
      return {
        id, branch, treeBranch: branch, archetype: 'tap', name: 'Pocket Tap',
        ring, slot, x, y, angle, parents,
        costs: [5, 16, 42, 110, 280],
        power: 1,
        hint: 'Click $ or press Space.',
      };
    }
    if (branch === 'amber') {
      return {
        id, branch, treeBranch: branch, archetype: 'clock', name: 'Tempo',
        ring, slot, x, y, angle, parents,
        costs: [8, 25, 72, 200, 560],
        power: 0.16,
      };
    }
    return {
      id, branch, treeBranch: branch, archetype: 'clover', name: 'Lucky Leaf',
      ring, slot, x, y, angle, parents,
      costs: [14, 42, 125, 360, 1000],
      power: 0.08,
    };
  }

  // Hand-tuned Ring 2 so the first expansion feels handcrafted and varied
  const h = deterministicHash(BRANCH_ORDER.indexOf(branch), ring, slot);
  const tierNum = ring;
  // Balanced endless exponential curve: deep rings always stay exciting & reachable without runaway blow-ups
  const ringCostScale = Math.pow(6.2, ring - 2) * Math.pow(1.16, Math.max(0, ring - 2) * Math.max(0, ring - 2));
  const branchOffset = branch === 'mint' ? 32 : branch === 'sky' ? 46 : branch === 'amber' ? 58 : 68;
  const maxRank = ring <= 2 ? 4 : 3;

  let arch: NodeArchetype;
  let baseName: string;
  let costBase: number;
  let power: number;
  let hint: string | undefined;

  if (branch === 'mint') {
    if (ring === 2) {
      const pick = slot === 0 ? MINT_CYCLE[1] : MINT_CYCLE[2];
      arch = pick.arch;
      baseName = pick.label;
      costBase = slot === 0 ? 32 : 70;
      power = slot === 0 ? 4 : 0.25;
    } else {
      // Reserve multiplicative Mint Gem for rare center/keystone slots so growth stays smooth
      const isGemSlot = ring >= 4 && ring % 2 === 0 && slot === Math.floor(ring / 2);
      const idx = isGemSlot ? 4 : (ring + slot) % 4;
      const pick = MINT_CYCLE[idx] ?? MINT_CYCLE[0];
      arch = pick.arch;
      baseName = pick.label;
      costBase = branchOffset * ringCostScale * (isGemSlot ? 2.4 : pick.mult) * (0.9 + h * 0.28);
      if (arch === 'coin') power = niceRound(Math.pow(2.9, ring - 1));
      else if (arch === 'bill') power = niceRound(2.6 * Math.pow(2.9, ring - 1));
      else if (arch === 'ingot') power = niceRound(5.2 * Math.pow(2.9, ring - 1));
      else if (arch === 'sprout') power = 0.22;
      else power = 1.18; // gem: crisp 1.18x multiplicative boost
    }
  } else if (branch === 'sky') {
    if (ring === 2) {
      const pick = slot === 0 ? TOUCH_CYCLE[1] : TOUCH_CYCLE[2];
      arch = pick.arch;
      baseName = pick.label;
      costBase = slot === 0 ? 48 : 82;
      power = slot === 0 ? 0.25 : 1;
      hint = pick.hint;
    } else {
      const idx = (ring + slot) % TOUCH_CYCLE.length;
      const pick = TOUCH_CYCLE[idx] ?? TOUCH_CYCLE[0];
      arch = pick.arch;
      baseName = pick.label;
      costBase = branchOffset * ringCostScale * pick.mult * (0.9 + h * 0.28);
      if (arch === 'tap') power = niceRound(2.5 * Math.pow(2.8, ring - 1));
      else if (arch === 'glove') power = 0.18;
      else {
        power = 1;
        hint = 'Auto-taps $ faster.';
      }
    }
  } else if (branch === 'amber') {
    if (ring === 2) {
      const pick = slot === 0 ? TEMPO_CYCLE[1] : TEMPO_CYCLE[2];
      arch = pick.arch;
      baseName = pick.label;
      costBase = slot === 0 ? 60 : 120;
      power = slot === 0 ? 0.18 : 1;
      hint = pick.hint;
    } else {
      const idx = (ring + slot) % TEMPO_CYCLE.length;
      const pick = TEMPO_CYCLE[idx] ?? TEMPO_CYCLE[0];
      arch = pick.arch;
      baseName = pick.label;
      costBase = branchOffset * ringCostScale * pick.mult * (0.9 + h * 0.28);
      if (arch === 'clock') power = 0.16;
      else if (arch === 'gear') power = 0.2;
      else {
        power = 1;
        hint = 'Every 5th tick pays extra.';
      }
    }
  } else {
    if (ring === 2) {
      const pick = slot === 0 ? FORTUNE_CYCLE[1] : FORTUNE_CYCLE[2];
      arch = pick.arch;
      baseName = pick.label;
      costBase = slot === 0 ? 68 : 115;
      power = slot === 0 ? 1 : 1;
      hint = pick.hint;
    } else {
      const idx = (ring + slot) % FORTUNE_CYCLE.length;
      const pick = FORTUNE_CYCLE[idx] ?? FORTUNE_CYCLE[0];
      arch = pick.arch;
      baseName = pick.label;
      costBase = branchOffset * ringCostScale * pick.mult * (0.9 + h * 0.28);
      if (arch === 'clover') power = 0.06;
      else if (arch === 'firefly') {
        power = 1;
        hint = 'Bonus coins drift nearby.';
      } else {
        power = 0.5;
      }
    }
  }

  const displayTier = ring <= 2 ? '' : ` ${toRoman(tierNum - 1)}`;
  const costGrowth = ring <= 2 ? 2.7 : 3.2;

  return {
    id,
    branch,
    treeBranch: branch,
    archetype: arch,
    name: `${baseName}${displayTier}`,
    ring,
    slot,
    x,
    y,
    angle,
    parents,
    costs: buildCostSeries(costBase, costGrowth, maxRank),
    power,
    hint,
  };
}

export function getNodeDef(id: NodeId): SkillNodeDef | null {
  const cached = defCache.get(id);
  if (cached) return cached;
  const parsed = parseNodeId(id);
  if (!parsed) return null;
  const def = computeNodeDef(parsed.branch, parsed.ring, parsed.slot);
  defCache.set(id, def);
  return def;
}

/** Generate all nodes in a given ring (`>= 1`) for one branch. */
export function getBranchRingNodes(branch: TreeBranch, ring: number): SkillNodeDef[] {
  const out: SkillNodeDef[] = [];
  for (let slot = 0; slot < ring; slot++) {
    const def = getNodeDef(makeNodeId(branch, ring, slot));
    if (def) out.push(def);
  }
  return out;
}

/** Returns the 2 outward child positions in Ring `ring + 1` for drawing dotted endless horizon stubs. */
export function getHorizonStubTargets(def: SkillNodeDef): { x: number; y: number }[] {
  if (def.treeBranch === 'root') return [];
  const nextRing = def.ring + 1;
  const nextR = getRingRadius(nextRing);
  const a0 = getNodeAngle(def.treeBranch, nextRing, def.slot);
  const a1 = getNodeAngle(def.treeBranch, nextRing, def.slot + 1);
  return [
    { x: Math.cos(a0) * nextR, y: Math.sin(a0) * nextR },
    { x: Math.cos(a1) * nextR, y: Math.sin(a1) * nextR },
  ];
}

/** Node visual dimensions in art pixels (each art pixel = 3 world units at zoom 1.0). */
export function getNodeMetrics(isRoot: boolean): {
  capSize: number;
  bevel: number;
  iconSize: number;
  chamfer: number;
} {
  if (isRoot) {
    return { capSize: 34, bevel: 5, iconSize: 20, chamfer: 4 };
  }
  return { capSize: 28, bevel: 4, iconSize: 16, chamfer: 3 };
}
