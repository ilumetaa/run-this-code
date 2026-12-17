import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RankPips, StatLine, TitleFlourish } from './PixelChrome';
import { UpgradesDrawer, type BranchFilter } from './UpgradesDrawer';
import { CoinrootEngine, type HudSnapshot, type TooltipSnapshot } from '../game/engine';
import { formatMoneyHud, formatRate } from '../game/format';
import { getSpriteAtlas } from '../game/sprites';

function NodeTooltip({ tip, iconUrl }: { tip: TooltipSnapshot; iconUrl: string }) {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 720;
  const isRoot = tip.archetype === 'root';
  const isMaxed = tip.cost === null;
  const isFree = tip.cost === 0;
  const showBar = !isMaxed && !isFree && !tip.affordable;

  const cardW = Math.min(262, vw - 24);
  const estH = isRoot
    ? tip.hint
      ? 188
      : 164
    : showBar
      ? tip.hint
        ? 206
        : 184
      : tip.hint
        ? 184
        : tip.maxRank > 1
          ? 162
          : 152;
  const gap = 22;

  const topCandidate = tip.screenY - tip.nodeRadiusPx - gap - estH;
  const placeBelow = topCandidate < 92;
  const rawTop = placeBelow
    ? tip.screenY + tip.nodeRadiusPx + gap + (tip.cost !== null ? 24 : 8)
    : topCandidate;

  const left = Math.max(12, Math.min(vw - cardW - 12, tip.screenX - cardW / 2));
  const top = Math.max(12, Math.min(vh - estH - 12, rawTop));
  const accent = isMaxed ? '#ffe047' : isFree ? '#4ce67c' : tip.branchColor;
  const accentHi = isMaxed ? '#fff9cc' : isFree ? '#d4ffb2' : tip.branchHi;

  return (
    <div
      key={tip.id}
      className="pointer-events-none fixed z-40 ui-panel p-[4px] animate-tooltip-in transition-[left,top] duration-75 ease-out"
      style={{ left, top, width: cardW }}
    >
      <div className="overflow-hidden">
        {/* Branch-tinted header banner */}
        <div
          className="px-3 py-2 flex items-center gap-2.5"
          style={{
            backgroundImage: `linear-gradient(180deg, ${tip.fillMid}b8 0%, ${tip.fillLow}38 100%)`,
            borderBottom: `2px solid ${accent}66`,
          }}
        >
          {/* Exact 2x integer-scaled pixel icon inside a plush jewel socket */}
          <div
            className={`shrink-0 flex items-center justify-center ${
              isRoot ? 'w-12 h-12' : 'w-10 h-10'
            }`}
            style={{
              backgroundImage: `radial-gradient(circle at 50% 42%, ${tip.fillHi} 0%, ${tip.fillMid} 62%, ${tip.fillLow} 100%)`,
              boxShadow: `inset 0 2px 0 0 ${accentHi}, inset 0 -2px 0 0 ${tip.branchLow}, 0 0 0 2px #0e0b14`,
            }}
          >
            <img
              src={iconUrl}
              alt=""
              className={`pixelated ${isRoot ? 'w-10 h-10' : 'w-8 h-8'}`}
              style={{
                filter:
                  tip.rank === 0 && !tip.affordable && !isFree
                    ? 'saturate(0.4) brightness(0.85)'
                    : 'drop-shadow(0 2px 0 rgba(10, 7, 16, 0.58))',
              }}
            />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span
                className="font-pixel text-[17px] leading-tight pixel-text-shadow-sm truncate"
                style={{ color: isMaxed ? '#fff5b0' : '#fcf5e3' }}
              >
                {tip.name}
              </span>
              {tip.maxRank > 1 && (
                <span
                  className="font-pixel-ui text-[12px] leading-none shrink-0"
                  style={{ color: isMaxed ? '#ffe047' : '#a8bcc7' }}
                >
                  {tip.rank}/{tip.maxRank}
                </span>
              )}
            </div>

            {tip.maxRank > 1 && (
              <div className="mt-1.5">
                <RankPips
                  rank={tip.rank}
                  maxRank={tip.maxRank}
                  color={tip.branchColor}
                  affordable={tip.affordable}
                />
              </div>
            )}
          </div>
        </div>

        {/* Stat well + optional concise hint + cost footer */}
        <div className="px-3 py-2.5">
          <div className="ui-well px-2.5 py-1.5">
            <div
              className="font-pixel-ui text-[13px] leading-tight pixel-text-shadow-sm"
              style={{ color: isMaxed ? '#ffe047' : tip.branchHi }}
            >
              <StatLine text={tip.statLine} />
            </div>
          </div>

          {tip.hint && (
            <p className="font-pixel-body italic text-[13px] leading-snug text-[#c8d4da] mt-1.5">
              {tip.hint}
            </p>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2">
            {isMaxed ? (
              <span className="ui-tag-gold w-full text-center py-1 font-pixel-ui text-[11px] uppercase tracking-[0.12em] leading-none">
                {tip.isRootClickable ? 'Click $ to earn' : 'Max Level'}
              </span>
            ) : (
              <>
                <span
                  className={`px-2.5 py-1 font-pixel text-[14.5px] leading-none ${
                    isFree ? 'ui-tag-emerald' : tip.affordable ? 'ui-tag-gold' : 'ui-tag-muted'
                  }`}
                >
                  {tip.costText}
                </span>
                <span
                  className="font-pixel-ui text-[11px] uppercase tracking-[0.08em] leading-none"
                  style={{
                    color: isFree ? '#d4ffb2' : tip.affordable ? '#ffe047' : '#8ea5b3',
                  }}
                >
                  {isFree
                    ? 'Click to start'
                    : tip.affordable
                      ? 'Click to buy'
                      : `${Math.floor(tip.progress * 100)}%`}
                </span>
              </>
            )}
          </div>

          {showBar && (
            <div className="mt-2 ui-bar-track h-[5px] w-full">
              <div
                className="ui-bar-fill transition-[width] duration-100"
                style={{
                  width: `${Math.max(3, tip.progress * 100)}%`,
                  backgroundImage: `linear-gradient(90deg, ${tip.branchLow} 0%, ${tip.branchColor} 70%, ${tip.branchHi} 100%)`,
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<CoinrootEngine | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [branchFilter, setBranchFilter] = useState<BranchFilter>('all');
  const [confirmReset, setConfirmReset] = useState(false);
  const [coinPop, setCoinPop] = useState(false);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const lastPopRef = useRef(0);
  const lastTickRef = useRef(0);
  const toastIdRef = useRef(1);

  const atlas = useMemo(() => {
    if (typeof document === 'undefined') return null;
    return getSpriteAtlas();
  }, []);
  const uiIcons = atlas?.uiUrls ?? {};
  const nodeUrls = atlas?.nodeUrls;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new CoinrootEngine(canvas, (snap) => setHud(snap));
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, []);

  const triggerBuyAll = useCallback((branch: BranchFilter) => {
    const res = engineRef.current?.buyAllAffordable(branch);
    if (res && res.count > 0) {
      setToast({
        id: toastIdRef.current++,
        text: `Bought +${res.count}`,
      });
    }
  }, []);

  // Keyboard shortcuts for UI drawer & quick buy
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape' && drawerOpen) {
        setDrawerOpen(false);
        engineRef.current?.hoverExternalNode(null);
      } else if ((e.key === 'u' || e.key === 'U') && hud?.started) {
        setDrawerOpen((prev) => {
          if (prev) engineRef.current?.hoverExternalNode(null);
          return !prev;
        });
      } else if ((e.key === 'b' || e.key === 'B') && hud?.started && !e.repeat) {
        triggerBuyAll(drawerOpen ? branchFilter : 'all');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen, branchFilter, hud?.started, triggerBuyAll]);

  // Clear highlight & close drawer on reset
  useEffect(() => {
    if (!hud?.started && drawerOpen) {
      setDrawerOpen(false);
      setBranchFilter('all');
      engineRef.current?.hoverExternalNode(null);
    }
  }, [hud?.started, drawerOpen]);

  // Synced coin gleam pulse on income ticks
  useEffect(() => {
    if (!hud?.started) {
      lastTickRef.current = 0;
      return;
    }
    if (hud.tickCount <= lastTickRef.current) {
      if (hud.tickCount < lastTickRef.current) lastTickRef.current = hud.tickCount;
      return;
    }
    lastTickRef.current = hud.tickCount;
    const now = performance.now();
    if (now - lastPopRef.current < 320) return;
    lastPopRef.current = now;
    setCoinPop(true);
    const id = window.setTimeout(() => setCoinPop(false), 140);
    return () => window.clearTimeout(id);
  }, [hud?.started, hud?.tickCount]);

  useEffect(() => {
    if (!confirmReset) return;
    const id = window.setTimeout(() => setConfirmReset(false), 3000);
    return () => window.clearTimeout(id);
  }, [confirmReset]);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 1350);
    return () => window.clearTimeout(id);
  }, [toast]);

  const started = hud?.started ?? false;
  const heartbeatPct = hud
    ? hud.visualTickRate > 5.5
      ? 100
      : Math.max(2, hud.tickProgress * 100)
    : 0;

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#161f26] select-none">
      {/* Full-viewport endless pixel-art skill tree canvas */}
      <canvas
        ref={canvasRef}
        className="block w-full h-full touch-none pixelated"
        aria-label="Coinroot endless pixel art skill tree"
      />

      {/* Minimalist opening title (only before buying the free '$' button) */}
      {hud && !started && (
        <div className="pointer-events-none fixed inset-x-0 top-[9%] sm:top-[11%] flex flex-col items-center z-10 animate-title-float px-4">
          <div className="flex items-center gap-3 sm:gap-5">
            <TitleFlourish />
            <h1
              data-text="COINROOT"
              className="font-display pixel-title-gold text-[40px] sm:text-[70px] leading-[0.96] px-1 -mr-[0.07em]"
            >
              <span className="pixel-title-gold-face">COINROOT</span>
            </h1>
            <TitleFlourish flip />
          </div>
        </div>
      )}

      {/* Top HUD — emerald-velvet & gold Treasury + Quick-Buy Upgrades controls */}
      {hud && started && (
        <header className="pointer-events-none fixed inset-x-0 top-3.5 sm:top-4 z-20 flex items-start justify-between px-3 sm:px-4">
          {/* Top-left: Quick-Buy Upgrades drawer toggle + desktop Buy All */}
          <div className="relative flex items-center gap-2 animate-hud-in">
            <button
              type="button"
              onClick={() => {
                setDrawerOpen((prev) => {
                  if (prev) engineRef.current?.hoverExternalNode(null);
                  return !prev;
                });
              }}
              className={`pointer-events-auto ui-btn h-10 px-2 sm:px-2.5 flex items-center gap-1.5 leading-none ${
                drawerOpen ? 'ui-btn-active' : ''
              }`}
              title="Toggle upgrades panel (U)"
              aria-label={`Upgrades (${hud.affordableCount} ready)`}
              aria-expanded={drawerOpen}
            >
              <img src={uiIcons['upgrades']} alt="" className="w-6 h-6 pixelated" />
              <span className="hidden md:inline font-pixel text-[14px] leading-none text-[#fcf5e3] pixel-text-shadow-sm">
                Upgrades
              </span>
              <span
                className={`px-1.5 py-[2px] font-pixel-ui text-[11px] leading-none min-w-[20px] text-center ${
                  hud.affordableCount > 0 ? 'ui-badge-count' : 'ui-badge-zero'
                }`}
              >
                {hud.affordableCount}
              </span>
            </button>

            {hud.affordableCount >= 2 && (
              <button
                type="button"
                onClick={() => triggerBuyAll('all')}
                className="pointer-events-auto hidden md:flex ui-btn-gold ui-sheen h-10 px-2.5 items-center gap-1 leading-none"
                title="Buy all affordable upgrades (B)"
                aria-label="Buy all affordable upgrades"
              >
                <img src={uiIcons['bolt']} alt="" className="w-6 h-6 pixelated -ml-0.5" />
                <span className="font-pixel text-[14px] leading-none">Buy All</span>
              </button>
            )}

            {/* Brief confirmation toast after Buy All */}
            {toast && !drawerOpen && (
              <div
                key={toast.id}
                className="pointer-events-none absolute left-0 top-[48px] ui-tag-emerald px-2.5 py-1 font-pixel-ui text-[11.5px] leading-none whitespace-nowrap animate-toast"
              >
                {toast.text}
              </div>
            )}
          </div>

          {/* Top-center: emerald-velvet & gold Treasury balance bar */}
          <div className="absolute left-1/2 -translate-x-1/2 top-0 animate-hud-in">
            <div className="ui-treasury p-[4px] flex flex-col min-w-[164px] sm:min-w-[228px]">
              <div className="px-3 sm:px-4 pt-1.5 pb-1.5 flex flex-col items-center">
                <div className="flex items-center gap-2 sm:gap-2.5">
                  <div className="ui-coin-well w-7 h-7 sm:w-8 sm:h-8 flex items-center justify-center shrink-0">
                    <img
                      src={uiIcons['coin']}
                      alt=""
                      className={`w-6 h-6 pixelated transition-transform duration-100 ${
                        coinPop ? 'scale-110 brightness-110' : 'scale-100'
                      }`}
                    />
                  </div>
                  <span
                    className={`font-pixel text-[23px] sm:text-[30px] pixel-balance-text leading-none transition-transform duration-100 ${
                      coinPop ? 'scale-[1.03]' : 'scale-100'
                    }`}
                  >
                    {formatMoneyHud(hud.displayMoney)}
                  </span>
                </div>

                <span className="mt-1 font-pixel-ui text-[12.5px] sm:text-[13.5px] leading-none text-[#78f593] pixel-text-shadow-sm">
                  {formatRate(hud.dps)}
                </span>
              </div>

              {/* Slim edge-to-edge heartbeat bar nestled cleanly inside the gold frame */}
              <div className="ui-bar-track h-[4px] w-full">
                <div
                  className="ui-bar-fill transition-[width] duration-75"
                  style={{
                    width: `${heartbeatPct}%`,
                    backgroundImage:
                      'linear-gradient(90deg, #23ab59 0%, #63eb7b 55%, #ffe047 100%)',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Top-right: compact Buy All button on phones/narrow tablets */}
          <div className="flex items-center justify-end min-w-[40px] animate-hud-in">
            {hud.affordableCount >= 2 && (
              <button
                type="button"
                onClick={() => triggerBuyAll('all')}
                className="pointer-events-auto flex md:hidden ui-btn-gold ui-sheen h-10 px-2 items-center gap-0.5 leading-none"
                title="Buy all affordable upgrades"
                aria-label="Buy all affordable upgrades"
              >
                <img src={uiIcons['bolt']} alt="" className="w-6 h-6 pixelated" />
                <span className="font-pixel text-[13px] leading-none pr-0.5">All</span>
              </button>
            )}
          </div>
        </header>
      )}

      {/* Collapsible Quick-Buy Upgrades Drawer (left sidebar on desktop, bottom sheet on mobile) */}
      {hud && started && drawerOpen && nodeUrls && (
        <UpgradesDrawer
          hud={hud}
          filter={branchFilter}
          onFilterChange={setBranchFilter}
          nodeUrls={nodeUrls}
          uiIcons={uiIcons}
          onBuy={(id, buyMax) => engineRef.current?.buyNode(id, buyMax)}
          onBuyAll={triggerBuyAll}
          onLocate={(id) => {
            const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
            engineRef.current?.focusNode(id, isMobile ? 0 : 368);
            if (isMobile) {
              setDrawerOpen(false);
              engineRef.current?.hoverExternalNode(null);
            }
          }}
          onHover={(id) => engineRef.current?.hoverExternalNode(id)}
          onClose={() => {
            setDrawerOpen(false);
            engineRef.current?.hoverExternalNode(null);
          }}
        />
      )}

      {/* Unified bottom-right utility dock (exact 2x 24x24 pixel icons!) */}
      {hud && (
        <div className="fixed bottom-4 right-4 z-20 ui-dock p-[3px] flex items-center gap-[2px]">
          {started && (
            <>
              <button
                type="button"
                onClick={() => engineRef.current?.fitCamera()}
                className={`ui-dock-btn w-9 h-9 flex items-center justify-center ${
                  hud.canRefit ? 'ui-dock-btn-alert' : ''
                }`}
                title="Center tree (F)"
                aria-label="Center tree"
              >
                <img src={uiIcons['fit']} alt="" className="w-6 h-6 pixelated" />
              </button>

              {confirmReset ? (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmReset(false);
                    engineRef.current?.hardReset();
                  }}
                  className="ui-btn-danger h-9 px-2.5 font-pixel text-[12px] tracking-[0.06em]"
                  aria-label="Confirm reset"
                >
                  RESET?
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="ui-dock-btn w-9 h-9 flex items-center justify-center"
                  title="Reset progress"
                  aria-label="Reset progress"
                >
                  <img src={uiIcons['reset']} alt="" className="w-6 h-6 pixelated" />
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => engineRef.current?.toggleMute()}
            className="ui-dock-btn w-9 h-9 flex items-center justify-center"
            title={hud.muted ? 'Unmute (M)' : 'Mute (M)'}
            aria-label={hud.muted ? 'Unmute sound' : 'Mute sound'}
          >
            <img
              src={hud.muted ? uiIcons['soundOff'] : uiIcons['soundOn']}
              alt=""
              className="w-6 h-6 pixelated"
            />
          </button>
        </div>
      )}

      {/* Crisp node hover / touch card */}
      {hud?.tooltip && nodeUrls && (
        <NodeTooltip tip={hud.tooltip} iconUrl={nodeUrls[hud.tooltip.archetype]} />
      )}
    </div>
  );
}

export default App;
