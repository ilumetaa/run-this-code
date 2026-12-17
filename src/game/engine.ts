import { sound } from './audio';
import { drawBitmapText, getBitmapTextCanvas } from './bitmapFont';
import {
  clearSave,
  computeStats,
  createInitialRanks,
  getNodeCost,
  getNodeStatLine,
  getVisibleNodes,
  isNodeMaxed,
  loadGame,
  saveGame,
  type GameStats,
  type Ranks,
} from './economy';
import { formatCost, formatMoney } from './format';
import { BRANCH_PALETTES, CREAM, GOLD_FRAME, INK, type BranchId } from './palette';
import { getSpriteAtlas, type SpriteAtlas } from './sprites';
import { getTextureAtlas, type FrameState, type TextureAtlas } from './textures';
import {
  ART_PX,
  getHorizonStubTargets,
  getNodeDef,
  getNodeMetrics,
  getRingRadius,
  type NodeArchetype,
  type NodeId,
  type SkillNodeDef,
  type TreeBranch,
  type TreeEdgeDef,
} from './treeData';

export interface UpgradeItem {
  id: NodeId;
  archetype: NodeArchetype;
  name: string;
  branch: TreeBranch;
  branchColor: string;
  branchHi: string;
  branchLow: string;
  fillHi: string;
  fillMid: string;
  fillLow: string;
  rank: number;
  maxRank: number;
  cost: number;
  costText: string;
  statLine: string;
  affordable: boolean;
  progress: number;
  isNew: boolean;
}

export interface TooltipSnapshot {
  id: NodeId;
  archetype: NodeArchetype;
  name: string;
  branch: BranchId;
  branchColor: string;
  branchHi: string;
  branchLow: string;
  fillHi: string;
  fillMid: string;
  fillLow: string;
  rank: number;
  maxRank: number;
  statLine: string;
  hint?: string | undefined;
  cost: number | null;
  costText: string;
  affordable: boolean;
  progress: number;
  screenX: number;
  screenY: number;
  nodeRadiusPx: number;
  isRootClickable: boolean;
}

export interface HudSnapshot {
  started: boolean;
  money: number;
  displayMoney: number;
  dps: number;
  tickProgress: number;
  visualTickRate: number;
  tickCount: number;
  ownedCount: number;
  deepestRing: number;
  clickUnlocked: boolean;
  muted: boolean;
  canRefit: boolean;
  affordableCount: number;
  branchReadyCounts: Record<TreeBranch, number>;
  readyUpgrades: UpgradeItem[];
  nextUpgrades: UpgradeItem[];
  tooltip: TooltipSnapshot | null;
}

interface FloraItem {
  dx: number;
  dy: number;
  variant: number;
  flip: boolean;
  phase: number;
  scale: number;
  vScale: number;
}

interface NodeAnim {
  def: SkillNodeDef;
  reveal: number;
  vReveal: number;
  revealDelay: number;
  sx: number;
  sy: number;
  vsx: number;
  vsy: number;
  ox: number;
  oy: number;
  vox: number;
  voy: number;
  press: number;
  vPress: number;
  flash: number;
  affordGlow: number;
  wasAffordable: boolean;
  sheen: number;
  sheenCooldown: number;
  bobPhase: number;
  shakeTime: number;
  flora: FloraItem[];
  wx: number;
  wy: number;
}

interface EdgeAnim {
  def: TreeEdgeDef;
  fromDef: SkillNodeDef;
  toDef: SkillNodeDef;
  grow: number;
  growDelay: number;
  lit: number;
  charge: number;
  pluck: number;
  vPluck: number;
}

interface EdgePulse {
  edgeId: string;
  t: number;
  dir: 1 | -1;
  speed: number;
  color: string;
  hi: string;
  size: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'pixel' | 'spark' | 'coin';
  phase: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  thickness: number;
}

interface FloatingText {
  x: number;
  y: number;
  vx: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
  pop: number;
}

interface DustMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  phase: number;
  speed: number;
  depth: number;
  warm: boolean;
}

interface DriftCoin {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  maxAge: number;
  phase: number;
  value: number;
  scale: number;
  vScale: number;
  sparkTimer: number;
}

function stepSpring(
  val: number,
  vel: number,
  target: number,
  stiffness: number,
  damping: number,
  dt: number
): [number, number] {
  const force = (target - val) * stiffness;
  const nextVel = (vel + force * dt) * Math.exp(-damping * dt);
  return [val + nextVel * dt, nextVel];
}

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 10000) / 10000;
}

