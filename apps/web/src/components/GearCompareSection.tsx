/**
 * #65 双 BD 逐槽对比表（9 槽）+ #75 双价展示。
 *
 * 数据来源（构建产物内的静态快照，只读）：
 *  - data/equip-compare.json / data/compare.json：装备与全 BD 差值
 *  - data/prices.json：聚合价（prices@1, medianDiv + currencyRatesDiv.exalted）
 *  - data/checkup.json：trade2 实盘候选（items[].priceExalted + priceCapturedAt）
 *
 * 纪律：两个价格永远分列；缺失显示「未采集」，不合并、不平均、不互相顶替。
 */
import { useEffect, useState } from 'react';
import { GitCompareArrows } from 'lucide-react';
import type { Locale } from '@webpob/core';
import { buildDualPrice, formatPriceTimestamp, type CheckupPriceItem, type PricesDoc } from '../utils/priceCompare';

const BASE = (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

type ModSide = { name?: string | null; base?: string | null; rarity?: string | null; mods?: { text: string }[] };
type EquipSlot = { slot: string; self?: ModSide | null; ref?: ModSide | null; verdict?: string; reason?: string };
type EquipDoc = { slots: EquipSlot[] };
type CompareStats = Record<string, { label: string; self: number | null; ref: number | null; delta?: number | null }>;
type CompareDoc = { diff?: { stats?: CompareStats } };
type CheckupDoc = { items?: CheckupPriceItem[] };

const SLOTS = ['头盔', '胸甲', '手套', '鞋子', '项链', '腰带', '戒指1', '戒指2', '武器'];
const VERDICT_LABEL: Record<string, { zh: string; zhTw: string; en: string; tone: string }> = {
  主要: { zh: '主要', zhTw: '主要', en: 'Primary', tone: 'border-rose-400/50 text-rose-200 bg-rose-500/10' },
  次要: { zh: '次要', zhTw: '次要', en: 'Secondary', tone: 'border-amber-400/50 text-amber-200 bg-amber-500/10' },
  可换: { zh: '可换', zhTw: '可換', en: 'Swappable', tone: 'border-sky-400/40 text-sky-200 bg-sky-500/10' },
};

const cleanModText = (s: string) => s.replace(/\{[a-z]+\}/gi, '').replace(/\[[a-z]+\]/gi, '').trim();

function text(locale: Locale, zh: string, en: string, zhTw: string): string {
  if (locale === 'en') return en;
  if (locale === 'zh-TW') return zhTw;
  return zh;
}

async function fetchJson<T>(url: string, signal: AbortSignal): Promise<T | null> {
  try {
    const r = await fetch(url, { signal });
    return r.ok ? ((await r.json()) as T) : null;
  } catch {
    return null;
  }
}

function SideCell({ side, locale }: { side?: ModSide | null; locale: Locale }) {
  if (!side || (!side.name && !(side.mods ?? []).length)) {
    return <span className="text-[11px] text-zinc-500">{text(locale, '未采集', 'Not collected', '未採集')}</span>;
  }
  const mods = (side.mods ?? []).slice(0, 3);
  return (
    <div className="space-y-0.5">
      <div className="text-[12px] text-zinc-100 font-medium truncate">{side.name || '—'}</div>
      <div className="text-[10px] text-zinc-500 truncate">{[side.base, side.rarity].filter(Boolean).join(' · ') || '—'}</div>
      {mods.map((m, i) => (
        <div key={i} className="text-[10.5px] text-zinc-400 leading-snug truncate">{cleanModText(m.text)}</div>
      ))}
      {(side.mods ?? []).length > 3 && (
        <div className="text-[10px] text-zinc-600">+{(side.mods ?? []).length - 3} {text(locale, '条', 'more', '條')}</div>
      )}
    </div>
  );
}

export function GearCompareSection({ locale }: { locale: Locale }) {
  const [equip, setEquip] = useState<EquipDoc | null>(null);
  const [cmp, setCmp] = useState<CompareDoc | null>(null);
  const [prices, setPrices] = useState<PricesDoc | null>(null);
  const [checkup, setCheckup] = useState<CheckupDoc | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    Promise.all([
      fetchJson<EquipDoc>(`${BASE}data/equip-compare.json`, ac.signal),
      fetchJson<CompareDoc>(`${BASE}data/compare.json`, ac.signal),
      fetchJson<PricesDoc>(`${BASE}data/prices.json`, ac.signal),
      fetchJson<CheckupDoc>(`${BASE}data/checkup.json`, ac.signal),
    ]).then(([e, c, p, ch]) => {
      setEquip(e);
      setCmp(c);
      setPrices(p);
      setCheckup(ch);
      setLoaded(true);
    });
    return () => ac.abort();
  }, []);

  if (!loaded || !equip) return null;

  const bySlot = new Map<string, EquipSlot>();
  for (const s of equip.slots ?? []) bySlot.set(s.slot === '靴子' ? '鞋子' : s.slot, s);
  const stats = cmp?.diff?.stats ?? {};
  const banner = ['life', 'es', 'res_fire', 'res_cold', 'res_lightning', 'res_chaos', 'dps']
    .map((k) => stats[k])
    .filter((s): s is NonNullable<typeof s> => Boolean(s))
    .map((s) => ({ label: s.label, d: s.delta ?? (s.self != null && s.ref != null ? s.ref - s.self : null) }));

  const missingAggregateNote = (slot: string, reason: 'rings-not-covered' | 'not-collected') => {
    if (reason === 'rings-not-covered') {
      return text(locale, '聚合价缺失：prices.json 未覆盖戒指槽', 'Aggregate missing: prices.json does not cover ring slots', '聚合價缺失：prices.json 未覆蓋戒指槽');
    }
    return text(locale, '聚合价未采集：prices.json 无该槽记录', 'Aggregate missing from prices.json', '聚合價未採集：prices.json 無該槽紀錄');
  };
  const missingActualNote = (slot: string, reason: 'weapon-dps' | 'not-collected') => {
    if (reason === 'weapon-dps') {
      return text(locale, '武器 DPS 未采集，无法匹配实盘候选', 'Weapon DPS not collected; no listing candidate', '武器 DPS 未採集，無法匹配實盤候選');
    }
    return text(locale, '实盘价未采集：checkup 无该槽候选', 'Listing price not collected: no checkup candidate', '實盤價未採集：checkup 無該槽候選');
  };

  return (
    <section className="lg:col-span-12 rounded-lg border border-[#2a3147] bg-[#101521] p-3 space-y-2 min-w-0" data-testid="gear-compare-section">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-amber-200 text-[12.5px] font-semibold">
          <GitCompareArrows className="w-4 h-4" />
          {text(locale, '双 BD 逐槽对比（我的 vs 终极 BD）', 'Slot-by-slot compare (mine vs endgame)', '雙 BD 逐槽對比（我的 vs 終極 BD）')}
        </div>
        <span className="text-[10.5px] text-zinc-500">
          {text(locale, '数据：equip-compare.json + prices.json + checkup.json', 'Data: equip-compare.json + prices.json + checkup.json', '資料：equip-compare.json + prices.json + checkup.json')}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400 border border-[#232b3d] rounded px-2 py-1">
        <span className="text-zinc-500">{text(locale, '全 BD 差距：', 'Whole-build gap:', '全 BD 差距：')}</span>
        {banner.length === 0 && <span className="text-zinc-500">{text(locale, '未采集', 'Not collected', '未採集')}</span>}
        {banner.map((b) => (
          <span key={b.label} className="whitespace-nowrap">
            {b.label}{' '}
            <b className={b.d == null ? 'text-zinc-500' : b.d >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
              {b.d == null ? '—' : `${b.d >= 0 ? '+' : ''}${Math.round(b.d)}`}
            </b>
          </span>
        ))}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[1080px]" data-testid="gear-compare-table">
          <thead>
            <tr className="text-[10.5px] text-zinc-500">
              <th className="py-1 pr-2 font-normal w-[62px]">{text(locale, '槽位', 'Slot', '槽位')}</th>
              <th className="py-1 pr-2 font-normal">{text(locale, '我的', 'Mine', '我的')}</th>
              <th className="py-1 pr-2 font-normal">{text(locale, '终极 BD', 'Endgame', '終極 BD')}</th>
              <th className="py-1 pr-2 font-normal w-[185px]">{text(locale, '差在哪', 'Where it differs', '差在哪')}</th>
              <th className="py-1 pr-2 font-normal w-[152px] align-top">
                {text(locale, '聚合价', 'Aggregate', '聚合價')}
                <div className="text-[9.5px] text-zinc-600 font-normal">prices.json · poe.ninja</div>
              </th>
              <th className="py-1 font-normal w-[158px] align-top">
                {text(locale, '实盘价', 'Listing', '實盤價')}
                <div className="text-[9.5px] text-zinc-600 font-normal">checkup.json · trade2 候选</div>
              </th>
            </tr>
          </thead>
          <tbody>
            {SLOTS.map((slot) => {
              const row = bySlot.get(slot);
              const badge = row?.verdict ? VERDICT_LABEL[row.verdict] : null;
              const dual = buildDualPrice(slot, prices, checkup?.items);
              const tooltip = dual.mismatch && dual.aggregate && dual.actual
                ? text(
                    locale,
                    `两源不一致：聚合 ${dual.aggregate.display} / 实盘 ${dual.actual.display}（价差 ${dual.diffPct ?? 0}%）`,
                    `Sources disagree: aggregate ${dual.aggregate.display} / listing ${dual.actual.display} (${dual.diffPct ?? 0}% apart)`,
                    `兩源不一致：聚合 ${dual.aggregate.display} / 實盤 ${dual.actual.display}（價差 ${dual.diffPct ?? 0}%）`,
                  )
                : undefined;
              return (
                <tr key={slot} className="border-t border-[#1d2434] align-top" data-testid={`gear-row-${slot}`} data-price-mismatch={dual.mismatch === null ? 'unknown' : String(dual.mismatch)}>
                  <td className="py-1.5 pr-2 text-[11.5px] text-zinc-300 whitespace-nowrap">{slot}</td>
                  <td className="py-1.5 pr-2"><SideCell side={row?.self} locale={locale} /></td>
                  <td className="py-1.5 pr-2"><SideCell side={row?.ref} locale={locale} /></td>
                  <td className="py-1.5 pr-2 text-[10.5px] text-zinc-400">
                    {badge && (
                      <span className={`inline-block mr-1 px-1.5 py-0.5 rounded border text-[10px] ${badge.tone}`}>
                        {text(locale, badge.zh, badge.en, badge.zhTw)}
                      </span>
                    )}
                    {row?.reason ? row.reason : text(locale, '未采集', 'Not collected', '未採集')}
                  </td>
                  <td className="py-1.5 pr-2" data-testid={`price-aggregate-${slot}`}>
                    {dual.aggregate ? (
                      <div>
                        <div className="text-[11.5px] text-zinc-100 font-medium whitespace-nowrap">{dual.aggregate.display}</div>
                        <div className="text-[10px] text-zinc-500 whitespace-nowrap" data-testid={`price-aggregate-time-${slot}`}>{formatPriceTimestamp(dual.aggregate.capturedAt)}</div>
                      </div>
                    ) : (
                      <div>
                        <div className="text-[11px] text-zinc-500">{text(locale, '未采集', 'Not collected', '未採集')}</div>
                        {dual.aggregateMissing && <div className="text-[9.5px] text-zinc-600 leading-snug">{missingAggregateNote(slot, dual.aggregateMissing)}</div>}
                      </div>
                    )}
                  </td>
                  <td className="py-1.5" data-testid={`price-actual-${slot}`}>
                    {dual.actual ? (
                      <div>
                        <div className="flex items-center gap-1">
                          <span className="text-[11.5px] text-zinc-100 font-medium whitespace-nowrap">{dual.actual.display}</span>
                          {dual.mismatch && (
                            <span role="img" aria-label={tooltip} title={tooltip} data-testid={`price-mismatch-${slot}`} className="text-amber-300 text-[10px] leading-none cursor-help">▲</span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-500 whitespace-nowrap" data-testid={`price-actual-time-${slot}`}>{formatPriceTimestamp(dual.actual.capturedAt)}</div>
                      </div>
                    ) : (
                      <div>
                        <div className="text-[11px] text-zinc-500">{text(locale, '未采集', 'Not collected', '未採集')}</div>
                        {dual.actualMissing && <div className="text-[9.5px] text-zinc-600 leading-snug">{missingActualNote(slot, dual.actualMissing)}</div>}
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="text-[10px] text-zinc-500">
        {text(locale, '聚合价与实盘价是两份不同时点的快照：各自带报价时间，不合并、不平均；黄三角 = 两源价差超过 5%。', 'Aggregate and listing prices are separate snapshots with their own timestamps; they are never merged or averaged. Yellow triangle = sources differ by more than 5%.', '聚合價與實盤價是兩份不同時點的快照：各自帶報價時間，不合併、不平均；黃三角 = 兩源價差超過 5%。')}
      </div>
    </section>
  );
}
