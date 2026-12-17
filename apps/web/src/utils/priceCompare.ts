/**
 * #75 双价展示：聚合价（prices.json）与实盘价（checkup.json trade2 候选）各自保留。
 * 两个来源缺失时返回 null，绝不用另一个来源顶替。
 */
export type PriceSlotDoc = {
  slot: string;
  medianDiv?: number | null;
  capturedAt?: string | null;
};

export type PricesDoc = {
  slots?: PriceSlotDoc[];
  currencyRatesDiv?: Record<string, number>;
};

export type CheckupPriceItem = {
  id?: string;
  slot?: string;
  priceExalted?: number | null;
  priceCapturedAt?: string | null;
};

export type PriceQuote = {
  valueEx: number;
  display: string;
  capturedAt: string | null;
};

export type DualPrice = {
  aggregate: PriceQuote | null;
  actual: PriceQuote | null;
  mismatch: boolean | null;
  diffPct: number | null;
  aggregateMissing: 'rings-not-covered' | 'not-collected' | null;
  actualMissing: 'weapon-dps' | 'not-collected' | null;
};

/** 5% tolerance: only covers display rounding, never hides a real quote gap. */
export const PRICE_MISMATCH_TOLERANCE_PCT = 5;

const isPositive = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0;
const trim = (n: number, digits: number) => n.toFixed(digits).replace(/\.?0+$/, '');

export function formatExalted(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const rounded = value >= 0.95 && value < 10 ? Math.round(value * 10) / 10 : Math.round(value);
  return `${trim(rounded, 1)} ex`;
}

export function formatPriceTimestamp(iso: string | null | undefined): string {
  if (!iso) return '时间未采集';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '时间未采集';
  const p = (n: number) => String(n).padStart(2, '0');
  return `${p(date.getUTCMonth() + 1)}-${p(date.getUTCDate())} ${p(date.getUTCHours())}:${p(date.getUTCMinutes())}Z`;
}

export function buildDualPrice(
  slot: string,
  prices: PricesDoc | null | undefined,
  checkupItems: CheckupPriceItem[] | null | undefined,
): DualPrice {
  const row = (prices?.slots ?? []).find((s) => s.slot === slot);
  const exRate = prices?.currencyRatesDiv?.exalted;
  let aggregate: PriceQuote | null = null;
  if (row && typeof row.medianDiv === 'number' && Number.isFinite(row.medianDiv) && row.medianDiv >= 0 && isPositive(exRate)) {
    const valueEx = row.medianDiv / exRate;
    // Keep divine for >= 1 div so the reader does not parse 493 ex; comparison still uses exalted.
    const display = row.medianDiv >= 1 ? `${trim(row.medianDiv, 2)} div` : formatExalted(valueEx);
    aggregate = { valueEx, display, capturedAt: row.capturedAt ?? null };
  }

  const item = (checkupItems ?? []).find((it) => it.slot === slot && typeof it.priceExalted === 'number' && Number.isFinite(it.priceExalted) && it.priceExalted >= 0);
  const actual: PriceQuote | null = item && typeof item.priceExalted === 'number'
    ? { valueEx: item.priceExalted, display: formatExalted(item.priceExalted), capturedAt: item.priceCapturedAt ?? null }
    : null;

  let mismatch: boolean | null = null;
  let diffPct: number | null = null;
  if (aggregate && actual) {
    const denom = Math.max(aggregate.valueEx, actual.valueEx);
    const rawPct = denom > 0 ? Math.abs(aggregate.valueEx - actual.valueEx) / denom * 100 : 0;
    diffPct = Math.round(rawPct * 10) / 10;
    mismatch = rawPct > PRICE_MISMATCH_TOLERANCE_PCT;
  } else if (aggregate) {
    diffPct = 0;
  }

  return {
    aggregate,
    actual,
    mismatch,
    diffPct,
    aggregateMissing: aggregate ? null : (slot === '戒指1' || slot === '戒指2' ? 'rings-not-covered' : 'not-collected'),
    actualMissing: actual ? null : (slot === '武器' ? 'weapon-dps' : 'not-collected'),
  };
}
