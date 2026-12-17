import type { HudSnapshot, UpgradeItem } from '../game/engine';
import { BRANCH_PALETTES } from '../game/palette';
import { BRANCH_ORDER, type NodeArchetype, type NodeId, type TreeBranch } from '../game/treeData';
import { BranchGem, StatLine } from './PixelChrome';

export type BranchFilter = 'all' | TreeBranch;

interface UpgradesDrawerProps {
  hud: HudSnapshot;
  filter: BranchFilter;
  onFilterChange: (f: BranchFilter) => void;
  nodeUrls: Record<NodeArchetype, string>;
  uiIcons: Record<string, string>;
  onBuy: (id: NodeId, buyMax: boolean) => void;
  onBuyAll: (branch: BranchFilter) => void;
  onLocate: (id: NodeId) => void;
  onHover: (id: NodeId | null) => void;
  onClose: () => void;
}

function ReadyRow({
  item,
  iconUrl,
  locateUrl,
  onBuy,
  onLocate,
  onHover,
}: {
  item: UpgradeItem;
  iconUrl: string;
  locateUrl: string | undefined;
  onBuy: (id: NodeId, buyMax: boolean) => void;
  onLocate: (id: NodeId) => void;
  onHover: (id: NodeId | null) => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => onBuy(item.id, e.shiftKey)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onBuy(item.id, e.shiftKey);
        }
      }}
      onMouseEnter={() => onHover(item.id)}
      onMouseLeave={() => onHover(null)}
      className="ui-row group flex items-center gap-2.5 pl-2 pr-1.5 py-1.5 text-left"
      style={{ borderLeft: `3px solid ${item.branchColor}` }}
      title={`Buy ${item.name} (${item.costText}) · Shift+click for max`}
    >
      {/* Exact 2x (32x32) pixel icon inside a 40x40 jewel tile */}
      <div
        className="w-10 h-10 shrink-0 flex items-center justify-center"
        style={{
          backgroundImage: `radial-gradient(circle at 50% 42%, ${item.fillHi} 0%, ${item.fillMid} 62%, ${item.fillLow} 100%)`,
          boxShadow: `inset 0 2px 0 0 ${item.branchHi}, inset 0 -2px 0 0 ${item.branchLow}, 0 0 0 2px #0e0b14`,
        }}
      >
        <img
          src={iconUrl}
          alt=""
          className="w-8 h-8 pixelated"
          style={{ filter: 'drop-shadow(0 2px 0 rgba(10, 7, 16, 0.55))' }}
        />
      </div>

      {/* Name, rank/NEW, and crisp stat line */}
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-1.5">
          <span className="font-pixel text-[14px] leading-tight text-[#fcf5e3] pixel-text-shadow-sm truncate">
            {item.name}
          </span>
          {item.isNew ? (
            <span className="ui-tag-emerald px-1 py-[1px] font-pixel-ui text-[9px] uppercase leading-none shrink-0">
              NEW
            </span>
          ) : (
            <span className="font-pixel-ui text-[11px] leading-none text-[#97aebc] shrink-0">
              {item.rank}/{item.maxRank}
            </span>
          )}
        </div>
        <div
          className="font-pixel-ui text-[12px] leading-tight mt-0.5 truncate pixel-text-shadow-sm"
          style={{ color: item.branchHi }}
        >
          <StatLine text={item.statLine} />
        </div>
      </div>

      {/* Right actions: gold cost tag + locate crosshair */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="ui-tag-gold px-2 py-1 font-pixel text-[13px] leading-none">
          {item.costText}
        </span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onLocate(item.id);
          }}
          className="w-8 h-8 flex items-center justify-center opacity-75 sm:opacity-50 hover:!opacity-100 hover:bg-[#0e171e] transition-opacity cursor-pointer"
          title={`Find ${item.name} on tree`}
          aria-label={`Locate ${item.name}`}
        >
          <img src={locateUrl} alt="" className="w-6 h-6 pixelated" />
        </button>
      </div>
    </div>
  );
}

