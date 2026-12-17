/** Symmetrical emerald-and-gold pixel flourish flanking the opening title */
export function TitleFlourish({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 15 7"
      aria-hidden="true"
      shapeRendering="crispEdges"
      className={`w-[30px] h-[14px] sm:w-[45px] sm:h-[21px] shrink-0 mt-1 ${flip ? '-scale-x-100' : ''}`}
      style={{ filter: 'drop-shadow(0 3px 0 #0e0b14)' }}
    >
      <rect x="0" y="3" width="1" height="1" fill="#4ce67c" />
      <rect x="1" y="2" width="2" height="1" fill="#d4ffb2" />
      <rect x="1" y="3" width="2" height="1" fill="#23ab59" />
      <rect x="2" y="4" width="1" height="1" fill="#117045" />
      <rect x="3" y="3" width="4" height="1" fill="#eb9f17" />
      <rect x="8" y="1" width="1" height="5" fill="#ffe35c" />
      <rect x="7" y="2" width="3" height="3" fill="#eb9f17" />
      <rect x="6" y="3" width="5" height="1" fill="#ffe35c" />
      <rect x="7" y="2" width="1" height="1" fill="#fff9c4" />
      <rect x="8" y="3" width="1" height="1" fill="#fffef7" />
      <rect x="9" y="4" width="1" height="1" fill="#8f4a08" />
      <rect x="12" y="3" width="2" height="1" fill="#f0a214" />
    </svg>
  );
}

/** Crisp 2x integer-scaled pixel-art right arrow for stat progressions */
export function PixelArrow() {
  return (
    <svg
      width="12"
      height="10"
      viewBox="0 0 6 5"
      aria-hidden="true"
      shapeRendering="crispEdges"
      className="inline-block align-middle mx-0.5 -mt-[2px] opacity-95 shrink-0"
      style={{ filter: 'drop-shadow(0 1px 0 #0e0b14)' }}
    >
      <rect x="0" y="2" width="5" height="1" fill="currentColor" />
      <rect x="3" y="0" width="1" height="1" fill="currentColor" />
      <rect x="4" y="1" width="1" height="1" fill="currentColor" />
      <rect x="5" y="2" width="1" height="1" fill="currentColor" />
      <rect x="4" y="3" width="1" height="1" fill="currentColor" />
      <rect x="3" y="4" width="1" height="1" fill="currentColor" />
    </svg>
  );
}

/** Tiny 8x8 (2x of 4x4) beveled pixel gem dot for branch filter tabs */
export function BranchGem({ hi, mid, low }: { hi: string; mid: string; low: string }) {
  return (
    <svg
      width="8"
      height="8"
      viewBox="0 0 4 4"
      aria-hidden="true"
      shapeRendering="crispEdges"
      className="shrink-0"
    >
      <rect x="1" y="0" width="2" height="4" fill={mid} />
      <rect x="0" y="1" width="4" height="2" fill={mid} />
      <rect x="1" y="0" width="1" height="1" fill={hi} />
      <rect x="0" y="1" width="1" height="1" fill={hi} />
      <rect x="1" y="1" width="1" height="1" fill="#fffef7" opacity="0.6" />
      <rect x="2" y="3" width="1" height="1" fill={low} />
      <rect x="3" y="2" width="1" height="1" fill={low} />
    </svg>
  );
}

/** Clean stat progression line with pixel arrow separating current and next value */
export function StatLine({ text }: { text: string }) {
  if (!text.includes('→')) return <>{text}</>;
  const parts = text.split(/\s*→\s*/);
  return (
    <span aria-label={text}>
      {parts.map((part, i) => (
        <span key={i}>
          {i > 0 && (
            <>
              {' '}
              <PixelArrow />{' '}
            </>
          )}
          <span className={i > 0 ? 'text-[#fff8cf]' : 'opacity-85'}>{part}</span>
        </span>
      ))}
    </span>
  );
}

/** Crisp horizontal row of tiny pixel rank pips for node tooltips */
export function RankPips({
  rank,
  maxRank,
  color,
  affordable,
}: {
  rank: number;
  maxRank: number;
  color: string;
  affordable: boolean;
}) {
  const isMaxed = rank >= maxRank;
  return (
    <div className="flex items-center gap-[3px]" aria-hidden="true">
      {Array.from({ length: maxRank }).map((_, i) => {
        const filled = i < rank;
        const next = i === rank && affordable;
        return (
          <span
            key={i}
            className={`inline-block h-[6px] w-[10px] ${next ? 'animate-pulse' : ''}`}
            style={{
              backgroundColor: isMaxed
                ? '#ffe047'
                : filled
                  ? color
                  : next
                    ? '#7a5a1c'
                    : '#0e151b',
              boxShadow:
                isMaxed || filled
                  ? 'inset 0 2px 0 rgba(255,255,255,0.45), 0 0 0 1px #0e0b14'
                  : 'inset 0 1px 0 rgba(0,0,0,0.6), 0 0 0 1px #273742',
            }}
          />
        );
      })}
    </div>
  );
}
