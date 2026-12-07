import { describe, it, expect } from 'vitest';

import {
  NUMBER_COLORS,
  gradeNumber,
  formatGap,
  gateNumber,
} from './numbers';

describe('numbers.ts —— 数字语义分级（#62）', () => {
  // ── 规格 1：threshold（有阈值：抗性上限 / EHP 线）＿＿＿＿＿＿＿＿＿＿
  it('threshold 达标 → good', () => {
    const g = gradeNumber({ kind: 'threshold', value: 75, target: 75 });
    expect(g.tone).toBe('good');
    expect(g.color).toBe(NUMBER_COLORS.good);
    expect(g.muted).toBe(false);
  });

  it('threshold 接近（≥ 90%）→ warn', () => {
    const g = gradeNumber({ kind: 'threshold', value: 70, target: 75 });
    expect(g.tone).toBe('warn');
    expect(g.reason).toContain('还差 5');
  });

  it('threshold 明显低 → bad', () => {
    const g = gradeNumber({ kind: 'threshold', value: 40, target: 75 });
    expect(g.tone).toBe('bad');
  });

  it('threshold 未知值 → muted 且显示 ?，不按 0 算', () => {
    const g = gradeNumber({ kind: 'threshold', value: null, target: 75 });
    expect(g.tone).toBe('muted');
    expect(g.text).toBe('?');
    expect(g.muted).toBe(true);
  });

  // ── 规格 2：higher-better（伤害 / 生命，越高越好）＿＿＿＿＿＿＿＿＿＿
  it('higher-better 过线 → good', () => {
    expect(gradeNumber({ kind: 'higher-better', value: 200, goodAt: 150 }).tone).toBe('good');
  });

  it('higher-better 60%~100% → warn', () => {
    expect(gradeNumber({ kind: 'higher-better', value: 100, goodAt: 150 }).tone).toBe('warn');
  });

  it('higher-better 低于 60% → bad', () => {
    expect(gradeNumber({ kind: 'higher-better', value: 50, goodAt: 150 }).tone).toBe('bad');
  });

  it('higher-better 未知 → muted', () => {
    expect(gradeNumber({ kind: 'higher-better', value: undefined, goodAt: 150 }).tone).toBe('muted');
  });

  // ── 规格 3：lower-better（缺口，越低越好）＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('lower-better 无缺口（0）→ good，不当 ±0 处理', () => {
    const g = gradeNumber({ kind: 'lower-better', value: 0, target: 0 });
    expect(g.tone).toBe('good');
    expect(g.text).toBe('0');
  });

  it('lower-better 小缺口（≤可接受线）→ warn', () => {
    expect(gradeNumber({ kind: 'lower-better', value: 3, target: 5 }).tone).toBe('warn');
  });

  it('lower-better 大缺口 → bad', () => {
    expect(gradeNumber({ kind: 'lower-better', value: 2972, target: 0 }).tone).toBe('bad');
  });

  it('lower-better 未知 → muted', () => {
    expect(gradeNumber({ kind: 'lower-better', value: null }).tone).toBe('muted');
  });

  // ── 规格 4：供应量 1 与 100 不得有颜色差异 ＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('供应量 1 与 100 同色同调（事实，不判好坏）', () => {
    const a = gradeNumber({ kind: 'supply', value: 1 });
    const b = gradeNumber({ kind: 'supply', value: 100 });
    expect(a.color).toBe(b.color);
    expect(a.tone).toBe('neutral');
    expect(b.tone).toBe('neutral');
    expect(a.reason).toBe(b.reason);
  });

  // ── 规格 5：护甲永不涂色 ＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('护甲无论高低都 neutral（不涂语义色）', () => {
    const low = gradeNumber({ kind: 'armour', value: 12 });
    const high = gradeNumber({ kind: 'armour', value: 9999 });
    expect(low.tone).toBe('neutral');
    expect(high.tone).toBe('neutral');
    expect(low.color).toBe(NUMBER_COLORS.neutral);
    expect(high.color).toBe(NUMBER_COLORS.neutral);
  });

  // ── ±0 muted ＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('±0 显示为 ±0 且 muted（不是「差一点」）', () => {
    const g = formatGap(50, 50);
    expect(g.text).toBe('±0');
    expect(g.tone).toBe('muted');
    expect(g.muted).toBe(true);
  });

  // ── 未知 muted + '?' ＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('formatGap 未知时输出「未采集」且 muted', () => {
    const g = formatGap(null, 75);
    expect(g.text).toBe('未采集');
    expect(g.muted).toBe(true);
  });

  // ── 等级门槛灰化但数字保真 ＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('等级不足时 gateNumber 返回 muted + 可读原因', () => {
    const g = gateNumber(29, 62);
    expect(g.muted).toBe(true);
    expect(g.reason).toContain('62');
  });

  it('等级达标时 gateNumber 不灰化', () => {
    const g = gateNumber(80, 62);
    expect(g.muted).toBe(false);
  });

  it('等级或需求未知时 gateNumber 保守灰化', () => {
    expect(gateNumber(null, 62).muted).toBe(true);
    expect(gateNumber(29, null).muted).toBe(true);
  });

  // ── 颜色 token：恰好六个、不引第三色 ＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('颜色 token 是五个固定 hex（三种语义色 + 两种中性灰）', () => {
    const tones = Object.keys(NUMBER_COLORS);
    expect(tones.sort()).toEqual(['bad', 'good', 'muted', 'neutral', 'warn'].sort());
    expect(NUMBER_COLORS.good).toMatch(/^#[0-9a-f]{6}$/);
    expect(NUMBER_COLORS.warn).toMatch(/^#[0-9a-f]{6}$/);
    expect(NUMBER_COLORS.bad).toMatch(/^#[0-9a-f]{6}$/);
    expect(NUMBER_COLORS.neutral).toMatch(/^#[0-9a-f]{6}$/);
    expect(NUMBER_COLORS.muted).toMatch(/^#[0-9a-f]{6}$/);
  });

  // ── formatGap 正常路径 ＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿＿
  it('formatGap 输出「差 N 点达到 M」', () => {
    const g = formatGap(478, 3500);
    expect(g.text).toBe('差 3022 点达到 3500');
    expect(g.tone).toBe('bad');
  });

  it('formatGap 小缺口是 warn', () => {
    expect(formatGap(70, 75).tone).toBe('warn');
  });
});
