/**
 * 数字要会说话 —— 数值语义分级（issue #62）
 *
 * 规则见 docs/numbers-semantics.md：
 *   - 颜色只表达「这个数字对角色意味着什么」，不表达品牌/情绪；
 *   - 护甲永不涂色（它不是越大越好的指标）；
 *   - 供应量 1 和 100 不得有颜色差异（它不是好坏，是可得性事实）；
 *   - 没有证据的数字（未采集 / 无法比较）一律 muted，不补 0、不猜；
 *   - ±0 是「没变化」，不是「差一点」，同样 muted；
 *   - 等级 / 力量不达标时数字灰化（muted），但数字本身保持精确，不改写成 0。
 *
 * 只使用三种语义色 + 两种中性灰，不引入第三种强调色。
 */

export type NumberTone = 'good' | 'warn' | 'bad' | 'neutral' | 'muted';

export type NumberKind =
  | 'threshold' // 有明确阈值：达到即可（抗性上限、EHP 线）
  | 'higher-better' // 越高越好：伤害、生命
  | 'lower-better' // 越低越好：缺口、所需等级
  | 'supply' // 供应量：只陈述事实，不判断好坏
  | 'armour' // 护甲：永不涂色
  | 'neutral'; // 一般比较值：价格、时间戳

export const NUMBER_COLORS: Record<NumberTone, string> = {
  good: '#5cc98d', // 已达标 / 越高越好且已过线
  warn: '#f8c060', // 接近但还差一点
  bad: '#f28b82', // 明显不达标
  neutral: '#d8dee9', // 中性可比：价格、供应量、护甲
  muted: '#6b7280', // 无证据 / ±0 / 等级未达标
};

export type GradeInput = {
  kind: NumberKind;
  value: number | null | undefined;
  /** 目标值（threshold 的达标线 / lower-better 的合格线） */
  target?: number | null;
  /** higher-better 的合格线，缺省用 target */
  goodAt?: number | null;
};

export type GradedNumber = {
  tone: NumberTone;
  color: string;
  text: string;
  /** 为什么是这个颜色，供 tooltip / 规则文档使用 */
  reason: string;
  muted: boolean;
};

const fmt = (n: number): string => (Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100));

function muted(): GradedNumber {
  return { tone: 'muted', color: NUMBER_COLORS.muted, text: '?', reason: '没有可比较的证据', muted: true };
}

/**
 * 把单个数字分级。未知值返回 muted 的 '?'，绝不当 0 处理。
 */
export function gradeNumber(input: GradeInput): GradedNumber {
  const { kind, value, target, goodAt } = input;

  if (value == null || Number.isNaN(value)) return muted();

  // 护甲 / 供应量 / 中性值：只陈述，不评判。
  if (kind === 'armour') {
    return { tone: 'neutral', color: NUMBER_COLORS.neutral, text: fmt(value), reason: '护甲不做好坏判断', muted: false };
  }
  if (kind === 'supply') {
    return { tone: 'neutral', color: NUMBER_COLORS.neutral, text: fmt(value), reason: '供应量是可得性事实，不是好坏', muted: false };
  }
  if (kind === 'neutral') {
    return { tone: 'neutral', color: NUMBER_COLORS.neutral, text: fmt(value), reason: '中性可比数字', muted: false };
  }

  if (kind === 'threshold') {
    if (target == null) return { ...muted(), text: fmt(value) };
    if (value >= target) {
      return { tone: 'good', color: NUMBER_COLORS.good, text: fmt(value), reason: `已达到 ${fmt(target)}`, muted: false };
    }
    if (value >= target * 0.9) {
      return { tone: 'warn', color: NUMBER_COLORS.warn, text: fmt(value), reason: `接近 ${fmt(target)}，还差 ${fmt(target - value)}`, muted: false };
    }
    return { tone: 'bad', color: NUMBER_COLORS.bad, text: fmt(value), reason: `明显低于 ${fmt(target)}`, muted: false };
  }

  if (kind === 'higher-better') {
    const line = goodAt ?? target;
    if (line == null) return { ...muted(), text: fmt(value) };
    if (value >= line) {
      return { tone: 'good', color: NUMBER_COLORS.good, text: fmt(value), reason: `高于合格线 ${fmt(line)}`, muted: false };
    }
    if (value >= line * 0.6) {
      return { tone: 'warn', color: NUMBER_COLORS.warn, text: fmt(value), reason: `低于合格线 ${fmt(line)}`, muted: false };
    }
    return { tone: 'bad', color: NUMBER_COLORS.bad, text: fmt(value), reason: `远低于合格线 ${fmt(line)}`, muted: false };
  }

  // lower-better：缺口类。0 视为已补齐；target 表示「可接受的最大缺口」。
  const acceptable = target ?? 0;
  if (value <= 0) {
    return { tone: 'good', color: NUMBER_COLORS.good, text: fmt(value), reason: '已达标（无缺口）', muted: false };
  }
  if (value <= acceptable) {
    return { tone: 'warn', color: NUMBER_COLORS.warn, text: fmt(value), reason: `缺口 ${fmt(value)}，仍在可接受范围（≤${fmt(acceptable)}）`, muted: false };
  }
  return { tone: 'bad', color: NUMBER_COLORS.bad, text: fmt(value), reason: `缺口 ${fmt(value)}，明显不达标`, muted: false };
}

/**
 * 门槛灰化：等级 / 力量不够时，数字保留精确值但变 muted。
 */
export function gateNumber(level: number | null | undefined, required: number | null | undefined): { muted: boolean; reason: string } {
  if (level == null || required == null) return { muted: true, reason: '等级或需求未知，不做判断' };
  if (level >= required) return { muted: false, reason: '等级已达标' };
  return { muted: true, reason: `等级未达标：${fmt(required)} 级才可用（当前 ${fmt(level)} 级）` };
}

/**
 * 「差 N 点达到 M」摘要：N 为 0 时输出 ±0（muted），未知时不编数字。
 */
export function formatGap(current: number | null | undefined, target: number | null | undefined): { text: string; tone: NumberTone; muted: boolean } {
  if (current == null || target == null) return { text: '未采集', tone: 'muted', muted: true };
  const gap = Math.round(target - current);
  if (gap <= 0) return { text: '±0', tone: 'muted', muted: true };
  return { text: `差 ${gap} 点达到 ${fmt(target)}`, tone: gap >= target * 0.5 ? 'bad' : 'warn', muted: false };
}

/** 便捷：直接拿到 CSS 颜色，未知值返回 muted。 */
export function colorOf(input: GradeInput): string {
  return gradeNumber(input).color;
}
