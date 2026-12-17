const SUFFIXES = ['', 'K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

export function formatNumber(value: number, compact = true): string {
  if (!Number.isFinite(value)) return '∞';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';

  if (abs < 1000) {
    if (!compact && abs > 0 && abs < 10 && Math.abs(abs - Math.round(abs)) >= 0.05) {
      return `${sign}${abs.toFixed(1)}`;
    }
    return `${sign}${Math.floor(abs + 1e-6)}`;
  }

  const tier = Math.floor(Math.log10(abs) / 3);
  if (tier >= SUFFIXES.length) {
    // Graceful scientific notation for truly endless runs beyond Decillions
    const exp = Math.floor(Math.log10(abs));
    const mant = abs / Math.pow(10, exp);
    return `${sign}${mant.toFixed(compact ? 1 : 2).replace(/\.0+$/, '')}e${exp}`;
  }

  const scaled = abs / Math.pow(1000, tier);
  const suffix = SUFFIXES[tier];

  if (scaled >= 100) {
    return `${sign}${Math.floor(scaled)}${suffix}`;
  }
  if (scaled >= 10) {
    const rounded = Math.floor(scaled * 10 + 1e-6) / 10;
    return `${sign}${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}${suffix}`;
  }
  const rounded = Math.floor(scaled * 100 + 1e-6) / 100;
  if (compact) {
    const one = Math.floor(scaled * 10 + 1e-6) / 10;
    return `${sign}${one % 1 === 0 ? one.toFixed(0) : one.toFixed(1)}${suffix}`;
  }
  return `${sign}${rounded.toFixed(2).replace(/\.?0+$/, '')}${suffix}`;
}

export function formatMoney(value: number, compact = true): string {
  return `$${formatNumber(Math.max(0, value), compact)}`;
}

export function formatMoneyHud(value: number): string {
  const v = Math.max(0, value);
  if (v < 10000) {
    return `$${Math.floor(v + 1e-6).toLocaleString('en-US')}`;
  }
  return `$${formatNumber(v, false)}`;
}

export function formatRate(value: number): string {
  const v = Math.max(0, value);
  if (v < 100) {
    const rounded = Math.round(v * 10) / 10;
    return `+$${rounded % 1 === 0 ? rounded.toFixed(0) : rounded.toFixed(1)}/s`;
  }
  if (v < 1000) {
    return `+$${Math.round(v)}/s`;
  }
  return `+$${formatNumber(v, false)}/s`;
}

export function formatCost(cost: number): string {
  if (cost <= 0) return 'FREE';
  if (cost < 1000) return `$${Math.round(cost)}`;
  return `$${formatNumber(cost, true)}`;
}

export function toRoman(n: number): string {
  if (n <= 1) return '';
  if (n >= 40) return String(n);
  const map: [number, string][] = [
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of map) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}
