import { formatMoney } from './format';
import {
  BRANCH_ORDER,
  getBranchRingNodes,
  getNodeDef,
  ROOT_NODE,
  type NodeId,
  type SkillNodeDef,
  type TreeBranch,
} from './treeData';

export type Ranks = Record<NodeId, number>;

export interface GameStats {
  started: boolean;
  ownedCount: number;
  maxedCount: number;
  deepestRing: number;
  baseTick: number;
  globalMult: number;
  tickValue: number;
  /** True logical ticks per second (scales endlessly!) */
  rawTickRate: number;
  /** Smoothly capped visual pulse rate so high speed stays pleasant & crisp */
  visualTickRate: number;
  /** Surplus tick speed folded cleanly into payout per visual tick */
  speedOverflowMult: number;
  critChance: number;
  critMult: number;
  surgeMult: number;
  clickUnlocked: boolean;
  clickValue: number;
  autoInterval: number;
  autoHands: number;
  autoPowerMult: number;
  fireflyInterval: number;
  fireflyMult: number;
  effectiveDps: number;
}

export const MAX_VISIBLE_HANDS = 4;
const VISUAL_RATE_CAP = 6.5;

export function createInitialRanks(): Ranks {
  return { root: 0 };
}

export function isNodeUnlocked(def: SkillNodeDef, ranks: Ranks): boolean {
  if (def.parents.length === 0) return true;
  for (const p of def.parents) {
    if ((ranks[p] ?? 0) >= 1) return true;
  }
  return false;
}

export function getNodeCost(def: SkillNodeDef, ranks: Ranks): number | null {
  const r = ranks[def.id] ?? 0;
  if (r >= def.costs.length) return null;
  return def.costs[r] ?? null;
}

export function isNodeMaxed(def: SkillNodeDef, ranks: Ranks): boolean {
  return (ranks[def.id] ?? 0) >= def.costs.length;
}

/** Collect every currently visible node (root + Ring 1 once started + children of every owned node). */
export function getVisibleNodes(ranks: Ranks): SkillNodeDef[] {
  const out: SkillNodeDef[] = [ROOT_NODE];
  if ((ranks['root'] ?? 0) < 1) return out;

  const seen = new Set<NodeId>(['root']);

  // Track max owned ring per branch so we scan cleanly and stay super fast forever
  const maxRing: Record<TreeBranch, number> = { mint: 0, sky: 0, amber: 0, rose: 0 };
  for (const id of Object.keys(ranks)) {
    if ((ranks[id] ?? 0) < 1 || id === 'root') continue;
    const def = getNodeDef(id);
    if (def && def.treeBranch !== 'root') {
      if (def.ring > maxRing[def.treeBranch]) maxRing[def.treeBranch] = def.ring;
    }
  }

  for (const b of BRANCH_ORDER) {
    const limit = maxRing[b] + 1;
    for (let r = 1; r <= limit; r++) {
      const nodes = getBranchRingNodes(b, r);
      for (const n of nodes) {
        if (!seen.has(n.id) && isNodeUnlocked(n, ranks)) {
          seen.add(n.id);
          out.push(n);
        }
      }
    }
  }

  return out;
}

