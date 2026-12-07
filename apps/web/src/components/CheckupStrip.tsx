/**
 * 流放PoB2 · BD 体检（顶栏下的窄条，issue #40 实体部分）
 *
 * 数据来源：构建产物内的静态文件 data/checkup.json。
 * 该文件由 poe2-bd-optimizer 仓库的 data/checkup.json 原样复制到
 * apps/web/public/data/，Vite 会把它带进 dist/data/。
 * 不再依赖 http://127.0.0.1:8787 的本地服务（那是上一版做法）。
 *
 * 渲染规则（来自 checkup.json 的 render / handoff 字段）：
 *   - 三条建议按 ranking.top3 的现有顺序；
 *   - 价格旁必须带 priceCapturedAt，禁止「实时 / 刚刚 / live」等词；
 *   - 任何 null 一律渲染「未采集」，不推算、不补 0；
 *   - 取不到数据时只在条内提示「未采集」，绝不影响上游页面渲染。
 */
import { useEffect, useState, type ReactNode } from 'react';

import { formatGap, gradeNumber, NUMBER_COLORS } from '../utils/numbers';

const BASE_URL: string =
  (import.meta as unknown as { env?: { BASE_URL?: string } }).env?.BASE_URL ?? '/';

const UNSAMPLED = '未采集';

type CheckupItem = {
  id: string;
  slot: string;
  label: string;
  current: number | null;
  target: number | null;
  gap: number | null;
  priceExalted: number | null;
  priceCapturedAt: string | null;
};

type CheckupData = {
  league?: string;
  character?: { name?: string | null; level?: number | null };
  ranking?: { top3?: string[] };
  items?: CheckupItem[];
  render?: { creditLine?: string };
};

type State =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'ready'; data: CheckupData; picks: CheckupItem[] };

function capturedAtLabel(iso: string | null): string {
  if (!iso) return UNSAMPLED;
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(iso);
  return m ? `${m[1]} ${m[2]}Z` : iso;
}

function valueLabel(item: CheckupItem): ReactNode {
  if (item.current != null && item.target != null) {
    const tone = gradeNumber({ kind: 'threshold', value: item.current, target: item.target });
    const gap = formatGap(item.current, item.target);
    const gapColor = gap.muted
      ? NUMBER_COLORS.muted
      : gap.tone === 'bad'
        ? NUMBER_COLORS.bad
        : NUMBER_COLORS.warn;
    return (
      <>
        <span style={{ color: tone.color }}>{item.current}</span>
        <span style={{ color: NUMBER_COLORS.muted }}>→</span>
        <span style={{ color: NUMBER_COLORS.neutral }}>{item.target}</span>
        {' · '}
        <span style={{ color: gapColor }}>{gap.text}</span>
      </>
    );
  }
  if (item.gap != null) return `缺 ${item.gap} · 当前值${UNSAMPLED}`;
  return UNSAMPLED;
}

export function CheckupStrip() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const ac = new AbortController();
    let alive = true;
    fetch(`${BASE_URL}data/checkup.json`, { signal: ac.signal })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((data: CheckupData) => {
        if (!alive) return;
        const byId = new Map((data.items ?? []).map((it) => [it.id, it]));
        const picks = (data.ranking?.top3 ?? [])
          .map((id) => byId.get(id))
          .filter((it): it is CheckupItem => Boolean(it));
        setState(picks.length ? { status: 'ready', data, picks } : { status: 'missing' });
      })
      .catch(() => {
        if (alive) setState({ status: 'missing' });
      });
    return () => {
      alive = false;
      ac.abort();
    };
  }, []);

  const data = state.status === 'ready' ? state.data : null;
  const who = data?.character?.name
    ? `${data.character.name}${data.character.level ? ` Lv.${data.character.level}` : ''}`
    : null;

  return (
    <div
      data-testid="checkup-strip"
      className="flex items-center gap-3 px-3 py-1 text-[11px] leading-5 border-b border-amber-500/20 bg-[#17120a] text-amber-100/90 shrink-0 overflow-x-auto whitespace-nowrap"
    >
      <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[#f88820]" />
      <span className="shrink-0 font-semibold text-[#f8c060]">流放PoB2 · BD 体检</span>
      {who && <span className="shrink-0 text-amber-200/60">· {who}</span>}
      {state.status === 'loading' && <span className="text-amber-200/60">读取本地体检数据…</span>}
      {state.status === 'missing' && (
        <span className="text-amber-200/60">未采集（缺少 data/checkup.json）</span>
      )}
      {state.status === 'ready' && (
        <div className="flex items-center gap-2">
          {state.picks.map((item, i) => (
            <span key={item.id} className="flex items-center gap-2">
              {i > 0 && <span className="text-amber-500/30">|</span>}
              <span className="rounded border border-amber-500/25 bg-amber-500/5 px-1.5">
                <b className="text-amber-100">
                  {item.slot} {item.label}
                </b>
                <span className="text-amber-200/75"> · {valueLabel(item)}</span>
                <span className="text-amber-200/55">
                  {' '}
                  · {item.priceExalted != null ? `${item.priceExalted}ex` : UNSAMPLED} · 采价{' '}
                  {capturedAtLabel(item.priceCapturedAt)}
                </span>
              </span>
            </span>
          ))}
        </div>
      )}
      <span className="ml-auto shrink-0 pl-3 text-amber-200/40">
        {data?.render?.creditLine ?? '数据：poe.ninja + 官方 trade2 · 报价时间见每条'}
      </span>
    </div>
  );
}