function NextRow({
  item,
  iconUrl,
  onLocate,
  onHover,
}: {
  item: UpgradeItem;
  iconUrl: string;
  onLocate: (id: NodeId) => void;
  onHover: (id: NodeId | null) => void;
}) {
  return (
    <button
      type="button"
      onClick={() => onLocate(item.id)}
      onMouseEnter={() => onHover(item.id)}
      onMouseLeave={() => onHover(null)}
      className="ui-row-locked w-full flex flex-col gap-1.5 pl-2 pr-2 py-1.5 text-left"
      style={{ borderLeft: `3px solid ${item.branchLow}` }}
      title={`Find ${item.name} on tree`}
    >
      <div className="flex items-center gap-2.5 w-full">
        <div
          className="w-10 h-10 shrink-0 flex items-center justify-center"
          style={{
            backgroundColor: '#1a252e',
            boxShadow: `inset 0 2px 0 0 #314450, inset 0 -2px 0 0 #0c1218, 0 0 0 2px #0e0b14`,
          }}
        >
          <img
            src={iconUrl}
            alt=""
            className="w-8 h-8 pixelated opacity-60"
            style={{ filter: 'saturate(0.35)' }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-1.5">
            <span className="font-pixel text-[13.5px] leading-tight text-[#b9c9d1] truncate">
              {item.name}
            </span>
            <span className="font-pixel-ui text-[12px] leading-none text-[#e893a6] shrink-0">
              {item.costText}
            </span>
          </div>
          <div className="font-pixel-ui text-[11.5px] leading-tight text-[#7f97a6] mt-0.5 truncate">
            <StatLine text={item.statLine} />
          </div>
        </div>
      </div>
      <div className="ui-bar-track h-[4px] w-full">
        <div
          className="ui-bar-fill transition-[width] duration-150"
          style={{
            width: `${Math.max(3, item.progress * 100)}%`,
            backgroundColor: item.branchColor,
          }}
        />
      </div>
    </button>
  );
}

export function UpgradesDrawer({
  hud,
  filter,
  onFilterChange,
  nodeUrls,
  uiIcons,
  onBuy,
  onBuyAll,
  onLocate,
  onHover,
  onClose,
}: UpgradesDrawerProps) {
  const filteredReady =
    filter === 'all'
      ? hud.readyUpgrades
      : hud.readyUpgrades.filter((item) => item.branch === filter);
  const filteredNext = (
    filter === 'all'
      ? hud.nextUpgrades
      : hud.nextUpgrades.filter((item) => item.branch === filter)
  ).slice(0, 4);

  const activeCount = filter === 'all' ? hud.affordableCount : hud.branchReadyCounts[filter];
  const buyLabel = filter === 'all' ? 'Buy All' : `Buy ${BRANCH_PALETTES[filter].label}`;

  return (
    <aside
      className="fixed inset-x-3 bottom-[68px] max-h-[52vh] sm:inset-x-auto sm:left-4 sm:top-[68px] sm:bottom-auto sm:w-[348px] md:w-[366px] sm:max-h-[min(540px,calc(100vh-88px))] z-30 ui-panel p-[4px] animate-drawer-in flex flex-col"
      aria-label="Upgrades list"
      onWheel={(e) => e.stopPropagation()}
    >
      {/* Inner clipped layout inside the 4px brass bevel */}
      <div className="flex flex-col min-h-0 flex-1 overflow-hidden">
        {/* Header */}
        <div className="px-3 py-2 flex items-center justify-between gap-2 bg-[#112224] border-b-2 border-[#0e0b14]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="font-pixel text-[16px] leading-none text-[#fff5c7] pixel-text-shadow-sm">
              Upgrades
            </span>
            <span
              className={`px-1.5 py-[2px] font-pixel-ui text-[11px] leading-none ${
                hud.affordableCount > 0 ? 'ui-badge-count' : 'ui-badge-zero'
              }`}
            >
              {hud.affordableCount}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {activeCount > 0 && (
              <button
                type="button"
                onClick={() => onBuyAll(filter)}
                className="ui-mini-gold px-2 py-1 flex items-center gap-1 font-pixel text-[12px] leading-none"
                title={`${buyLabel} (B)`}
              >
                <span>{buyLabel}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 flex items-center justify-center opacity-75 hover:opacity-100 hover:bg-[#1d323a] cursor-pointer"
              title="Close (Esc)"
              aria-label="Close upgrades"
            >
              <img src={uiIcons['close']} alt="" className="w-6 h-6 pixelated" />
            </button>
          </div>
        </div>

        {/* Branch filter tabs */}
        <div className="grid grid-cols-5 bg-[#0e161d] border-b-2 border-[#0e0b14]">
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className={`py-1.5 font-pixel-ui text-[11px] leading-none cursor-pointer transition-colors ${
              filter === 'all'
                ? 'bg-[#1f303b] text-[#ffe35c] shadow-[inset_0_-2px_0_0_#ffe35c]'
                : 'text-[#8ea5b3] hover:text-[#fcf5e3] hover:bg-[#15212a]'
            }`}
          >
            All
          </button>
          {BRANCH_ORDER.map((b) => {
            const pal = BRANCH_PALETTES[b];
            const count = hud.branchReadyCounts[b];
            const active = filter === b;
            return (
              <button
                key={b}
                type="button"
                onClick={() => onFilterChange(b)}
                title={pal.label}
                aria-label={`${pal.label} upgrades (${count} ready)`}
                className={`py-1.5 flex items-center justify-center gap-1 font-pixel-ui text-[11px] leading-none cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#1f303b] text-[#fcf5e3]'
                    : count > 0
                      ? 'text-[#d4e0e6] hover:bg-[#15212a]'
                      : 'text-[#5b717e] hover:text-[#9cb2bf] hover:bg-[#15212a]'
                }`}
                style={
                  active ? { boxShadow: `inset 0 -2px 0 0 ${pal.mid}` } : undefined
                }
              >
                <BranchGem hi={pal.hi} mid={pal.mid} low={pal.low} />
                <span>{count}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable upgrade list */}
        <div className="ui-scroll flex-1 min-h-0 overflow-y-auto p-2.5 space-y-2">
          {filteredReady.length > 0 ? (
            filteredReady.map((item) => (
              <ReadyRow
                key={item.id}
                item={item}
                iconUrl={nodeUrls[item.archetype]}
                locateUrl={uiIcons['locate']}
                onBuy={onBuy}
                onLocate={onLocate}
                onHover={onHover}
              />
            ))
          ) : (
            <div className="py-1 space-y-2">
              <div className="px-1 font-pixel-ui text-[10.5px] uppercase tracking-[0.12em] text-[#7f97a6]">
                {filter === 'all'
                  ? 'All caught up — next up'
                  : `No ${BRANCH_PALETTES[filter].label} ready`}
              </div>
              {filteredNext.length > 0 ? (
                filteredNext.map((item) => (
                  <NextRow
                    key={item.id}
                    item={item}
                    iconUrl={nodeUrls[item.archetype]}
                    onLocate={onLocate}
                    onHover={onHover}
                  />
                ))
              ) : (
                <div className="px-2 py-4 text-center font-pixel-body italic text-[13px] text-[#7a92a1]">
                  Unlock a neighboring node to expand this branch.
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quiet compact footer */}
        <div className="px-3 py-1.5 bg-[#0e161d] border-t-2 border-[#0e0b14] flex items-center justify-between font-pixel-ui text-[10.5px] text-[#7f97a6]">
          <span>
            {hud.ownedCount} owned · Ring {Math.max(1, hud.deepestRing)}
          </span>
          <span className="hidden sm:inline text-[#667d8a]">Shift+click: max</span>
        </div>
      </div>
    </aside>
  );
}