export function computeStats(ranks: Ranks): GameStats {
  const started = (ranks['root'] ?? 0) > 0;
  let ownedCount = 0;
  let maxedCount = 0;
  let deepestRing = 0;

  let baseTickAdd = started ? 1 : 0;
  let pctIncome = 0;
  let multIncome = 1;

  let clickBase = 0;
  let clickPctOfTick = 0;
  let handRanks = 0;

  let pctSpeed = 0;
  let surgeBonus = 0;

  let rawCritChance = 0;
  let critMultBonus = 0;
  let fireflyRanks = 0;

  for (const id of Object.keys(ranks)) {
    const r = ranks[id] ?? 0;
    if (r <= 0) continue;
    const def = getNodeDef(id);
    if (!def) continue;

    ownedCount++;
    if (r >= def.costs.length) maxedCount++;
    if (def.ring > deepestRing) deepestRing = def.ring;

    switch (def.archetype) {
      case 'coin':
      case 'bill':
      case 'ingot':
        baseTickAdd += def.power * r;
        break;
      case 'sprout':
        pctIncome += def.power * r;
        break;
      case 'gem':
        multIncome *= Math.pow(def.power, r);
        break;
      case 'tap':
        // Ring 1 Pocket Tap uses a snappy curved base progression
        if (def.ring === 1) {
          const table = [0, 1, 2, 4, 7, 12];
          clickBase += table[Math.min(table.length - 1, r)] ?? 0;
        } else {
          clickBase += def.power * r;
        }
        break;
      case 'glove':
        clickPctOfTick += def.power * r;
        break;
      case 'hand':
        handRanks += r;
        break;
      case 'clock':
      case 'gear':
        pctSpeed += def.power * r;
        break;
      case 'surge':
        surgeBonus += def.power * r;
        break;
      case 'clover':
        rawCritChance += def.power * r;
        break;
      case 'dice':
        critMultBonus += def.power * r;
        break;
      case 'firefly':
        fireflyRanks += r;
        break;
    }
  }

  const globalMult = (1 + pctIncome) * multIncome;
  const tickValue = baseTickAdd * globalMult;

  const rawTickRate = started ? 1 + pctSpeed : 0;
  const visualTickRate = started ? Math.min(VISUAL_RATE_CAP, rawTickRate) : 0;
  const speedOverflowMult = rawTickRate > VISUAL_RATE_CAP ? rawTickRate / VISUAL_RATE_CAP : 1;

  // Cap crit chance cleanly at 85%; any overflow automatically empowers crit multiplier!
  const critChance = Math.min(0.85, rawCritChance);
  const critOverflow = Math.max(0, rawCritChance - 0.85);
  const critMult = 2 + critMultBonus + critOverflow * 6;
  const surgeMult = surgeBonus > 0 ? 2 + surgeBonus : 1;

  const clickUnlocked = clickBase > 0 || (ranks['sky_1_0'] ?? 0) > 0;
  const clickValue = clickUnlocked ? clickBase * globalMult + clickPctOfTick * tickValue : 0;

  // Auto-tapping hands: up to 4 orbiting hands visibly, further ranks speed up & boost tap rate!
  const autoHands = handRanks > 0 ? Math.min(MAX_VISIBLE_HANDS, 1 + Math.floor((handRanks - 1) / 3)) : 0;
  const autoInterval = handRanks > 0 ? Math.max(0.42, 1.55 * Math.pow(0.88, handRanks - 1)) : 0;
  const autoPowerMult = handRanks > 0 ? 1 + Math.max(0, handRanks - 12) * 0.25 : 1;

  // Drifting golden bonus coins
  const fireflyInterval = fireflyRanks > 0 ? Math.max(3.6, 9.2 * Math.pow(0.92, fireflyRanks - 1)) : 0;
  const fireflyMult = fireflyRanks > 0 ? 3 + (fireflyRanks - 1) * 0.65 : 0;

  const avgCrit = 1 + critChance * (critMult - 1);
  const avgSurge = surgeBonus > 0 ? (4 + surgeMult) / 5 : 1;
  const passiveDps = tickValue * rawTickRate * avgCrit * avgSurge;
  const autoDps =
    autoInterval > 0 ? (autoHands / autoInterval) * clickValue * autoPowerMult : 0;

  return {
    started,
    ownedCount,
    maxedCount,
    deepestRing,
    baseTick: baseTickAdd,
    globalMult,
    tickValue,
    rawTickRate,
    visualTickRate,
    speedOverflowMult,
    critChance,
    critMult,
    surgeMult,
    clickUnlocked,
    clickValue,
    autoInterval,
    autoHands,
    autoPowerMult,
    fireflyInterval,
    fireflyMult,
    effectiveDps: passiveDps + autoDps,
  };
}

