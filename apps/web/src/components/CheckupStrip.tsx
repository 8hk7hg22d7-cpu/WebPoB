/**
 * 流放PoB2 · BD 体检（issue #35 的 A 项）
 *
 * 这一条**只做加法**：不改上游任何组件逻辑，只在顶栏下面插一条窄带。
 * 数据来自我们自己的体检服务（默认 http://127.0.0.1:8787）：
 *   GET /api/latest -> { ok, latest: { runId, character, level, league, gaps, ... }, runsInMemory }
 * 拿不到就显示「离线」，绝不阻塞或打断上游渲染。
 */
import { useEffect, useState } from 'react';

const API_BASE: string =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_CHECKUP_API || 'http://127.0.0.1:8787';

type LatestSummary = {
  runId: string;
  createdAt: string;
  character: string | null;
  level: number | null;
  league: string | null;
  gaps: number;
};

type State =
  | { status: 'loading' }
  | { status: 'offline' }
  | { status: 'online'; latest: LatestSummary | null; runs: number };

export function CheckupStrip() {
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    const ac = new AbortController();
    let alive = true;
    const timer = setTimeout(() => ac.abort(), 2500);
    fetch(`${API_BASE}/api/latest`, { signal: ac.signal })
      .then((r) => r.json())
      .then((j: { ok?: boolean; latest?: LatestSummary | null; runsInMemory?: number }) => {
        if (!alive) return;
        if (j?.ok) setState({ status: 'online', latest: j.latest ?? null, runs: j.runsInMemory ?? 0 });
        else setState({ status: 'offline' });
      })
      .catch(() => {
        if (alive) setState({ status: 'offline' });
      })
      .finally(() => clearTimeout(timer));
    return () => {
      alive = false;
      ac.abort();
      clearTimeout(timer);
    };
  }, []);

  const latest = state.status === 'online' ? state.latest : null;
  const who = latest?.character
    ? `${latest.character}${latest.level ? ` Lv.${latest.level}` : ''}`
    : null;

  return (
    <div className="flex items-center gap-2 px-3 py-1 text-[11px] leading-5 border-b border-amber-500/20 bg-[#17120a] text-amber-100/90 shrink-0">
      <span className="inline-block h-2 w-2 rounded-full bg-[#f88820]" />
      <span className="font-semibold text-[#f8c060]">流放PoB2 · BD 体检</span>
      {state.status === 'loading' && <span className="text-amber-200/60">连接中…</span>}
      {state.status === 'offline' && (
        <span className="text-amber-200/60">
          服务离线（未启动 <code className="text-amber-200/80">node web/server.mjs</code>）
        </span>
      )}
      {state.status === 'online' && (
        <span className="text-amber-200/70">
          {latest
            ? `上次体检：${who ?? '未知角色'}${latest.league ? ` · ${latest.league}` : ''} · 缺口 ${latest.gaps} 条`
            : '服务在线，还没有跑过体检'}
        </span>
      )}
      <a
        className="ml-auto rounded border border-amber-500/40 px-2 py-0.5 text-amber-200 hover:bg-amber-500/15"
        href={latest ? `${API_BASE}/api/report?id=${latest.runId}` : API_BASE}
        target="_blank"
        rel="noreferrer"
      >
        {latest ? '看完整报告 ↗' : '打开体检页 ↗'}
      </a>
    </div>
  );
}
