import { describe, expect, it } from 'vitest';
import { buildDualPrice, formatExalted, formatPriceTimestamp } from './priceCompare';

const prices = {
  currencyRatesDiv: { exalted: 0.002029, divine: 1 },
  slots: [
    { slot: '胸甲', medianDiv: 0.002, capturedAt: '2026-12-07T07:31:44Z' },
    { slot: '项链', medianDiv: 0.0812, capturedAt: '2026-12-07T07:31:58Z' },
    { slot: '头盔', medianDiv: 1, capturedAt: '2026-12-07T07:31:40Z' },
  ],
};
const checkup = [
  { slot: '胸甲', priceExalted: 5, priceCapturedAt: '2026-12-06T12:32:00Z' },
  { slot: '项链', priceExalted: 2, priceCapturedAt: '2026-12-06T12:32:00Z' },
  { slot: '戒指1', priceExalted: 1, priceCapturedAt: '2026-12-06T12:32:00Z' },
  { slot: '戒指2', priceExalted: 1, priceCapturedAt: '2026-12-06T12:32:00Z' },
];

describe('#75 dual price — two sources stay separate', () => {
  it('shows both quotes with their own timestamps and flags a real gap', () => {
    const r = buildDualPrice('胸甲', prices, checkup);
    expect(r.aggregate?.display).toBe('1 ex');
    expect(r.actual?.display).toBe('5 ex');
    expect(formatPriceTimestamp(r.aggregate?.capturedAt)).toBe('12-07 07:31Z');
    expect(formatPriceTimestamp(r.actual?.capturedAt)).toBe('12-06 12:32Z');
    expect(r.mismatch).toBe(true);
    expect(r.diffPct).toBe(80.3);
  });

  it('keeps 1 div display for the aggregate while comparing in exalted', () => {
    const r = buildDualPrice('头盔', prices, checkup);
    expect(r.aggregate?.display).toBe('1 div');
    expect(r.aggregate?.valueEx).toBeCloseTo(492.85, 2);
    expect(r.actual).toBeNull();
    expect(r.mismatch).toBeNull();
    expect(r.actualMissing).toBe('not-collected');
  });

  it('does not force the other source into a missing price cell', () => {
    const ring = buildDualPrice('戒指1', prices, checkup);
    expect(ring.aggregate).toBeNull();
    expect(ring.aggregateMissing).toBe('rings-not-covered');
    expect(ring.actual?.display).toBe('1 ex');
    expect(ring.mismatch).toBeNull();
    const weapon = buildDualPrice('武器', prices, checkup);
    expect(weapon.aggregate).toBeNull();
    expect(weapon.actual).toBeNull();
    expect(weapon.actualMissing).toBe('weapon-dps');
  });

  it('prices.json mutation is load-bearing: equal quotes clear the triangle', () => {
    // 5 ex * 0.002029 div/ex = 0.010145 div. Same source value => no mismatch after refresh.
    const mutated = { ...prices, slots: prices.slots.map((s) => s.slot === '胸甲' ? { ...s, medianDiv: 5 * 0.002029 } : s) };
    const r = buildDualPrice('胸甲', mutated, checkup);
    expect(r.aggregate?.display).toBe('5 ex');
    expect(r.mismatch).toBe(false);
    expect(buildDualPrice('胸甲', prices, checkup).mismatch).toBe(true);
  });

  it('formats missing timestamps without inventing a time', () => {
    expect(formatPriceTimestamp(null)).toBe('时间未采集');
    expect(formatPriceTimestamp('not-a-date')).toBe('时间未采集');
    expect(formatExalted(0.9857)).toBe('1 ex');
    expect(formatExalted(0)).toBe('0 ex');
  });
});