export class CoinrootEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private sprites: SpriteAtlas;
  private textures: TextureAtlas;
  private onHud: (snap: HudSnapshot) => void;

  private rafId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private destroyed = false;

  private vw = 1280;
  private vh = 720;
  private dpr = 1;

  // Game state
  private ranks: Ranks = createInitialRanks();
  private money = 0;
  private displayMoney = 0;
  private totalEarned = 0;
  private stats: GameStats;
  private maxVisibleRing = 0;

  // Dynamic endless graph
  private visibleNodes: SkillNodeDef[] = [];
  private nodeAnims = new Map<NodeId, NodeAnim>();
  private edgeAnims = new Map<string, EdgeAnim>();
  private edgesByNode = new Map<NodeId, EdgeAnim[]>();

  // Timers
  private tickProgress = 0;
  private tickCounter = 0;
  private surgeCharge = 0;
  private autoTimers: number[] = [0, 0, 0, 0];
  private autoLunge: number[] = [0, 0, 0, 0];
  private autoConfigKey = '';
  private fireflyTimer = 2.6;
  private saveTimer = 0;
  private hudTimer = 0;
  private popupAccum = 0;
  private popupCooldown = 0;
  private popupAccumCrit = false;
  private popupAccumSurge = false;
  private popupSide = 1;
  private autoPopupCooldown = 0;
  private nextCoinId = 1;

  // VFX
  private pulses: EdgePulse[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private floats: FloatingText[] = [];
  private dust: DustMote[] = [];
  private driftCoins: DriftCoin[] = [];
  private rootAwaken = 0;

  // Camera
  private camX = 0;
  private camY = 0;
  private camZoom = 1.2;
  private targetCamX = 0;
  private targetCamY = 0;
  private targetZoom = 1.2;
  private camVx = 0;
  private camVy = 0;
  private autoFit = true;
  private shake = 0;

  // Pointer state
  private pointerScreenX = -9999;
  private pointerScreenY = -9999;
  private pointerWorldX = -9999;
  private pointerWorldY = -9999;
  private pointerInside = false;
  private hoveredId: NodeId | null = null;
  private externalHoverId: NodeId | null = null;
  private pressedId: NodeId | null = null;
  private touchTooltipId: NodeId | null = null;
  private touchTooltipTimer = 0;
  private isDragging = false;
  private dragMoved = false;
  private dragStartX = 0;
  private dragStartY = 0;
  private lastDragX = 0;
  private lastDragY = 0;
  private lastClickBgAt = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchDist = 0;

  constructor(canvas: HTMLCanvasElement, onHud: (snap: HudSnapshot) => void) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Could not initialize 2D canvas');
    this.ctx = ctx;
    this.onHud = onHud;
    this.sprites = getSpriteAtlas();
    this.textures = getTextureAtlas();

    const saved = loadGame();
    if (saved) {
      this.money = saved.money;
      this.displayMoney = saved.money;
      this.totalEarned = saved.totalEarned;
      this.ranks = saved.ranks;
      if (this.ranks['root'] === undefined) this.ranks['root'] = 0;
    }

    this.stats = computeStats(this.ranks);
    this.rootAwaken = this.stats.started ? 1 : 0;
    this.syncGraph(true);
    this.initDust();

    this.handleResize();
    this.computeAutoFit(true);
    this.bindEvents();
    this.emitHud();

    this.lastTime = performance.now();
    this.rafId = requestAnimationFrame(this.loop);
  }

  private createNodeAnim(def: SkillNodeDef, instant: boolean, delay: number): NodeAnim {
    const isRoot = def.id === 'root';
    const m = getNodeMetrics(isRoot);
    const half = (m.capSize * ART_PX) / 2;
    const seedBase = hashStr(def.id) * 1000;
    const flora: FloraItem[] = [];
    const count = isRoot ? 4 : 3;
    const branchVar =
      def.branch === 'rose'
        ? 2
        : def.branch === 'sky'
          ? 3
          : def.branch === 'gold' || def.branch === 'amber'
            ? 1
            : 0;

    for (let i = 0; i < count; i++) {
      const h = hashStr(`${def.id}:${i}`);
      const h2 = hashStr(`${def.id}:v:${i}`);
      const cornerAngles = [-2.4, -0.72, 2.38, 0.72];
      const ang = (cornerAngles[i % cornerAngles.length] ?? 0) + (h - 0.5) * 0.42;
      const dist = half + 9 + h2 * 12;
      const variant = i === 0 ? 0 : i === 1 ? branchVar : Math.floor(h * this.sprites.flora.length);
      flora.push({
        dx: Math.cos(ang) * dist,
        dy: Math.sin(ang) * dist + 4,
        variant,
        flip: h2 > 0.5,
        phase: h * Math.PI * 2,
        scale: instant && (this.ranks[def.id] ?? 0) > 0 ? 1 : 0,
        vScale: 0,
      });
    }

    const cost = getNodeCost(def, this.ranks);
    const affordable = cost !== null && this.money + 1e-6 >= cost;
    return {
      def,
      reveal: instant ? 1 : 0,
      vReveal: 0,
      revealDelay: instant ? 0 : delay,
      sx: 1,
      sy: 1,
      vsx: 0,
      vsy: 0,
      ox: 0,
      oy: 0,
      vox: 0,
      voy: 0,
      press: 0,
      vPress: 0,
      flash: 0,
      affordGlow: affordable ? 1 : 0,
      wasAffordable: affordable,
      sheen: -1,
      sheenCooldown: isRoot ? 1.2 : 1.6 + (seedBase % 45) / 10,
      bobPhase: (seedBase % 62) / 10,
      shakeTime: 0,
      flora,
      wx: def.x,
      wy: def.y,
    };
  }

  private syncGraph(instant: boolean, bloomFrom?: SkillNodeDef): SkillNodeDef[] {
    const prevIds = new Set(this.visibleNodes.map((n) => n.id));
    const nextNodes = getVisibleNodes(this.ranks);
    const added: SkillNodeDef[] = [];
    let maxR = 0;

    for (const def of nextNodes) {
      if (def.ring > maxR) maxR = def.ring;
      if (!this.nodeAnims.has(def.id)) {
        const isNew = !prevIds.has(def.id);
        added.push(def);
        const idx = added.length - 1;
        this.nodeAnims.set(
          def.id,
          this.createNodeAnim(def, instant, isNew ? 0.14 + idx * 0.065 : 0)
        );
      }
    }

    this.visibleNodes = nextNodes;
    this.maxVisibleRing = maxR;

    // Add edges connecting visible parent -> visible child
    for (const def of nextNodes) {
      if (def.parents.length === 0) continue;
      for (const pid of def.parents) {
        const pDef = getNodeDef(pid);
        if (!pDef || !this.nodeAnims.has(pid)) continue;
        const eid = `${pid}->${def.id}`;
        if (this.edgeAnims.has(eid)) continue;

        const owned = (this.ranks[def.id] ?? 0) > 0;
        const cost = getNodeCost(def, this.ranks);
        const charge = owned ? 1 : cost && cost > 0 ? Math.min(1, this.money / cost) : 1;
        const ea: EdgeAnim = {
          def: { id: eid, from: pid, to: def.id },
          fromDef: pDef,
          toDef: def,
          grow: instant ? 1 : 0,
          growDelay: instant ? 0 : bloomFrom && pid === bloomFrom.id ? 0.04 : 0.12,
          lit: owned && instant ? 1 : 0,
          charge: instant ? charge : 0,
          pluck: 0,
          vPluck: 0,
        };
        this.edgeAnims.set(eid, ea);

        let listFrom = this.edgesByNode.get(pid);
        if (!listFrom) {
          listFrom = [];
          this.edgesByNode.set(pid, listFrom);
        }
        listFrom.push(ea);

        let listTo = this.edgesByNode.get(def.id);
        if (!listTo) {
          listTo = [];
          this.edgesByNode.set(def.id, listTo);
        }
        listTo.push(ea);
      }
    }

    return added;
  }

  private initDust(): void {
    this.dust = [];
    for (let i = 0; i < 56; i++) {
      this.dust.push({
        x: (Math.random() - 0.5) * 1600,
        y: (Math.random() - 0.5) * 1200,
        vx: (Math.random() - 0.5) * 11,
        vy: -4 - Math.random() * 10,
        size: Math.random() < 0.68 ? ART_PX : ART_PX * 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 1.1 + Math.random() * 1.8,
        depth: 0.7 + Math.random() * 0.5,
        warm: Math.random() < 0.72,
      });
    }
  }

  // -------------------------------------------------------------------------
  // Public UI actions
  // -------------------------------------------------------------------------

  public toggleMute(): void {
    sound.toggleMute();
    this.emitHud();
  }

  public fitCamera(): void {
    sound.hover();
    this.autoFit = true;
    this.camVx = 0;
    this.camVy = 0;
    this.computeAutoFit(false);
    this.emitHud();
  }

  /** Highlights all affordable upgrades and pans straight to the cheapest one. */
  public focusAffordable(): void {
    let cheapest: SkillNodeDef | null = null;
    let cheapestCost = Infinity;
    let count = 0;

    for (const def of this.visibleNodes) {
      const a = this.nodeAnims.get(def.id);
      if (!a || a.reveal < 0.35) continue;
      const cost = getNodeCost(def, this.ranks);
      if (cost !== null && this.money + 1e-6 >= cost) {
        count++;
        a.vsx += 2.6;
        a.vsy += 2.6;
        a.sheen = 0;
        this.spawnShockwave(a.wx, a.wy, 86, GOLD_FRAME.hi, 1);
        this.spawnBurst(a.wx, a.wy, 6, [GOLD_FRAME.spec, GOLD_FRAME.hi, '#c4ffb8'], false);
        if (cost < cheapestCost) {
          cheapestCost = cost;
          cheapest = def;
        }
      }
    }

    if (count === 0) return;
    sound.affordable();

    if (cheapest) {
      this.focusNode(cheapest.id);
      return;
    }
    this.emitHud();
  }

  /** Smoothly pans to a node and highlights it with a crisp golden pulse. */
  public focusNode(id: NodeId, leftInsetPx = 0): void {
    const def = getNodeDef(id);
    const anim = this.nodeAnims.get(id);
    if (!def || !anim) return;
    this.autoFit = false;
    this.camVx = 0;
    this.camVy = 0;
    const desiredZoom = Math.max(this.targetZoom, this.vw < 640 ? 0.72 : 0.9);
    const zoom = Math.min(1.35, desiredZoom);
    this.targetZoom = zoom;
    // Shift camera slightly left when the left upgrade drawer is open so the node centers in open space
    const shiftWorldX = leftInsetPx > 0 ? -(leftInsetPx / 2) / zoom : 0;
    const [cx, cy] = this.clampCam(def.x + shiftWorldX, def.y);
    this.targetCamX = cx;
    this.targetCamY = cy;
    anim.vsx += 2.8;
    anim.vsy += 2.8;
    anim.sheen = 0;
    this.spawnShockwave(anim.wx, anim.wy, 110, GOLD_FRAME.hi, 2);
    this.spawnBurst(anim.wx, anim.wy, 8, [GOLD_FRAME.spec, GOLD_FRAME.hi, '#c4ffb8'], false);
    sound.hover();
    this.emitHud();
  }

  /** Softly highlights a node from an external UI list without spawning a duplicate tooltip. */
  public hoverExternalNode(id: NodeId | null): void {
    this.externalHoverId = id;
  }

  /** Purchases 1 rank (or all affordable ranks when buyMax is true) of a node. */
  public buyNode(id: NodeId, buyMax = false): number {
    if (!buyMax) {
      const before = this.ranks[id] ?? 0;
      this.activateNode(id);
      return (this.ranks[id] ?? 0) - before;
    }
    const def = getNodeDef(id);
    if (!def || id === 'root') return 0;
    let bought = 0;
    const prevDeepest = this.stats.deepestRing;
    while (bought < 20) {
      const cost = getNodeCost(def, this.ranks);
      if (cost === null || this.money + 1e-6 < cost) break;
      this.money = Math.max(0, this.money - cost);
      this.ranks[id] = (this.ranks[id] ?? 0) + 1;
      bought++;
    }
    if (bought === 0) {
      const anim = this.nodeAnims.get(id);
      if (anim) {
        anim.shakeTime = 0.25;
        sound.deny();
      }
      return 0;
    }
    const maxed = isNodeMaxed(def, this.ranks);
    const anim = this.nodeAnims.get(id);
    const pal = BRANCH_PALETTES[def.branch];
    if (anim) {
      anim.sx = 1.3;
      anim.sy = 0.74;
      anim.flash = 1;
      anim.sheen = 0;
      this.spawnShockwave(anim.wx, anim.wy, maxed ? 145 : 112, maxed ? GOLD_FRAME.hi : pal.hi, 1);
      this.spawnBurst(anim.wx, anim.wy, maxed ? 18 : 12, [pal.hi, pal.mid, GOLD_FRAME.spec], maxed);
      this.spawnFloat(anim.wx, anim.wy - 44, maxed ? 'MAX!' : `+${bought}`, GOLD_FRAME.hi, 2.4);
    }
    const connected = this.edgesByNode.get(id) ?? [];
    for (const ea of connected) {
      ea.vPluck += (Math.random() < 0.5 ? -1 : 1) * 120;
      this.spawnPulse(ea.def.id, ea.def.to === id ? 1 : -1, 2.2, pal.mid, '#fffbe0', 1.7);
    }
    this.rippleTree(def.x, def.y, 175, id);
    this.shake = Math.min(0.8, this.shake + 0.18);
    if (def.archetype === 'firefly' && (this.ranks[id] ?? 0) === bought) {
      this.fireflyTimer = 0.7;
    }
    this.stats = computeStats(this.ranks);
    const newlyUnlocked = this.syncGraph(false, def);
    if (this.stats.deepestRing > prevDeepest && this.stats.deepestRing >= 2) {
      sound.ringBloom();
    } else {
      sound.buy(this.ranks[id] ?? 1, maxed);
    }
    if (newlyUnlocked.length > 0 && this.autoFit) {
      this.computeAutoFit(false);
    }
    this.updateCursor();
    this.persist();
    this.emitHud();
    return bought;
  }

  /**
   * Greedily purchases all currently-visible affordable upgrade ranks (cheapest first),
   * optionally restricted to a single branch. Triggers a celebratory burst across the tree!
   */
  public buyAllAffordable(branch: TreeBranch | 'all' = 'all'): { count: number; spent: number } {
    if (!this.stats.started) return { count: 0, spent: 0 };
    const candidates = this.visibleNodes.filter(
      (def) => def.id !== 'root' && (branch === 'all' || def.treeBranch === branch)
    );

    let count = 0;
    let spent = 0;
    const boughtIds = new Set<NodeId>();
    const newlyOwned: SkillNodeDef[] = [];
    const prevDeepest = this.stats.deepestRing;

    while (count < 120) {
      let best: SkillNodeDef | null = null;
      let bestCost = Infinity;
      for (const def of candidates) {
        const c = getNodeCost(def, this.ranks);
        if (c !== null && c < bestCost) {
          bestCost = c;
          best = def;
        }
      }
      if (!best || this.money + 1e-6 < bestCost) break;
      const wasZero = (this.ranks[best.id] ?? 0) === 0;
      this.money = Math.max(0, this.money - bestCost);
      this.ranks[best.id] = (this.ranks[best.id] ?? 0) + 1;
      spent += bestCost;
      count++;
      boughtIds.add(best.id);
      if (wasZero) newlyOwned.push(best);
    }

    if (count === 0) return { count: 0, spent: 0 };

    // Fire lively visual bursts on up to 14 bought nodes (prioritizing on-screen)
    let vfxCount = 0;
    for (const id of boughtIds) {
      const def = getNodeDef(id);
      const anim = this.nodeAnims.get(id);
      if (!def || !anim) continue;
      anim.sx = 1.28;
      anim.sy = 0.76;
      anim.flash = 0.9;
      anim.sheen = 0;
      const [sx, sy] = this.worldToScreen(anim.wx, anim.wy);
      const onScreen = sx > -80 && sx < this.vw + 80 && sy > -80 && sy < this.vh + 80;
      if (vfxCount < 14 && onScreen) {
        const pal = BRANCH_PALETTES[def.branch];
        const maxed = isNodeMaxed(def, this.ranks);
        this.spawnShockwave(anim.wx, anim.wy, maxed ? 128 : 94, maxed ? GOLD_FRAME.hi : pal.hi, 1);
        this.spawnBurst(anim.wx, anim.wy, 7, [pal.hi, pal.mid, GOLD_FRAME.spec], maxed);
        vfxCount++;
      }
      if (def.archetype === 'firefly' && newlyOwned.includes(def)) {
        this.fireflyTimer = 0.7;
      }
    }

    this.shake = Math.min(0.65, this.shake + Math.min(0.32, 0.12 + count * 0.015));
    this.stats = computeStats(this.ranks);
    const newlyUnlocked = this.syncGraph(false, newlyOwned[0]);
    if (count >= 3 || this.stats.deepestRing > prevDeepest) {
      sound.ringBloom();
    } else {
      sound.buy(count, false);
    }
    if (newlyUnlocked.length > 0 && this.autoFit) {
      this.computeAutoFit(false);
    }
    this.updateCursor();
    this.persist();
    this.emitHud();
    return { count, spent };
  }

  public hardReset(): void {
    sound.deny();
    clearSave();
    this.ranks = createInitialRanks();
    this.money = 0;
    this.displayMoney = 0;
    this.totalEarned = 0;
    this.tickProgress = 0;
    this.tickCounter = 0;
    this.surgeCharge = 0;
    this.autoTimers = [0, 0, 0, 0];
    this.autoLunge = [0, 0, 0, 0];
    this.autoConfigKey = '';
    this.fireflyTimer = 2.6;
    this.pulses = [];
    this.driftCoins = [];
    this.floats = [];
    this.particles = [];
    this.shockwaves = [];
    this.popupAccum = 0;
    this.popupCooldown = 0;
    this.autoPopupCooldown = 0;
    this.hoveredId = null;
    this.externalHoverId = null;
    this.pressedId = null;
    this.touchTooltipId = null;
    this.touchTooltipTimer = 0;
    this.visibleNodes = [];
    this.nodeAnims.clear();
    this.edgeAnims.clear();
    this.edgesByNode.clear();

    this.stats = computeStats(this.ranks);
    this.syncGraph(false);
    const rootAnim = this.nodeAnims.get('root');
    if (rootAnim) {
      rootAnim.reveal = 0.25;
      rootAnim.vReveal = 5.5;
      rootAnim.wasAffordable = true;
      rootAnim.affordGlow = 1;
    }
    this.autoFit = true;
    this.camVx = 0;
    this.camVy = 0;
    this.computeAutoFit(false);
    this.emitHud();
  }

  public destroy(): void {
    this.destroyed = true;
    cancelAnimationFrame(this.rafId);
    this.persist();
    this.unbindEvents();
  }

  private persist(): void {
    saveGame({
      v: 2,
      money: this.money,
      totalEarned: this.totalEarned,
      ranks: this.ranks,
    });
  }

  // -------------------------------------------------------------------------
  // Events & Camera
  // -------------------------------------------------------------------------

  private getPanLimit(): number {
    return Math.max(700, getRingRadius(this.maxVisibleRing + 1) + 260);
  }

  private clampCam(x: number, y: number): [number, number] {
    const limit = this.getPanLimit();
    return [Math.max(-limit, Math.min(limit, x)), Math.max(-limit, Math.min(limit, y))];
  }

  private handleResize = (): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.vw = Math.max(320, rect.width || window.innerWidth);
    this.vh = Math.max(320, rect.height || window.innerHeight);
    this.dpr = Math.min(2.5, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.vw * this.dpr);
    this.canvas.height = Math.round(this.vh * this.dpr);
    if (this.autoFit) {
      this.computeAutoFit(false);
    }
  };

  private handleBeforeUnload = (): void => {
    this.persist();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;

    if (e.key === 'f' || e.key === 'F') {
      this.fitCamera();
    } else if (e.key === 'm' || e.key === 'M') {
      this.toggleMute();
    } else if (e.key === ' ') {
      if ((this.ranks['root'] ?? 0) === 0) {
        e.preventDefault();
        this.activateNode('root');
      } else if (this.stats.clickUnlocked) {
        e.preventDefault();
        if (!e.repeat) this.performTap(false);
      }
    }
  };

  private screenToWorld(sx: number, sy: number): [number, number] {
    return [
      (sx - this.vw / 2) / this.camZoom + this.camX,
      (sy - this.vh / 2) / this.camZoom + this.camY,
    ];
  }

  private worldToScreen(wx: number, wy: number): [number, number] {
    return [
      (wx - this.camX) * this.camZoom + this.vw / 2,
      (wy - this.camY) * this.camZoom + this.vh / 2,
    ];
  }

  private computeAutoFit(instant: boolean): void {
    if (!this.stats.started) {
      const heroZoom = Math.min(1.36, Math.max(0.95, Math.min(this.vw, this.vh) / 520));
      this.targetCamX = 0;
      this.targetCamY = -4;
      this.targetZoom = heroZoom;
    } else {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;

      // Frame up to Ring 3 comfortably on auto-fit so icons stay readable;
      // deeper endless rings expand smoothly outward for free panning!
      const fitRingCap = this.maxVisibleRing <= 3 ? this.maxVisibleRing : 3;
      for (const def of this.visibleNodes) {
        if (def.ring > fitRingCap) continue;
        const m = getNodeMetrics(def.id === 'root');
        const half = (m.capSize * ART_PX) / 2;
        minX = Math.min(minX, def.x - half - 22);
        maxX = Math.max(maxX, def.x + half + 22);
        minY = Math.min(minY, def.y - half - 22);
        maxY = Math.max(maxY, def.y + half + 34);
      }

      const narrow = this.vw < 640;
      const topPad = this.vh < 540 ? 80 : narrow ? 88 : 96;
      const botPad = this.vh < 540 ? 52 : narrow ? 66 : 58;
      const sidePad = narrow ? 16 : 44;
      const availW = Math.max(180, this.vw - sidePad * 2);
      const availH = Math.max(180, this.vh - topPad - botPad);
      const boxW = Math.max(220, maxX - minX);
      const boxH = Math.max(220, maxY - minY);

      const fitZoom = Math.min(availW / boxW, availH / boxH);
      const clamped = Math.max(narrow ? 0.36 : 0.5, Math.min(1.06, fitZoom));
      this.targetZoom = clamped;
      this.targetCamX = (minX + maxX) / 2;
      const hudShiftWorld = (topPad - botPad) / (2 * clamped);
      this.targetCamY = (minY + maxY) / 2 - hudShiftWorld;
    }

    if (instant) {
      this.camX = this.targetCamX;
      this.camY = this.targetCamY;
      this.camZoom = this.targetZoom;
    }
  }

  private hitTestNode(wx: number, wy: number): NodeId | null {
    for (let i = this.visibleNodes.length - 1; i >= 0; i--) {
      const def = this.visibleNodes[i];
      if (!def) continue;
      const anim = this.nodeAnims.get(def.id);
      if (!anim || anim.reveal < 0.25) continue;
      const isRoot = def.id === 'root';
      const m = getNodeMetrics(isRoot);
      const halfW = (m.capSize * ART_PX) / 2 + 4;
      const halfTop = (m.capSize * ART_PX) / 2 + 4;
      const halfBot =
        (m.capSize * ART_PX) / 2 + m.bevel * ART_PX + (isNodeMaxed(def, this.ranks) ? 4 : 18);
      if (
        wx >= anim.wx - halfW &&
        wx <= anim.wx + halfW &&
        wy >= anim.wy - halfTop &&
        wy <= anim.wy + halfBot
      ) {
        return def.id;
      }
    }
    return null;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    sound.unlock();
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    this.activePointers.set(e.pointerId, { x: sx, y: sy });
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore
    }

    this.pointerScreenX = sx;
    this.pointerScreenY = sy;
    this.pointerInside = true;
    const [wx, wy] = this.screenToWorld(sx, sy);
    this.pointerWorldX = wx;
    this.pointerWorldY = wy;

    if (this.activePointers.size === 2) {
      const [first, second] = Array.from(this.activePointers.values());
      if (!first || !second) return;
      this.lastPinchDist = Math.hypot(first.x - second.x, first.y - second.y);
      this.pressedId = null;
      this.isDragging = false;
      return;
    }

    if (this.tryCollectCoins(wx, wy, 42)) {
      return;
    }

    const hit = this.hitTestNode(wx, wy);
    this.pressedId = hit;
    if (hit) {
      const anim = this.nodeAnims.get(hit);
      if (anim) {
        anim.vPress += 8;
        anim.vsx += 1.4;
        anim.vsy -= 1.6;
      }
      sound.press();
    }

    this.isDragging = true;
    this.dragMoved = false;
    this.dragStartX = sx;
    this.dragStartY = sy;
    this.lastDragX = sx;
    this.lastDragY = sy;
    this.camVx = 0;
    this.camVy = 0;
  };

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    if (this.activePointers.has(e.pointerId)) {
      this.activePointers.set(e.pointerId, { x: sx, y: sy });
    }

    this.pointerScreenX = sx;
    this.pointerScreenY = sy;
    this.pointerInside = true;

    if (this.activePointers.size === 2) {
      const [first, second] = Array.from(this.activePointers.values());
      if (!first || !second) return;
      const dist = Math.hypot(first.x - second.x, first.y - second.y);
      if (this.lastPinchDist > 10 && dist > 10) {
        const midX = (first.x + second.x) / 2;
        const midY = (first.y + second.y) / 2;
        this.zoomAt(midX, midY, dist / this.lastPinchDist);
      }
      this.lastPinchDist = dist;
      return;
    }

    if (this.isDragging) {
      const totalDist = Math.hypot(sx - this.dragStartX, sy - this.dragStartY);
      if (!this.dragMoved && totalDist > 7 && this.stats.started) {
        this.dragMoved = true;
        this.pressedId = null;
        this.autoFit = false;
      }
      if (this.dragMoved) {
        const dx = (sx - this.lastDragX) / this.camZoom;
        const dy = (sy - this.lastDragY) / this.camZoom;
        const [cx, cy] = this.clampCam(this.targetCamX - dx, this.targetCamY - dy);
        this.targetCamX = cx;
        this.targetCamY = cy;
        this.camX = cx;
        this.camY = cy;
        this.camVx = -dx * 24;
        this.camVy = -dy * 24;
      }
      this.lastDragX = sx;
      this.lastDragY = sy;
    }

    const [wx, wy] = this.screenToWorld(sx, sy);
    this.pointerWorldX = wx;
    this.pointerWorldY = wy;

    this.tryCollectCoins(wx, wy, 36);

    if (e.pointerType !== 'touch') {
      const hit = this.dragMoved ? null : this.hitTestNode(wx, wy);
      if (hit !== this.hoveredId) {
        this.hoveredId = hit;
        if (hit) {
          const anim = this.nodeAnims.get(hit);
          if (anim) {
            anim.vsx += 1.6;
            anim.vsy += 1.6;
          }
          sound.hover();
        }
        this.updateCursor();
        this.emitHud();
      }
    }
  };

  private handlePointerUp = (e: PointerEvent): void => {
    this.activePointers.delete(e.pointerId);
    try {
      if (this.canvas.hasPointerCapture(e.pointerId)) {
        this.canvas.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }

    if (this.activePointers.size < 2) {
      this.lastPinchDist = 0;
    }

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const [wx, wy] = this.screenToWorld(sx, sy);

    if (!this.dragMoved && this.pressedId) {
      const hit = this.hitTestNode(wx, wy);
      if (hit === this.pressedId) {
        if (e.shiftKey && hit !== 'root') {
          this.buyNode(hit, true);
        } else {
          this.activateNode(hit);
        }
      }
    } else if (!this.dragMoved && !this.pressedId) {
      if (e.pointerType === 'touch' && this.touchTooltipId) {
        this.touchTooltipId = null;
        this.touchTooltipTimer = 0;
        this.emitHud();
      }
      const now = performance.now();
      if (now - this.lastClickBgAt < 300 && this.stats.started) {
        this.fitCamera();
      }
      this.lastClickBgAt = now;
    }

    this.pressedId = null;
    this.isDragging = false;
    this.dragMoved = false;
    this.updateCursor();
  };

  private handlePointerLeave = (): void => {
    this.pointerInside = false;
    if (this.hoveredId !== null) {
      this.hoveredId = null;
      this.emitHud();
    }
    this.updateCursor();
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (!this.stats.started) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const dy = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 100 : 1);
    const factor = Math.exp(-dy * 0.0014);
    this.zoomAt(sx, sy, factor);
  };

  private zoomAt(sx: number, sy: number, factor: number): void {
    const prev = this.targetZoom;
    const next = Math.max(0.22, Math.min(2.1, prev * factor));
    if (Math.abs(next - prev) < 0.0001) return;
    const wx = (sx - this.vw / 2) / prev + this.targetCamX;
    const wy = (sy - this.vh / 2) / prev + this.targetCamY;
    this.targetZoom = next;
    const [cx, cy] = this.clampCam(
      wx - (sx - this.vw / 2) / next,
      wy - (sy - this.vh / 2) / next
    );
    this.targetCamX = cx;
    this.targetCamY = cy;
    this.autoFit = false;
  }

  private updateCursor(): void {
    if (this.dragMoved) {
      this.canvas.style.cursor = 'grabbing';
    } else if (this.hoveredId) {
      const def = getNodeDef(this.hoveredId);
      if (def) {
        const cost = getNodeCost(def, this.ranks);
        const canInteract =
          (cost !== null && this.money + 1e-6 >= cost) ||
          (def.id === 'root' && (this.ranks['root'] ?? 0) > 0);
        this.canvas.style.cursor = canInteract ? 'pointer' : 'default';
      }
    } else {
      this.canvas.style.cursor = this.stats.started ? 'grab' : 'default';
    }
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('beforeunload', this.handleBeforeUnload);
    window.addEventListener('keydown', this.handleKeyDown);
    this.canvas.addEventListener('pointerdown', this.handlePointerDown);
    this.canvas.addEventListener('pointermove', this.handlePointerMove);
    this.canvas.addEventListener('pointerup', this.handlePointerUp);
    this.canvas.addEventListener('pointercancel', this.handlePointerUp);
    this.canvas.addEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.addEventListener('wheel', this.handleWheel, { passive: false });
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('beforeunload', this.handleBeforeUnload);
    window.removeEventListener('keydown', this.handleKeyDown);
    this.canvas.removeEventListener('pointerdown', this.handlePointerDown);
    this.canvas.removeEventListener('pointermove', this.handlePointerMove);
    this.canvas.removeEventListener('pointerup', this.handlePointerUp);
    this.canvas.removeEventListener('pointercancel', this.handlePointerUp);
    this.canvas.removeEventListener('pointerleave', this.handlePointerLeave);
    this.canvas.removeEventListener('wheel', this.handleWheel);
  }

  // -------------------------------------------------------------------------
  // Gameplay Actions
  // -------------------------------------------------------------------------

  private showTouchTooltip(id: NodeId, seconds = 3.2): void {
    this.touchTooltipId = id;
    this.touchTooltipTimer = seconds;
    this.emitHud();
  }

  private activateNode(id: NodeId): void {
    const def = getNodeDef(id);
    const anim = this.nodeAnims.get(id);
    if (!def || !anim) return;

    const cost = getNodeCost(def, this.ranks);
    this.touchTooltipId = null;
    this.touchTooltipTimer = 0;

    if (cost === null) {
      if (id === 'root') {
        if (this.stats.clickUnlocked) {
          this.performTap(false);
        } else {
          anim.sx = 1.16;
          anim.sy = 0.86;
          anim.vsx = -1.2;
          anim.vsy = 2.4;
          anim.vPress = -6;
          this.spawnBurst(anim.wx, anim.wy, 4, [GOLD_FRAME.hi, '#c4ffb8'], false);
          this.showTouchTooltip(id);
        }
        return;
      }
      anim.sx = 1.12;
      anim.sy = 0.9;
      anim.sheen = 0;
      this.showTouchTooltip(id);
      return;
    }

    if (this.money + 1e-6 < cost) {
      anim.shakeTime = 0.28;
      anim.sx = 0.94;
      anim.sy = 1.05;
      sound.deny();
      this.showTouchTooltip(id);
      return;
    }

    // Purchase!
    const prevDeepest = this.stats.deepestRing;
    this.money = Math.max(0, this.money - cost);
    this.ranks[id] = (this.ranks[id] ?? 0) + 1;
    const newRank = this.ranks[id];
    const isFirst = newRank === 1;
    const maxed = isNodeMaxed(def, this.ranks);
    const pal = BRANCH_PALETTES[def.branch];

    anim.sx = 1.32;
    anim.sy = 0.72;
    anim.vsx = -2.2;
    anim.vsy = 4.6;
    anim.vPress = -9;
    anim.flash = 1;
    anim.sheen = 0;

    const ringRadius = id === 'root' ? 190 : maxed ? 140 : 104;
    this.spawnShockwave(anim.wx, anim.wy, ringRadius, maxed ? GOLD_FRAME.hi : pal.hi, id === 'root' ? 2 : 1);
    this.spawnBurst(
      anim.wx,
      anim.wy,
      id === 'root' ? 24 : maxed ? 18 : 12,
      [pal.hi, pal.mid, GOLD_FRAME.spec, GOLD_FRAME.hi],
      id === 'root' || maxed
    );

    this.rippleTree(def.x, def.y, id === 'root' ? 250 : 175, id);

    // Pluck connected edges & shoot celebratory sparks
    const connected = this.edgesByNode.get(id) ?? [];
    for (const ea of connected) {
      ea.vPluck += (Math.random() < 0.5 ? -1 : 1) * 140;
      this.spawnPulse(ea.def.id, ea.def.to === id ? 1 : -1, 2.2, pal.mid, '#fffbe0', 1.8);
    }

    this.shake = Math.min(1, this.shake + (id === 'root' ? 0.32 : maxed ? 0.22 : 0.14));

    if (id === 'root') {
      sound.buyRoot();
      this.tickProgress = 0;
      this.spawnFloat(anim.wx, anim.wy - 60, '+$1/S!', GOLD_FRAME.spec, 3.0);
    } else {
      sound.buy(newRank, maxed);
      if (maxed) {
        this.spawnFloat(anim.wx, anim.wy - 42, 'MAX!', GOLD_FRAME.hi, 2.4);
      }
    }

    if (def.archetype === 'firefly' && isFirst) {
      this.fireflyTimer = 0.7;
    }

    this.stats = computeStats(this.ranks);
    const newlyUnlocked = this.syncGraph(false, def);
    if (this.stats.deepestRing > prevDeepest && this.stats.deepestRing >= 2) {
      sound.ringBloom();
    }
    if (newlyUnlocked.length > 0 && this.autoFit) {
      this.computeAutoFit(false);
    }

    this.updateCursor();
    this.persist();
    this.emitHud();
  }

  private rippleTree(ox: number, oy: number, strength: number, sourceId: NodeId): void {
    for (const def of this.visibleNodes) {
      if (def.id === sourceId) continue;
      const dist = Math.hypot(def.x - ox, def.y - oy);
      if (dist < 1 || dist > 640) continue;
      const anim = this.nodeAnims.get(def.id);
      if (!anim || anim.reveal < 0.3) continue;
      const falloff = Math.max(0, 1 - dist / 640);
      const impulse = strength * falloff * falloff;
      anim.vox += ((def.x - ox) / dist) * impulse;
      anim.voy += ((def.y - oy) / dist) * impulse;
      anim.vsx += 1.15 * falloff;
      anim.vsy -= 0.85 * falloff;
    }
  }

  private performTap(isAuto: boolean, handAngle = -0.8): void {
    if (!this.stats.clickUnlocked) return;
    const gain = this.stats.clickValue * (isAuto ? this.stats.autoPowerMult : 1);
    this.addMoney(gain);

    const root = this.nodeAnims.get('root');
    if (!root) return;

    if (isAuto) {
      root.vsx += 1.5;
      root.vsy -= 1.5;
      root.vPress += 5.2;
      const hx = root.wx + Math.cos(handAngle) * 50;
      const hy = root.wy + Math.sin(handAngle) * 48;
      if (this.particles.length < 140) {
        this.spawnBurst(hx, hy, 2, ['#c2f6ff', '#fffdf5'], false);
      }
      if (this.autoPopupCooldown <= 0) {
        this.autoPopupCooldown = 0.55;
        this.spawnFloat(
          root.wx + Math.cos(handAngle) * 76,
          root.wy + Math.sin(handAngle) * 46 - 8,
          `+${formatMoney(gain)}`,
          '#c2f6ff',
          1.85
        );
      }
    } else {
      root.sx = 1.18;
      root.sy = 0.84;
      root.vPress = -6;
      this.spawnFloat(
        root.wx + (Math.random() - 0.5) * 54,
        root.wy - 56 - Math.random() * 10,
        `+${formatMoney(gain)}`,
        '#c2f6ff',
        2.15
      );
      this.spawnBurst(
        root.wx + (Math.random() - 0.5) * 24,
        root.wy + (Math.random() - 0.5) * 18,
        5,
        ['#c2f6ff', '#4cc4ff', GOLD_FRAME.hi],
        false
      );
      this.spawnPulse('root->sky_1_0', -1, 2.8, '#4cc4ff', '#d9fbff', 1.5);
    }

    sound.tap(false, isAuto);
  }

  private fireIncomeTick(): void {
    this.tickCounter++;
    let isSurge = false;
    if (this.stats.surgeMult > 1) {
      this.surgeCharge++;
      if (this.surgeCharge >= 5) {
        this.surgeCharge = 0;
        isSurge = true;
      }
    } else {
      this.surgeCharge = 0;
    }

    const isCrit = this.stats.critChance > 0 && Math.random() < this.stats.critChance;
    const mult =
      this.stats.speedOverflowMult *
      (isCrit ? this.stats.critMult : 1) *
      (isSurge ? this.stats.surgeMult : 1);
    const gain = this.stats.tickValue * mult;
    this.addMoney(gain);

    const root = this.nodeAnims.get('root');
    if (root) {
      const kick = isSurge
        ? 0.24
        : isCrit
          ? 0.16
          : Math.max(0.06, 0.12 / Math.sqrt(Math.max(1, this.stats.visualTickRate)));
      root.sx = Math.min(1.26, root.sx + kick);
      root.sy = Math.max(0.78, root.sy - kick * 0.72);
      if (isSurge) {
        root.flash = 0.6;
        this.spawnShockwave(root.wx, root.wy, 128, '#ffe69e', 1);
        this.shake = Math.min(0.36, this.shake + 0.1);
      } else if (isCrit) {
        root.flash = Math.max(root.flash, 0.32);
      }

      if (this.particles.length < 120 && (this.stats.visualTickRate < 5 || isCrit || isSurge)) {
        this.spawnBurst(
          root.wx,
          root.wy - 10,
          isSurge ? 10 : isCrit ? 6 : 2,
          isSurge
            ? ['#fff9c4', '#ff9d2e', '#ffe047']
            : isCrit
              ? ['#ffc7da', '#ff5e91', '#ffe047']
              : ['#fff9c4', '#c4ffb8'],
          false
        );
      }

      this.popupAccum += gain;
      if (isCrit) this.popupAccumCrit = true;
      if (isSurge) this.popupAccumSurge = true;
      if (this.popupCooldown <= 0 || (isSurge && this.popupCooldown < 0.14)) {
        const col = this.popupAccumSurge ? '#ffe69e' : this.popupAccumCrit ? '#ffc7da' : '#fff9c4';
        const sc = this.popupAccumSurge ? 2.6 : this.popupAccumCrit ? 2.3 : 2.1;
        const suffix = this.popupAccumSurge || this.popupAccumCrit ? '!' : '';
        const fast = this.stats.visualTickRate > 2.2;
        const offsetX = fast ? this.popupSide * (22 + Math.random() * 14) : (Math.random() - 0.5) * 14;
        this.popupSide = -this.popupSide;
        this.spawnFloat(root.wx + offsetX, root.wy - 60, `+${formatMoney(this.popupAccum)}${suffix}`, col, sc);
        this.popupAccum = 0;
        this.popupAccumCrit = false;
        this.popupAccumSurge = false;
        this.popupCooldown = 0.36;
      }
    }

    // Gentle pulse waves gliding inward from owned visible edges
    if (this.pulses.length < 40) {
      let emitted = 0;
      for (const ea of this.edgeAnims.values()) {
        if (emitted >= 8) break;
        if ((this.ranks[ea.toDef.id] ?? 0) <= 0) continue;
        if (this.stats.visualTickRate > 3 && Math.random() > 0.3 && !isSurge) continue;
        if (Math.random() > 0.45 && !isSurge) continue;
        const pal = BRANCH_PALETTES[ea.toDef.branch];
        this.spawnPulse(
          ea.def.id,
          -1,
          isSurge ? 2.4 : 1.35 + Math.min(1.1, this.stats.visualTickRate * 0.14),
          isSurge ? GOLD_FRAME.mid : pal.mid,
          isSurge ? '#fffbe0' : pal.hi,
          isSurge ? 1.9 : 1.3
        );
        emitted++;
      }
    }

    sound.tick(isCrit, isSurge, this.stats.visualTickRate);
  }

  private addMoney(amount: number): void {
    if (amount <= 0 || !Number.isFinite(amount)) return;
    this.money += amount;
    this.totalEarned += amount;
  }

  private spawnDriftCoin(): void {
    if (this.driftCoins.length >= 5) return;
    const angle = Math.random() * Math.PI * 2;
    const baseDist = Math.min(340, 150 + this.maxVisibleRing * 45);
    const dist = baseDist * (0.65 + Math.random() * 0.4);
    const x = this.camX + Math.cos(angle) * dist * 0.7;
    const y = this.camY + Math.sin(angle) * dist * 0.6;
    const tangent = angle + (Math.random() < 0.5 ? Math.PI / 2 : -Math.PI / 2);
    const value = Math.max(8, Math.round(this.stats.effectiveDps * this.stats.fireflyMult));

    this.driftCoins.push({
      id: this.nextCoinId++,
      x,
      y,
      vx: Math.cos(tangent) * 18,
      vy: Math.sin(tangent) * 14 - 4,
      age: 0,
      maxAge: 14,
      phase: Math.random() * Math.PI * 2,
      value,
      scale: 0.1,
      vScale: 6,
      sparkTimer: 0.12,
    });
    this.spawnBurst(x, y, 6, [GOLD_FRAME.spec, '#ffc7da', GOLD_FRAME.hi], false);
  }

  private tryCollectCoins(wx: number, wy: number, radius: number): boolean {
    let grabbed = false;
    for (let i = this.driftCoins.length - 1; i >= 0; i--) {
      const c = this.driftCoins[i];
      if (!c) continue;
      if (Math.hypot(wx - c.x, wy - c.y) <= radius) {
        this.driftCoins.splice(i, 1);
        this.addMoney(c.value);
        sound.coinPickup();
        this.spawnShockwave(c.x, c.y, 70, GOLD_FRAME.hi, 1);
        this.spawnBurst(c.x, c.y, 12, [GOLD_FRAME.spec, GOLD_FRAME.hi, '#ffc7da'], false);
        this.spawnFloat(c.x, c.y - 16, `+${formatMoney(c.value)}!`, GOLD_FRAME.spec, 2.5);
        this.emitHud();
        grabbed = true;
      }
    }
    return grabbed;
  }

  // -------------------------------------------------------------------------
  // VFX Spawners
  // -------------------------------------------------------------------------

  private spawnPulse(
    edgeId: string,
    dir: 1 | -1,
    speed: number,
    color: string,
    hi: string,
    size: number
  ): void {
    if (this.pulses.length > 56) return;
    if (!this.edgeAnims.has(edgeId)) return;
    this.pulses.push({ edgeId, t: dir === 1 ? 0 : 1, dir, speed, color, hi, size });
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    colors: string[],
    includeCoins: boolean
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 200) this.particles.shift();
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.55;
      const spd = 65 + Math.random() * 170;
      const isCoin = includeCoins && i % 4 === 0;
      const isSpark = !isCoin && i % 3 === 0;
      this.particles.push({
        x: x + (Math.random() - 0.5) * 10,
        y: y + (Math.random() - 0.5) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - (isCoin ? 95 : 35),
        gravity: isCoin ? 420 : isSpark ? 30 : 190,
        life: 0,
        maxLife: isCoin ? 0.72 + Math.random() * 0.35 : 0.42 + Math.random() * 0.36,
        size: isSpark ? ART_PX : Math.random() < 0.5 ? ART_PX : ART_PX * 2,
        color: colors[i % colors.length] ?? GOLD_FRAME.hi,
        kind: isCoin ? 'coin' : isSpark ? 'spark' : 'pixel',
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private spawnShockwave(
    x: number,
    y: number,
    maxRadius: number,
    color: string,
    thickness: number
  ): void {
    if (this.shockwaves.length > 14) this.shockwaves.shift();
    this.shockwaves.push({ x, y, radius: 18, maxRadius, life: 0, maxLife: 0.44, color, thickness });
  }

  private spawnFloat(x: number, y: number, text: string, color: string, scale: number): void {
    if (this.floats.length > 16) this.floats.shift();
    this.floats.push({
      x,
      y,
      vx: (Math.random() - 0.5) * 12,
      vy: -74 - Math.random() * 14,
      text,
      color,
      scale,
      life: 0,
      maxLife: 0.78,
      pop: 0,
    });
  }

  // -------------------------------------------------------------------------
  // Simulation Loop
  // -------------------------------------------------------------------------

  private loop = (now: number): void => {
    if (this.destroyed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.update(dt);
    this.render();
    this.rafId = requestAnimationFrame(this.loop);
  };

  private update(dt: number): void {
    this.elapsed += dt;
    this.rootAwaken += ((this.stats.started ? 1 : 0) - this.rootAwaken) * (1 - Math.exp(-3.2 * dt));

    if (this.stats.started) {
      this.popupCooldown = Math.max(0, this.popupCooldown - dt);
      this.autoPopupCooldown = Math.max(0, this.autoPopupCooldown - dt);

      if (this.touchTooltipTimer > 0) {
        this.touchTooltipTimer -= dt;
        if (this.touchTooltipTimer <= 0) {
          this.touchTooltipTimer = 0;
          if (this.touchTooltipId) {
            this.touchTooltipId = null;
            this.emitHud();
          }
        }
      }

      this.tickProgress += this.stats.visualTickRate * dt;
      if (this.tickProgress >= 1) {
        const ticks = Math.floor(this.tickProgress);
        this.tickProgress -= ticks;
        const visualTicks = Math.min(ticks, 4);
        for (let i = 0; i < visualTicks; i++) {
          this.fireIncomeTick();
        }
        if (ticks > visualTicks) {
          const extra = ticks - visualTicks;
          const avgCrit = 1 + this.stats.critChance * (this.stats.critMult - 1);
          const avgSurge = this.stats.surgeMult > 1 ? (4 + this.stats.surgeMult) / 5 : 1;
          this.addMoney(extra * this.stats.tickValue * this.stats.speedOverflowMult * avgCrit * avgSurge);
        }
      }

      // Orbiting auto-tapping hands
      const hands = this.stats.autoHands;
      const interval = this.stats.autoInterval;
      if (hands > 0 && interval > 0) {
        const configKey = `${hands}|${interval.toFixed(3)}`;
        if (configKey !== this.autoConfigKey) {
          this.autoConfigKey = configKey;
          for (let i = 0; i < 4; i++) {
            this.autoTimers[i] = i < hands ? (i * interval) / hands : 0;
            this.autoLunge[i] = 0;
          }
        }
        for (let i = 0; i < hands; i++) {
          const nextTimer = (this.autoTimers[i] ?? 0) + dt;
          this.autoTimers[i] = nextTimer;
          if (nextTimer >= interval) {
            this.autoTimers[i] = nextTimer - interval;
            this.autoLunge[i] = 1;
            this.performTap(true, this.getHandAngle(i, hands));
          }
          this.autoLunge[i] = Math.max(0, (this.autoLunge[i] ?? 0) - dt * 5.2);
        }
      } else {
        this.autoConfigKey = '';
      }

      // Drifting clickable bonus coins
      if (this.stats.fireflyInterval > 0) {
        this.fireflyTimer -= dt;
        if (this.fireflyTimer <= 0) {
          this.fireflyTimer = this.stats.fireflyInterval * (0.85 + Math.random() * 0.3);
          this.spawnDriftCoin();
        }
      }
    }

    const diff = this.money - this.displayMoney;
    if (Math.abs(diff) < 0.4) {
      this.displayMoney = this.money;
    } else {
      this.displayMoney += diff * (1 - Math.exp(-14 * dt));
    }

    if (!this.isDragging && !this.autoFit && (Math.abs(this.camVx) > 1 || Math.abs(this.camVy) > 1)) {
      const [cx, cy] = this.clampCam(
        this.targetCamX + this.camVx * dt,
        this.targetCamY + this.camVy * dt
      );
      this.targetCamX = cx;
      this.targetCamY = cy;
      const decay = Math.exp(-8.5 * dt);
      this.camVx *= decay;
      this.camVy *= decay;
    }
    const camLerp = 1 - Math.exp(-(this.autoFit ? 5.4 : 12) * dt);
    this.camX += (this.targetCamX - this.camX) * camLerp;
    this.camY += (this.targetCamY - this.camY) * camLerp;
    this.camZoom += (this.targetZoom - this.camZoom) * camLerp;
    this.shake = Math.max(0, this.shake - dt * 2.6);

    if (this.pointerInside) {
      const [wx, wy] = this.screenToWorld(this.pointerScreenX, this.pointerScreenY);
      this.pointerWorldX = wx;
      this.pointerWorldY = wy;
    }

    // Update visible node springs
    for (const def of this.visibleNodes) {
      const a = this.nodeAnims.get(def.id);
      if (!a) continue;

      if (a.revealDelay > 0) {
        a.revealDelay -= dt;
        if (a.revealDelay <= 0) {
          a.vReveal = 4.2;
          a.sx = 0.65;
          a.sy = 1.28;
          const pal = BRANCH_PALETTES[def.branch];
          this.spawnBurst(def.x, def.y, 7, [pal.hi, GOLD_FRAME.spec], false);
        }
      } else if (a.reveal < 0.999 || Math.abs(a.vReveal) > 0.001) {
        [a.reveal, a.vReveal] = stepSpring(a.reveal, a.vReveal, 1, 240, 14, dt);
      } else {
        a.reveal = 1;
      }

      const rank = this.ranks[def.id] ?? 0;
      const cost = getNodeCost(def, this.ranks);
      const affordable = a.reveal > 0.5 && cost !== null && this.money + 1e-6 >= cost;
      const maxed = cost === null;

      if (affordable && !a.wasAffordable && def.id !== 'root') {
        a.vsx += 2.6;
        a.vsy += 2.6;
        a.sheen = 0;
        if (this.particles.length < 180) {
          this.spawnBurst(def.x, def.y, 5, [GOLD_FRAME.spec, GOLD_FRAME.hi], false);
        }
        sound.affordable();
      }
      a.wasAffordable = affordable;
      a.affordGlow += ((affordable ? 1 : 0) - a.affordGlow) * (1 - Math.exp(-9 * dt));

      const isHovered = this.hoveredId === def.id || this.externalHoverId === def.id;
      const isPressed = this.pressedId === def.id;
      const baseScale =
        isPressed
          ? 0.96
          : isHovered
            ? 1.08
            : rank === 0 && !affordable && def.id !== 'root'
              ? 0.92
              : 1.0;

      const breathAmp =
        def.id === 'root' && rank === 0 ? 0.032 : affordable ? 0.02 : rank > 0 ? 0.009 : 0;
      const breath = Math.sin(this.elapsed * 2.6 + a.bobPhase) * breathAmp;

      [a.sx, a.vsx] = stepSpring(a.sx, a.vsx, baseScale + breath, 290, 13.5, dt);
      [a.sy, a.vsy] = stepSpring(a.sy, a.vsy, baseScale - breath * 0.6, 290, 13.5, dt);

      const pressTarget = isPressed ? 0.92 : isHovered ? -0.32 : 0;
      [a.press, a.vPress] = stepSpring(a.press, a.vPress, pressTarget, 380, 19, dt);
      a.press = Math.max(-0.36, Math.min(0.96, a.press));

      let magX = 0;
      let magY = 0;
      if (isHovered && this.pointerInside) {
        magX = Math.max(-3.5, Math.min(3.5, (this.pointerWorldX - def.x) * 0.06));
        magY = Math.max(-3.5, Math.min(3.5, (this.pointerWorldY - def.y) * 0.06));
      }
      [a.ox, a.vox] = stepSpring(a.ox, a.vox, magX, 170, 11, dt);
      [a.oy, a.voy] = stepSpring(a.oy, a.voy, magY, 170, 11, dt);

      let shakeX = 0;
      if (a.shakeTime > 0) {
        a.shakeTime = Math.max(0, a.shakeTime - dt);
        shakeX = Math.sin(a.shakeTime * 58) * 6 * (a.shakeTime / 0.28);
      }

      const bobAmp = def.id === 'root' && rank === 0 ? 4.0 : affordable ? 2.4 : rank > 0 ? 1.4 : 0.35;
      const bobY = Math.sin(this.elapsed * 2.1 + a.bobPhase) * bobAmp;
      a.wx = def.x + a.ox + shakeX;
      a.wy = def.y + a.oy + bobY;

      a.flash = Math.max(0, a.flash - dt * 4.4);

      if (a.sheen >= 0) {
        a.sheen += dt * 1.9;
        if (a.sheen > 1.25) {
          a.sheen = -1;
          a.sheenCooldown = def.id === 'root' && rank === 0 ? 2.2 : 3.6 + Math.random() * 4.4;
        }
      } else if (affordable || maxed || def.id === 'root') {
        a.sheenCooldown -= dt;
        if (a.sheenCooldown <= 0) a.sheen = 0;
      }

      for (const fl of a.flora) {
        const want = rank > 0 ? 1 : 0;
        if (want !== fl.scale || Math.abs(fl.vScale) > 0.001) {
          [fl.scale, fl.vScale] = stepSpring(fl.scale, fl.vScale, want, 160, 10, dt);
        }
      }
    }

    // Update edges
    for (const ea of this.edgeAnims.values()) {
      if (ea.growDelay > 0) {
        ea.growDelay -= dt;
      } else if (ea.grow < 1) {
        ea.grow = Math.min(1, ea.grow + dt * 3.4);
      }
      const toOwned = (this.ranks[ea.toDef.id] ?? 0) > 0;
      ea.lit += ((toOwned ? 1 : 0) - ea.lit) * (1 - Math.exp(-7 * dt));
      const cost = getNodeCost(ea.toDef, this.ranks);
      const chargeTarget = toOwned ? 1 : cost && cost > 0 ? Math.min(1, this.money / cost) : 1;
      ea.charge += (chargeTarget - ea.charge) * (1 - Math.exp(-8 * dt));
      [ea.pluck, ea.vPluck] = stepSpring(ea.pluck, ea.vPluck, 0, 260, 9.5, dt);
    }

    // Update pulses
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      const p = this.pulses[i];
      if (!p) continue;
      p.t += p.dir * p.speed * dt;
      if (p.t < 0 || p.t > 1) this.pulses.splice(i, 1);
    }

    // Update drifting bonus coins
    for (let i = this.driftCoins.length - 1; i >= 0; i--) {
      const c = this.driftCoins[i];
      if (!c) continue;
      c.age += dt;
      if (c.age >= c.maxAge) {
        this.driftCoins.splice(i, 1);
        continue;
      }
      const targetScale = c.age > c.maxAge - 1.0 ? Math.max(0, c.maxAge - c.age) : 1;
      [c.scale, c.vScale] = stepSpring(c.scale, c.vScale, targetScale, 200, 12, dt);
      c.vx += Math.cos(this.elapsed * 1.4 + c.phase) * 8 * dt;
      c.vy += Math.sin(this.elapsed * 1.8 + c.phase) * 8 * dt;
      c.vx *= Math.exp(-0.7 * dt);
      c.vy *= Math.exp(-0.7 * dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;

      c.sparkTimer -= dt;
      if (c.sparkTimer <= 0 && this.particles.length < 180) {
        c.sparkTimer = 0.16;
        this.particles.push({
          x: c.x + (Math.random() - 0.5) * 14,
          y: c.y + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 14,
          vy: 10 + Math.random() * 14,
          gravity: 0,
          life: 0,
          maxLife: 0.45,
          size: ART_PX,
          color: Math.random() < 0.5 ? GOLD_FRAME.spec : '#ffc7da',
          kind: 'pixel',
          phase: 0,
        });
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      if (!p) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy += p.gravity * dt;
      p.vx *= Math.exp(-1.8 * dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    // Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const s = this.shockwaves[i];
      if (!s) continue;
      s.life += dt;
      if (s.life >= s.maxLife) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const eased = 1 - Math.pow(1 - s.life / s.maxLife, 3);
      s.radius = 18 + (s.maxRadius - 18) * eased;
    }

    // Update floating texts
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      if (!f) continue;
      f.life += dt;
      if (f.life >= f.maxLife) {
        this.floats.splice(i, 1);
        continue;
      }
      f.vy *= Math.exp(-3.4 * dt);
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.pop = Math.min(1, f.life / 0.12);
    }

    // Update dust
    for (const d of this.dust) {
      d.x += (d.vx + Math.sin(this.elapsed * 0.7 + d.phase) * 5) * dt;
      d.y += d.vy * dt;
      if (d.y < -620) d.y = 620;
      if (d.x < -820) d.x = 820;
      if (d.x > 820) d.x = -820;
    }

    this.saveTimer += dt;
    if (this.saveTimer >= 5) {
      this.saveTimer = 0;
      this.persist();
    }

    this.hudTimer += dt;
    if (this.hudTimer >= 0.06) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private getHandAngle(index: number, total: number): number {
    const corners = [Math.PI * 0.75, Math.PI * 0.25, -Math.PI * 0.75, -Math.PI * 0.25];
    if (total <= 4) return corners[index % 4] ?? 0;
    return (Math.PI * 2 * index) / total;
  }

  // -------------------------------------------------------------------------
  // Rendering (frustum-culled for silky 60 FPS even on deep endless rings!)
  // -------------------------------------------------------------------------

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);
    ctx.imageSmoothingEnabled = false;

    const shakeMag = this.shake * this.shake * 10;
    const sx = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const sy = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    // World bounds for frustum culling
    const pad = 160;
    const minWX = this.camX - this.vw / (2 * this.camZoom) - pad;
    const maxWX = this.camX + this.vw / (2 * this.camZoom) + pad;
    const minWY = this.camY - this.vh / (2 * this.camZoom) - pad;
    const maxWY = this.camY + this.vh / (2 * this.camZoom) + pad;

    ctx.save();
    ctx.translate(this.vw / 2 + sx, this.vh / 2 + sy);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // 1. Infinite seamless mossy-slate flagstones
    this.renderFlagstones(ctx);

    // 2. Origin sanctuary compass dais
    const med = this.textures.medallion;
    const medSize = med.width * ART_PX;
    if (minWX < medSize && maxWX > -medSize && minWY < medSize && maxWY > -medSize) {
      ctx.globalAlpha = 0.88 + 0.12 * this.rootAwaken;
      ctx.drawImage(med, -medSize / 2, -medSize / 2 + 4, medSize, medSize);
      ctx.globalAlpha = 1;
    }

    // 3. Soft Bayer-dithered pixel glows
    this.renderGlows(ctx, minWX, maxWX, minWY, maxWY);

    // 4. Dotted endless continuation trails hinting outward past unbought frontier nodes
    if (this.stats.started) {
      this.renderHorizonStubs(ctx, minWX, maxWX, minWY, maxWY);
    }

    // 5. Sprouting flora around owned nodes
    this.renderFlora(ctx, minWX, maxWX, minWY, maxWY);

    // 6. Living pixel-art conduits
    this.renderEdges(ctx, minWX, maxWX, minWY, maxWY);

    // 7. Flowing conduit energy pulses
    this.renderPulses(ctx);

    // 8. Pixel shockwave rings
    this.renderShockwaves(ctx);

    // 9. Root '$' heartbeat gauge ring
    if (this.stats.started) {
      this.renderRootTickRing(ctx);
    }

    // 10. Skill tree nodes
    for (const def of this.visibleNodes) {
      if (def.x < minWX || def.x > maxWX || def.y < minWY || def.y > maxWY) continue;
      this.renderNode(ctx, def);
    }

    // 11. Orbiting helper hands
    if (this.stats.autoHands > 0) {
      this.renderAutoHands(ctx);
    }

    // 12. Drifting clickable bonus coins
    this.renderDriftCoins(ctx);

    // 13. Particles
    this.renderParticles(ctx);

    // 14. Floating bitmap popups
    this.renderFloats(ctx);

    ctx.restore();

    // 15. Parallax ambient firefly motes
    this.renderDust(ctx);

    // 16. Cozy edge vignette
    this.renderVignette(ctx);

    ctx.restore();
  }

  private renderFlagstones(ctx: CanvasRenderingContext2D): void {
    const tile = this.textures.flagstone;
    const tileWorld = tile.width * ART_PX;
    const halfW = this.vw / (2 * this.camZoom) + tileWorld;
    const halfH = this.vh / (2 * this.camZoom) + tileWorld;
    const startX = Math.floor((this.camX - halfW) / tileWorld) * tileWorld;
    const endX = this.camX + halfW;
    const startY = Math.floor((this.camY - halfH) / tileWorld) * tileWorld;
    const endY = this.camY + halfH;

    for (let y = startY; y < endY; y += tileWorld) {
      for (let x = startX; x < endX; x += tileWorld) {
        ctx.drawImage(tile, x, y, tileWorld + 0.5, tileWorld + 0.5);
      }
    }
  }

  private renderGlows(
    ctx: CanvasRenderingContext2D,
    minWX: number,
    maxWX: number,
    minWY: number,
    maxWY: number
  ): void {
    if (minWX < 240 && maxWX > -240 && minWY < 240 && maxWY > -240) {
      const warm = this.textures.warmGlow;
      const warmSize = (this.stats.started ? 410 : 390) + Math.sin(this.elapsed * 1.8) * 14;
      ctx.globalAlpha = this.stats.started ? 0.68 : 0.94;
      ctx.drawImage(warm, -warmSize / 2, -warmSize / 2, warmSize, warmSize);
    }

    for (const def of this.visibleNodes) {
      if (def.x < minWX || def.x > maxWX || def.y < minWY || def.y > maxWY) continue;
      const a = this.nodeAnims.get(def.id);
      if (!a || a.reveal <= 0.05) continue;
      const rank = this.ranks[def.id] ?? 0;
      const glow = this.textures.glows[def.branch];

      if (rank > 0) {
        const pulse = 1 + Math.sin(this.elapsed * 2.4 + a.bobPhase) * 0.06;
        const size = (def.id === 'root' ? 250 : 196) * pulse * a.reveal;
        ctx.globalAlpha = (isNodeMaxed(def, this.ranks) ? 0.88 : 0.68) * Math.min(1, a.reveal);
        ctx.drawImage(glow, a.wx - size / 2, a.wy - size / 2, size, size);
      } else if (a.affordGlow > 0.05) {
        const pulse = 1 + Math.sin(this.elapsed * 3.8 + a.bobPhase) * 0.08;
        const size = (def.id === 'root' ? 250 : 170) * pulse * a.reveal;
        ctx.globalAlpha = a.affordGlow * (def.id === 'root' ? 0.94 : 0.72);
        ctx.drawImage(this.textures.glows.gold, a.wx - size / 2, a.wy - size / 2, size, size);
      }
    }
    ctx.globalAlpha = 1;
  }

  /** Faint dotted pixel trails radiating off unbought frontier nodes so the tree visually extends into infinity. */
  private renderHorizonStubs(
    ctx: CanvasRenderingContext2D,
    minWX: number,
    maxWX: number,
    minWY: number,
    maxWY: number
  ): void {
    const P = ART_PX;
    for (const def of this.visibleNodes) {
      if (def.id === 'root' || (this.ranks[def.id] ?? 0) > 0) continue;
      if (def.x < minWX || def.x > maxWX || def.y < minWY || def.y > maxWY) continue;
      const a = this.nodeAnims.get(def.id);
      if (!a || a.reveal < 0.7) continue;

      const pal = BRANCH_PALETTES[def.branch];
      const targets = getHorizonStubTargets(def);
      for (const tgt of targets) {
        const dx = tgt.x - a.wx;
        const dy = tgt.y - a.wy;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        for (let i = 0; i < 4; i++) {
          const d = 54 + i * 18;
          const gx = Math.round((a.wx + ux * d) / P) * P;
          const gy = Math.round((a.wy + uy * d) / P) * P;
          const dot = i < 2 ? P * 1.6 : P;
          ctx.globalAlpha = (0.44 - i * 0.09) * a.reveal;
          ctx.fillStyle = pal.mid;
          ctx.fillRect(gx - dot * 0.5, gy - dot * 0.5, dot, dot);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderFlora(
    ctx: CanvasRenderingContext2D,
    minWX: number,
    maxWX: number,
    minWY: number,
    maxWY: number
  ): void {
    for (const def of this.visibleNodes) {
      if (def.x < minWX || def.x > maxWX || def.y < minWY || def.y > maxWY) continue;
      const a = this.nodeAnims.get(def.id);
      if (!a) continue;
      for (const fl of a.flora) {
        if (fl.scale <= 0.04) continue;
        const img = this.sprites.flora[fl.variant];
        if (!img) continue;
        const w = img.width * ART_PX * fl.scale;
        const h = img.height * ART_PX * fl.scale;
        const sway = Math.sin(this.elapsed * 2.0 + fl.phase) * 1.5;
        ctx.save();
        ctx.translate(def.x + fl.dx + sway, def.y + fl.dy);
        if (fl.flip) ctx.scale(-1, 1);
        ctx.drawImage(img, -w / 2, -h, w, h);
        ctx.restore();
      }
    }
  }

  private sampleEdgePoint(ea: EdgeAnim, t: number): [number, number] {
    const a = this.nodeAnims.get(ea.fromDef.id);
    const b = this.nodeAnims.get(ea.toDef.id);
    const x0 = a ? a.wx : ea.fromDef.x;
    const y0 = a ? a.wy : ea.fromDef.y;
    const x2 = b ? b.wx : ea.toDef.x;
    const y2 = b ? b.wy : ea.toDef.y;

    const dx = x2 - x0;
    const dy = y2 - y0;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const sway = Math.sin(this.elapsed * 1.7 + x0 * 0.01 + y2 * 0.01) * 1.6;
    const bend = ea.pluck + sway;
    const cx = (x0 + x2) / 2 + nx * bend;
    const cy = (y0 + y2) / 2 + ny * bend;

    const mt = 1 - t;
    return [
      mt * mt * x0 + 2 * mt * t * cx + t * t * x2,
      mt * mt * y0 + 2 * mt * t * cy + t * t * y2,
    ];
  }

  private renderEdges(
    ctx: CanvasRenderingContext2D,
    minWX: number,
    maxWX: number,
    minWY: number,
    maxWY: number
  ): void {
    const P = ART_PX;
    for (const ea of this.edgeAnims.values()) {
      if (ea.grow <= 0.01) continue;
      if (
        (ea.fromDef.x < minWX && ea.toDef.x < minWX) ||
        (ea.fromDef.x > maxWX && ea.toDef.x > maxWX) ||
        (ea.fromDef.y < minWY && ea.toDef.y < minWY) ||
        (ea.fromDef.y > maxWY && ea.toDef.y > maxWY)
      ) {
        continue;
      }

      const a = this.nodeAnims.get(ea.fromDef.id);
      const b = this.nodeAnims.get(ea.toDef.id);
      const approxLen = Math.hypot(
        (b ? b.wx : ea.toDef.x) - (a ? a.wx : ea.fromDef.x),
        (b ? b.wy : ea.toDef.y) - (a ? a.wy : ea.fromDef.y)
      );
      const easedGrow = 1 - Math.pow(1 - ea.grow, 3);
      const steps = Math.max(4, Math.ceil((approxLen * easedGrow) / (P * 1.5)));

      const pts: { x: number; y: number; t: number }[] = [];
      let prevX = NaN;
      let prevY = NaN;
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * easedGrow;
        const [rx, ry] = this.sampleEdgePoint(ea, t);
        const gx = Math.round(rx / P) * P;
        const gy = Math.round(ry / P) * P;
        if (gx === prevX && gy === prevY) continue;
        prevX = gx;
        prevY = gy;
        pts.push({ x: gx, y: gy, t });
      }

      const pal = BRANCH_PALETTES[ea.toDef.branch];
      const isLit = ea.lit > 0.35;
      const isMaxed = isNodeMaxed(ea.toDef, this.ranks) && isNodeMaxed(ea.fromDef, this.ranks);

      ctx.fillStyle = INK;
      const outer = P * 4;
      const halfO = P * 2;
      for (const pt of pts) {
        ctx.fillRect(pt.x - halfO, pt.y - halfO, outer, outer + P * 0.6);
      }

      const core = P * 2;
      const halfC = P;
      const bodyLit = isMaxed ? GOLD_FRAME.mid : pal.low;
      const bodyHi = isMaxed ? GOLD_FRAME.hi : pal.mid;
      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        if (!pt) continue;
        if (isLit) {
          ctx.fillStyle = bodyLit;
        } else if (pt.t <= ea.charge && ea.charge > 0.02) {
          ctx.fillStyle = ea.charge >= 0.995 ? '#d49a2a' : '#4e636e';
        } else {
          ctx.fillStyle = '#25343d';
        }
        ctx.fillRect(pt.x - halfC, pt.y - halfC, core, core);
      }

      for (let i = 0; i < pts.length; i++) {
        const pt = pts[i];
        if (!pt) continue;
        if (isLit) {
          const wave = Math.sin(this.elapsed * 3.2 - pt.t * 8);
          ctx.fillStyle = wave > 0.72 ? (isMaxed ? GOLD_FRAME.spec : pal.hi) : bodyHi;
          ctx.fillRect(pt.x - halfC, pt.y - halfC, P, P);
        } else if (ea.charge >= 0.995) {
          ctx.fillStyle = '#ffe680';
          ctx.fillRect(pt.x - halfC, pt.y - halfC, P, P);
        } else if (pt.t <= ea.charge && ea.charge > 0.04 && i % 2 === 0) {
          ctx.fillStyle = '#92a8b2';
          ctx.fillRect(pt.x - halfC, pt.y - halfC, P, P);
        }
      }

      if (ea.grow < 0.99 && pts.length > 0) {
        const tip = pts[pts.length - 1];
        if (!tip) continue;
        ctx.fillStyle = pal.hi;
        ctx.fillRect(tip.x - P * 1.5, tip.y - P * 1.5, P * 3, P * 3);
        ctx.fillStyle = '#fffdf2';
        ctx.fillRect(tip.x - P * 0.5, tip.y - P * 0.5, P, P);
      }
    }
  }

  private renderPulses(ctx: CanvasRenderingContext2D): void {
    const P = ART_PX;
    for (const p of this.pulses) {
      const ea = this.edgeAnims.get(p.edgeId);
      if (!ea) continue;
      for (let k = 2; k >= 0; k--) {
        const tt = p.t - p.dir * k * 0.045;
        if (tt < 0 || tt > 1) continue;
        const [rx, ry] = this.sampleEdgePoint(ea, tt);
        const gx = Math.round(rx / P) * P;
        const gy = Math.round(ry / P) * P;
        if (k === 0) {
          const s = Math.round(P * p.size * 1.5);
          ctx.fillStyle = p.color;
          ctx.fillRect(gx - s / 2, gy - s / 2, s, s);
          ctx.fillStyle = p.hi;
          ctx.fillRect(gx - P / 2, gy - P / 2, P, P);
        } else {
          ctx.globalAlpha = k === 1 ? 0.65 : 0.3;
          ctx.fillStyle = p.color;
          ctx.fillRect(gx - P / 2, gy - P / 2, P, P);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  private renderShockwaves(ctx: CanvasRenderingContext2D): void {
    const P = ART_PX;
    for (const s of this.shockwaves) {
      const alpha = 1 - s.life / s.maxLife;
      ctx.globalAlpha = alpha * alpha * 0.9;
      ctx.fillStyle = s.color;
      const r = Math.max(1, Math.round(s.radius / P));
      const cx = Math.round(s.x / P) * P;
      const cy = Math.round(s.y / P) * P;
      const sz = P * s.thickness;
      let x = r;
      let y = 0;
      let err = 1 - x;
      while (x >= y) {
        const px = x * P;
        const py = y * P;
        ctx.fillRect(cx + px, cy + py, sz, sz);
        ctx.fillRect(cx + py, cy + px, sz, sz);
        ctx.fillRect(cx - py, cy + px, sz, sz);
        ctx.fillRect(cx - px, cy + py, sz, sz);
        ctx.fillRect(cx - px, cy - py, sz, sz);
        ctx.fillRect(cx - py, cy - px, sz, sz);
        ctx.fillRect(cx + py, cy - px, sz, sz);
        ctx.fillRect(cx + px, cy - py, sz, sz);
        y++;
        if (err < 0) err += 2 * y + 1;
        else {
          x--;
          err += 2 * (y - x + 1);
        }
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderRootTickRing(ctx: CanvasRenderingContext2D): void {
    const root = this.nodeAnims.get('root');
    if (!root) return;
    const P = ART_PX;
    const halfX = 20;
    const topY = -20;
    const botY = 25;
    const w = halfX * 2;
    const h = botY - topY;
    const total = (w + h) * 2;
    const filled = Math.floor(Math.min(1, this.tickProgress) * total);

    for (let i = 0; i < total; i += 2) {
      let ax = 0;
      let ay = 0;
      if (i < w) {
        ax = -halfX + i;
        ay = topY;
      } else if (i < w + h) {
        ax = halfX;
        ay = topY + (i - w);
      } else if (i < w * 2 + h) {
        ax = halfX - (i - w - h);
        ay = botY;
      } else {
        ax = -halfX;
        ay = botY - (i - w * 2 - h);
      }
      const shifted = (i - halfX + total) % total;
      if (Math.abs(ax) >= halfX - 1 && (ay <= topY + 1 || ay >= botY - 1)) continue;
      ctx.fillStyle = shifted < filled ? GOLD_FRAME.hi : 'rgba(14, 18, 24, 0.45)';
      ctx.fillRect(root.wx + ax * P - P * 0.5, root.wy + ay * P - P * 0.5, P, P);
    }
  }

  private renderNode(ctx: CanvasRenderingContext2D, def: SkillNodeDef): void {
    const a = this.nodeAnims.get(def.id);
    if (!a || a.reveal <= 0.02) return;

    const isRoot = def.id === 'root';
    const rank = this.ranks[def.id] ?? 0;
    const maxRank = def.costs.length;
    const cost = getNodeCost(def, this.ranks);
    const maxed = cost === null;
    const affordable = cost !== null && this.money + 1e-6 >= cost;
    const isHovered = this.hoveredId === def.id;

    let state: FrameState = 'locked';
    if (maxed) state = 'maxed';
    else if (rank > 0 && affordable) state = 'ownedAffordable';
    else if (rank > 0) state = 'owned';
    else if (affordable) state = 'affordable';

    const frame = this.textures.getFrame(isRoot, def.branch, state);
    const P = ART_PX;
    const capW = frame.capSize * P;
    const bevelH = frame.bevel * P;
    const rev = Math.max(0.01, a.reveal);

    ctx.save();
    ctx.translate(a.wx, a.wy);
    ctx.scale(a.sx * rev, a.sy * rev);

    // 1. Floor drop shadow
    const shW = frame.shadow.width * P;
    const shOffset = bevelH + P * 2 - Math.max(0, a.press) * P * 0.5;
    ctx.drawImage(frame.shadow, -shW / 2, -capW / 2 + shOffset, shW, shW);

    // 2. Grounded 3D base skirt
    ctx.drawImage(frame.base, -capW / 2, -capW / 2, capW, frame.base.height * P);

    // 3. Tactile moving top cap
    const capShiftY = a.press * (bevelH - P * 0.8);
    const capTop = -capW / 2 + capShiftY;
    ctx.drawImage(frame.cap, -capW / 2, capTop, capW, capW);

    // 4. Crisp hover / external-highlight / opening-CTA brackets
    const isExtHovered = this.externalHoverId === def.id;
    if (isHovered || isExtHovered || (isRoot && rank === 0)) {
      const pulse = isHovered || isExtHovered ? 1 : 0.45 + 0.35 * Math.sin(this.elapsed * 4.2);
      ctx.globalAlpha = pulse;
      ctx.fillStyle = affordable || maxed || isRoot ? GOLD_FRAME.spec : CREAM;
      const pad = isHovered ? 2.0 : 2.6 + Math.sin(this.elapsed * 3.5) * 0.7;
      const b = capW / 2 + P * pad;
      const top = capTop - P * pad;
      const bot = capW / 2 + bevelH + P * (pad - 1);
      const len = P * 2.5;
      ctx.fillRect(-b, top, len, P);
      ctx.fillRect(-b, top, P, len);
      ctx.fillRect(b - len, top, len, P);
      ctx.fillRect(b - P, top, P, len);
      ctx.fillRect(-b, bot, len, P);
      ctx.fillRect(-b, bot - len + P, P, len);
      ctx.fillRect(b - len, bot, len, P);
      ctx.fillRect(b - P, bot - len + P, P, len);
      ctx.globalAlpha = 1;
    }

    // 4b. Gold corner studs certify maxed branch nodes while keeping branch color identity
    if (maxed && !isRoot) {
      const s = frame.capSize;
      const o = 3;
      const studs: [number, number][] = [
        [o, o],
        [s - 1 - o, o],
        [o, s - 1 - o],
        [s - 1 - o, s - 1 - o],
      ];
      for (const [sx, sy] of studs) {
        ctx.fillStyle = GOLD_FRAME.mid;
        ctx.fillRect(-capW / 2 + sx * P, capTop + sy * P, P, P);
        ctx.fillStyle = GOLD_FRAME.spec;
        ctx.fillRect(-capW / 2 + sx * P, capTop + sy * P, P, P * 0.66);
      }
    }

    // 5. Crisp handcrafted 16x16 / 20x20 pixel-art icon with 1px drop shadow
    const spriteSet = this.sprites.nodes[def.archetype];
    let iconCanvas: HTMLCanvasElement;
    let shadowCanvas: HTMLCanvasElement | null = null;
    if (rank === 0 && !affordable && !isRoot) {
      iconCanvas = spriteSet.muted;
    } else {
      const frames = spriteSet.normal;
      let fi = 0;
      if (frames.length > 1 && (rank > 0 || affordable || isRoot)) {
        const fps =
          def.archetype === 'clock'
            ? Math.min(8, Math.max(1.2, this.stats.visualTickRate * 1.2))
            : def.archetype === 'gear'
              ? 3.2
              : def.archetype === 'firefly'
                ? 4.6
                : def.archetype === 'surge' || def.archetype === 'tap' || def.archetype === 'hand'
                  ? 3.0
                  : 1.8;
        fi = Math.floor(this.elapsed * fps + a.bobPhase) % frames.length;
      }
      iconCanvas = frames[fi] ?? spriteSet.muted;
      shadowCanvas = spriteSet.shadow[fi] ?? null;
    }

    // Exact integer art-pixel lock inside the node cap (eliminates sub-pixel misalignment!)
    const iconW = iconCanvas.width * P;
    const iconH = iconCanvas.height * P;
    const iconX = -Math.floor(iconCanvas.width / 2) * P;
    const iconY = capTop + Math.floor((frame.capSize - iconCanvas.height) / 2) * P;
    if (shadowCanvas) {
      ctx.drawImage(shadowCanvas, iconX, iconY + P, iconW, iconH);
    }
    ctx.drawImage(iconCanvas, iconX, iconY, iconW, iconH);

    // 6. Sweeping pixel sheen
    if (a.sheen >= 0 && a.sheen <= 1) {
      const inner = frame.capSize - 6;
      const sweep = a.sheen * (inner * 2 + 4) - 2;
      ctx.fillStyle = 'rgba(255, 252, 230, 0.28)';
      for (let py = 0; py < inner; py += 1) {
        const px = Math.round(sweep - py);
        if (px >= 0 && px < inner - 1) {
          ctx.fillRect(-capW / 2 + (3 + px) * P, capTop + (3 + py) * P, P * 2, P);
        }
      }
    }

    // 7. Purchase hit-flash
    if (a.flash > 0.02) {
      ctx.globalAlpha = Math.min(0.88, a.flash);
      ctx.drawImage(frame.flashCap, -capW / 2, capTop, capW, capW);
      ctx.globalAlpha = 1;
    }

    // 8. Clean rank pips along top rim for owned multi-rank nodes
    if (maxRank > 1 && rank > 0) {
      const pipW = P * 2;
      const pipH = P * 1.5;
      const gap = P;
      const totalW = maxRank * pipW + (maxRank - 1) * gap;
      const px0 = -totalW / 2;
      const py0 = capTop - P * 1.2;
      ctx.fillStyle = INK;
      ctx.fillRect(px0 - P * 0.7, py0 - P * 0.7, totalW + P * 1.4, pipH + P * 1.4);
      const pal = BRANCH_PALETTES[def.branch];
      for (let i = 0; i < maxRank; i++) {
        ctx.fillStyle = i < rank ? (maxed ? GOLD_FRAME.hi : pal.hi) : '#28353d';
        ctx.fillRect(px0 + i * (pipW + gap), py0, pipW, pipH);
      }
    }

    // 9. Surge 5-tick charge dots beside owned Power Surge nodes
    if (def.archetype === 'surge' && rank > 0) {
      const pip = P * 1.2;
      const gap = P * 0.8;
      const totalH = 5 * pip + 4 * gap;
      const sx0 = capW / 2 + P * 0.8;
      const sy0 = capTop + (capW - totalH) / 2;
      ctx.fillStyle = INK;
      ctx.fillRect(sx0 - 2, sy0 - 2, pip + 4, totalH + 4);
      for (let i = 0; i < 5; i++) {
        const lit = 4 - i < this.surgeCharge;
        ctx.fillStyle = lit ? (this.surgeCharge === 4 ? '#fff6b8' : '#ff9d2e') : '#2a333b';
        ctx.fillRect(sx0, sy0 + i * (pip + gap), pip, pip);
      }
    }

    // 10. Crisp pixel-art cost pill below node
    if (!maxed && cost !== null) {
      const label = formatCost(cost);
      const isFree = cost === 0;
      const zoomBoost = !isFree && this.camZoom < 0.78 ? Math.min(1.36, 0.78 / this.camZoom) : 1;
      const txtScale = (isFree ? 1.85 : 1.55) * zoomBoost;
      const txtColor = isFree ? '#0f2416' : affordable ? '#1c1104' : '#d6e0dd';
      const txtStyle = isFree || affordable ? 'deboss' : 'shadow';
      const txtAccent = isFree ? '#b8ffc9' : affordable ? '#fff5bd' : INK;
      const txtImg = getBitmapTextCanvas(label, txtColor, txtStyle, txtAccent);
      const tw = txtImg.width * txtScale;
      const th = txtImg.height * txtScale;
      const padX = isFree ? 9 : 6.5;
      const padY = isFree ? 3.5 : 2.8;
      const bw = Math.ceil((tw + padX * 2) / 2) * 2;
      const bh = Math.ceil((th + padY * 2) / 2) * 2;
      const bx = -bw / 2;
      const by = capW / 2 + bevelH + (isFree ? 7 : 2);

      ctx.fillStyle = INK;
      ctx.fillRect(bx - 2, by, bw + 4, bh);
      ctx.fillRect(bx, by - 2, bw, bh + 4);

      if (isFree) {
        ctx.fillStyle = '#63eb8a';
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = '#b8ffc9';
        ctx.fillRect(bx, by, bw, 2.5);
        ctx.fillStyle = '#23ab59';
        ctx.fillRect(bx, by + bh - 2.5, bw, 2.5);
      } else if (affordable) {
        ctx.fillStyle = GOLD_FRAME.hi;
        ctx.fillRect(bx, by, bw, bh);
        ctx.fillStyle = GOLD_FRAME.spec;
        ctx.fillRect(bx, by, bw, 2);
        ctx.fillStyle = GOLD_FRAME.mid;
        ctx.fillRect(bx, by + bh - 2, bw, 2);
      } else {
        ctx.fillStyle = '#1b242c';
        ctx.fillRect(bx, by, bw, bh);
        const ratio = Math.max(0, Math.min(1, this.money / cost));
        if (ratio > 0.01) {
          const fw = Math.max(2, Math.round((bw * ratio) / 2) * 2);
          ctx.fillStyle = '#2d454a';
          ctx.fillRect(bx, by, fw, bh);
          ctx.fillStyle = BRANCH_PALETTES[def.branch].mid;
          ctx.fillRect(bx, by + bh - 2.5, fw, 2.5);
        }
        ctx.fillStyle = '#364852';
        ctx.fillRect(bx, by, bw, 1.5);
      }

      ctx.drawImage(txtImg, -tw / 2, by + (bh - th) / 2 + 0.5, tw, th);
    }

    ctx.restore();
  }

  private renderAutoHands(ctx: CanvasRenderingContext2D): void {
    const root = this.nodeAnims.get('root');
    if (!root) return;
    const hand = this.sprites.tinyHand;
    const count = this.stats.autoHands;
    const P = ART_PX;
    const w = hand.width * P;
    const h = hand.height * P;

    for (let i = 0; i < count; i++) {
      const ang = this.getHandAngle(i, count);
      const lunge = Math.sin((this.autoLunge[i] ?? 0) * Math.PI);
      const idle = Math.sin(this.elapsed * 3.8 + i * 1.7) * 3;
      const dist = 84 + idle - lunge * 22;
      const hx = root.wx + Math.cos(ang) * dist;
      const hy = root.wy + Math.sin(ang) * dist;

      const flipX = Math.cos(ang) < 0 ? -1 : 1;
      const flipY = Math.sin(ang) < 0 ? -1 : 1;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.scale(flipX, flipY);
      ctx.drawImage(hand, 0, 0, w, h);
      ctx.restore();
    }
  }

  private renderDriftCoins(ctx: CanvasRenderingContext2D): void {
    const P = ART_PX;
    for (const c of this.driftCoins) {
      if (c.scale <= 0.05) continue;
      const bob = Math.sin(this.elapsed * 4.2 + c.phase) * 4;
      const cy = c.y + bob;
      const glowSize = 78 * c.scale;
      ctx.globalAlpha = 0.78;
      ctx.drawImage(this.textures.glows.gold, c.x - glowSize / 2, cy - glowSize / 2, glowSize, glowSize);
      ctx.globalAlpha = 1;

      const fi = Math.floor(this.elapsed * 7.5 + c.phase) % this.sprites.spinCoin.length;
      const img = this.sprites.spinCoin[fi];
      if (!img) continue;
      const w = img.width * P * c.scale;
      const h = img.height * P * c.scale;
      ctx.drawImage(img, c.x - w / 2, cy - h / 2, w, h);
    }
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = t < 0.65 ? 1 : 1 - (t - 0.65) / 0.35;
      ctx.globalAlpha = Math.max(0, alpha);

      if (p.kind === 'coin') {
        const fi = Math.floor(this.elapsed * 14 + p.phase) % this.sprites.spinCoin.length;
        const img = this.sprites.spinCoin[fi];
        if (!img) continue;
        const s = 18 * (1 - t * 0.25);
        ctx.drawImage(img, p.x - s / 2, p.y - s / 2, s, s);
      } else if (p.kind === 'spark') {
        const s = p.size;
        const arm = t < 0.5 ? s * 2 : s;
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - arm, p.y - s / 2, arm * 2, s);
        ctx.fillRect(p.x - s / 2, p.y - arm, s, arm * 2);
        ctx.fillStyle = '#fffdf5';
        ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
      } else {
        const s = p.size * (t > 0.7 ? 0.6 : 1);
        ctx.fillStyle = p.color;
        ctx.fillRect(Math.round(p.x), Math.round(p.y), s, s);
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderFloats(ctx: CanvasRenderingContext2D): void {
    for (const f of this.floats) {
      const t = f.life / f.maxLife;
      const alpha = t < 0.62 ? 1 : 1 - (t - 0.62) / 0.38;
      const popScale = f.pop < 1 ? 0.6 + Math.sin(f.pop * Math.PI * 0.75) * 0.55 : 1;
      ctx.globalAlpha = Math.max(0, alpha);
      drawBitmapText(ctx, f.text, f.x, f.y, f.scale * 0.78 * popScale, f.color, 'outline', 'center');
    }
    ctx.globalAlpha = 1;
  }

  private renderDust(ctx: CanvasRenderingContext2D): void {
    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      if (!d) continue;
      const sx = Math.round((((d.x - this.camX * d.depth * 0.55) % this.vw) + this.vw) % this.vw);
      const sy = Math.round((((d.y - this.camY * d.depth * 0.55) % this.vh) + this.vh) % this.vh);
      const wave = 0.5 + 0.5 * Math.sin(this.elapsed * d.speed + d.phase);
      const tw = 0.2 + 0.8 * wave;
      ctx.globalAlpha = tw * (d.warm ? 0.45 : 0.26);
      ctx.fillStyle = d.warm ? '#ffeba6' : '#a8f2ca';
      const sz = Math.round(d.size);
      ctx.fillRect(sx, sy, sz, sz);
      if (i % 7 === 0 && wave > 0.78) {
        ctx.globalAlpha = (wave - 0.78) * 2.2;
        ctx.fillStyle = '#fffce3';
        ctx.fillRect(sx - sz, sy, sz * 3, sz);
        ctx.fillRect(sx, sy - sz, sz, sz * 3);
      }
    }
    ctx.globalAlpha = 1;
  }

  private renderVignette(ctx: CanvasRenderingContext2D): void {
    const cx = this.vw / 2;
    const cy = this.vh / 2;
    const outer = Math.hypot(cx, cy);
    const inner = outer * (0.3 + 0.24 * this.rootAwaken);
    const grad = ctx.createRadialGradient(cx, cy, inner, cx, cy, outer);
    grad.addColorStop(0, 'rgba(10, 18, 22, 0)');
    grad.addColorStop(1, `rgba(7, 12, 18, ${(0.58 - 0.2 * this.rootAwaken).toFixed(3)})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, this.vw, this.vh);
  }

  // -------------------------------------------------------------------------
  // HUD Snapshot
  // -------------------------------------------------------------------------

  private emitHud(): void {
    const branchReadyCounts: Record<TreeBranch, number> = {
      mint: 0,
      sky: 0,
      amber: 0,
      rose: 0,
    };
    const readyList: UpgradeItem[] = [];
    const lockedList: UpgradeItem[] = [];
    let affordableCount = 0;

    if (this.stats.started) {
      for (const def of this.visibleNodes) {
        if (def.id === 'root' || def.treeBranch === 'root') continue;
        const c = getNodeCost(def, this.ranks);
        if (c === null) continue;
        const rank = this.ranks[def.id] ?? 0;
        const affordable = this.money + 1e-6 >= c;
        const pal = BRANCH_PALETTES[def.branch];
        const item: UpgradeItem = {
          id: def.id,
          archetype: def.archetype,
          name: def.name,
          branch: def.treeBranch,
          branchColor: pal.mid,
          branchHi: pal.hi,
          branchLow: pal.low,
          fillHi: pal.fillHi,
          fillMid: pal.fillMid,
          fillLow: pal.fillLow,
          rank,
          maxRank: def.costs.length,
          cost: c,
          costText: formatCost(c),
          statLine: getNodeStatLine(def, this.ranks, this.stats),
          affordable,
          progress: c <= 0 ? 1 : Math.min(1, this.money / c),
          isNew: rank === 0,
        };
        if (affordable) {
          affordableCount++;
          branchReadyCounts[def.treeBranch]++;
          readyList.push(item);
        } else {
          lockedList.push(item);
        }
      }
      readyList.sort((a, b) => a.cost - b.cost);
      lockedList.sort((a, b) => a.cost - b.cost);
    }

    const tipId = this.hoveredId ?? this.touchTooltipId;
    let tooltip: TooltipSnapshot | null = null;
    if (tipId && !this.dragMoved) {
      const def = getNodeDef(tipId);
      const anim = this.nodeAnims.get(tipId);
      if (def && anim) {
        const pal = BRANCH_PALETTES[def.branch];
        const cost = getNodeCost(def, this.ranks);
        const [sx, sy] = this.worldToScreen(anim.wx, anim.wy);
        const m = getNodeMetrics(def.id === 'root');
        tooltip = {
          id: tipId,
          archetype: def.archetype,
          name: def.name,
          branch: def.branch,
          branchColor: pal.mid,
          branchHi: pal.hi,
          branchLow: pal.low,
          fillHi: pal.fillHi,
          fillMid: pal.fillMid,
          fillLow: pal.fillLow,
          rank: this.ranks[tipId] ?? 0,
          maxRank: def.costs.length,
          statLine: getNodeStatLine(def, this.ranks, this.stats),
          hint:
            tipId === 'root' && (this.ranks['root'] ?? 0) > 0
              ? this.stats.clickUnlocked
                ? 'Click or press Space.'
                : undefined
              : def.hint,
          cost,
          costText: cost === null ? 'MAXED' : formatCost(cost),
          affordable: cost !== null && this.money + 1e-6 >= cost,
          progress: cost === null ? 1 : cost <= 0 ? 1 : Math.min(1, this.money / cost),
          screenX: sx,
          screenY: sy,
          nodeRadiusPx: ((m.capSize * ART_PX) / 2) * this.camZoom,
          isRootClickable: tipId === 'root' && (this.ranks['root'] ?? 0) > 0 && this.stats.clickUnlocked,
        };
      }
    }

    this.onHud({
      started: this.stats.started,
      money: this.money,
      displayMoney: this.displayMoney,
      dps: this.stats.effectiveDps,
      tickProgress: this.tickProgress,
      visualTickRate: this.stats.visualTickRate,
      tickCount: this.tickCounter,
      ownedCount: this.stats.ownedCount,
      deepestRing: this.stats.deepestRing,
      clickUnlocked: this.stats.clickUnlocked,
      muted: sound.isMuted(),
      canRefit: !this.autoFit && this.stats.started,
      affordableCount,
      branchReadyCounts,
      readyUpgrades: readyList.slice(0, 60),
      nextUpgrades: lockedList.slice(0, 24),
      tooltip,
    });
  }
}