/** Single crisp, effortless stat progression line for node hover cards. */
export function getNodeStatLine(def: SkillNodeDef, ranks: Ranks, stats: GameStats): string {
  const r = ranks[def.id] ?? 0;
  const max = def.costs.length;
  const next = Math.min(max, r + 1);
  const arrow = (cur: string, nxt: string) => (r === 0 ? nxt : r >= max ? cur : `${cur} → ${nxt}`);
  const pct = (v: number) => `${Math.round(v * 100)}%`;

  switch (def.archetype) {
    case 'root':
      if (r === 0) return '+$1 per second';
      if (stats.clickUnlocked) return `Click +${formatMoney(stats.clickValue, false)}`;
      return `Tick +${formatMoney(stats.tickValue, false)}`;
    case 'coin':
    case 'bill':
    case 'ingot':
      return arrow(`+${formatMoney(def.power * r)}/tick`, `+${formatMoney(def.power * next)}/tick`);
    case 'sprout':
      return arrow(`+${pct(def.power * r)} all $`, `+${pct(def.power * next)} all $`);
    case 'gem':
      return arrow(
        `${Math.pow(def.power, r).toFixed(2).replace(/\.?0+$/, '')}x all $`,
        `${Math.pow(def.power, next).toFixed(2).replace(/\.?0+$/, '')}x all $`
      );
    case 'tap':
      if (def.ring === 1) {
        const table = [0, 1, 2, 4, 7, 12];
        return arrow(
          `+${formatMoney(table[r] ?? 0)}/click`,
          `+${formatMoney(table[next] ?? 0)}/click`
        );
      }
      return arrow(`+${formatMoney(def.power * r)}/click`, `+${formatMoney(def.power * next)}/click`);
    case 'glove':
      return arrow(`+${pct(def.power * r)} of tick`, `+${pct(def.power * next)} of tick`);
    case 'hand':
      return r === 0
        ? 'Taps $ on its own'
        : r >= max
          ? `Faster taps (Lv ${r})`
          : `Lv ${r} → Lv ${next} speed`;
    case 'clock':
    case 'gear':
      return arrow(`+${pct(def.power * r)} speed`, `+${pct(def.power * next)} speed`);
    case 'surge':
      return arrow(
        `+${def.power * r}x surge`,
        `+${def.power * next}x surge`
      );
    case 'clover':
      return arrow(`+${pct(def.power * r)} crit`, `+${pct(def.power * next)} crit`);
    case 'dice':
      return arrow(
        `+${(def.power * r).toFixed(2).replace(/\.?0+$/, '')}x crit pay`,
        `+${(def.power * next).toFixed(2).replace(/\.?0+$/, '')}x crit pay`
      );
    case 'firefly':
      return r === 0
        ? 'More bonus coins'
        : r >= max
          ? `Lv ${r} drift coins`
          : `Lv ${r} → Lv ${next} coins`;
  }
}

// ---------------------------------------------------------------------------
// Save / Load (clean v2 endless format — zero rebirth/gild fields)
// ---------------------------------------------------------------------------

const SAVE_KEY = 'coinroot_endless_v2';

export interface SaveData {
  v: 2;
  money: number;
  totalEarned: number;
  ranks: Ranks;
}

export function saveGame(data: SaveData): void {
  try {
    // Strip zero ranks to keep save compact even after hundreds of nodes
    const compact: Ranks = {};
    for (const [k, v] of Object.entries(data.ranks)) {
      if (v > 0 && Number.isFinite(v)) compact[k] = Math.floor(v);
    }
    localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        v: 2,
        money: Math.max(0, data.money),
        totalEarned: Math.max(0, data.totalEarned),
        ranks: compact,
      })
    );
  } catch {
    // ignore storage errors
  }
}

export function loadGame(): SaveData | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (!parsed || parsed.v !== 2 || typeof parsed.money !== 'number') return null;

    const ranks: Ranks = {};
    if (parsed.ranks && typeof parsed.ranks === 'object') {
      for (const [k, v] of Object.entries(parsed.ranks)) {
        const def = getNodeDef(k);
        if (def && typeof v === 'number' && Number.isFinite(v) && v > 0) {
          ranks[k] = Math.min(def.costs.length, Math.floor(v));
        }
      }
    }
    return {
      v: 2,
      money: Number.isFinite(parsed.money) ? Math.max(0, parsed.money) : 0,
      totalEarned: Number.isFinite(parsed.totalEarned) ? Math.max(0, parsed.totalEarned!) : 0,
      ranks,
    };
  } catch {
    return null;
  }
}

export function clearSave(): void {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
