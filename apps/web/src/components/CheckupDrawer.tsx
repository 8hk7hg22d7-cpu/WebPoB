/**
 * 流放PoB2 · 体检抽屉（issue #39 的 B）
 *
 * 右下角圆钮 → 展开「最该改的三件事」。数据来自我们自己的体检服务：
 *   GET /api/fixes -> { ok, runId, character, league, basis, fixes: [{ slot, label, min, headline, action, trade2 }] }
 *
 * 三条上限、顺序即 gaps.json 的权重顺序；报价与链接都以 poe.ninja 为基准。
 * 只做加法：不改上游任何组件，不改 calc/data。
 */
import { useCallback, useEffect, useState } from 'react';

const API_BASE: string =
  (import.meta as unknown as { env?: Record<string, string> }).env?.VITE_CHECKUP_API || 'http://127.0.0.1:8787';

type Fix = {
  slot: string | null;
  stat: string | null;
  label: string | null;
  min: number | null;
  headline: string | null;
  action: string | null;
  trade2: string | null;
};

type FixesPayload = {
  ok: boolean;
  runId: string | null;
  character: string | null;
  league: string | null;
  basis: string | null;
  fixes: Fix[];
};

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'offline' }
  | { kind: 'ready'; data: FixesPayload };

const STATUS_TEXT: Record<string, string> = {
  offline: '体检服务没启动（另开终端跑 node web/server.mjs）',
  empty: '还没有跑过体检',
};

export function CheckupDrawer() {
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<State>({ kind: 'idle' });

  const load = useCallback(async () => {
    setState({ kind: 'loading' });
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(`${API_BASE}/api/fixes`, { signal: ctrl.signal });
      clearTimeout(timer);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = (await res.json()) as FixesPayload;
      setState({ kind: 'ready', data });
    } catch {
      setState({ kind: 'offline' });
    }
  }, []);

  useEffect(() => {
    if (open && state.kind === 'idle') void load();
  }, [open, state.kind, load]);

  const count = state.kind === 'ready' ? state.data.fixes.length : 0;
  const runId = state.kind === 'ready' ? state.data.runId : null;

  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {open ? (
        <div className="pointer-events-auto w-[360px] max-w-[calc(100vw-32px)] overflow-hidden rounded-lg border border-amber-500/30 bg-[#17120a] text-[12.5px] shadow-2xl">
          <div className="flex items-center gap-2 border-b border-amber-500/20 px-3 py-2">
            <span className="h-2 w-2 rounded-full bg-[#f88820]" />
            <span className="font-semibold text-[#f8c060]">流放PoB2 · 最该改的三件事</span>
            <span className="ml-auto text-[11px] text-amber-200/60">以 poe.ninja 为准</span>
          </div>

          {state.kind === 'loading' ? <div className="px-3 py-3 text-amber-200/70">读取中…</div> : null}
          {state.kind === 'offline' ? <div className="px-3 py-3 text-amber-200/70">{STATUS_TEXT.offline}</div> : null}
          {state.kind === 'ready' && count === 0 ? (
            <div className="px-3 py-3 text-amber-200/70">{STATUS_TEXT.empty}</div>
          ) : null}

          {state.kind === 'ready' && count > 0
            ? state.data.fixes.map((f, i) => (
                <div key={`${f.slot}-${i}`} className="border-b border-amber-500/10 px-3 py-2 last:border-b-0">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[11px] text-amber-200">{f.slot || '—'}</span>
                    <span className="text-amber-100/90">{f.label || f.stat || ''}</span>
                    {f.min != null ? <span className="ml-auto text-[11px] text-amber-200/70">缺 {f.min}</span> : null}
                  </div>
                  {f.action ? <div className="mt-1 leading-relaxed text-amber-100/80">{f.action}</div> : null}
                  {f.trade2 ? (
                    <a
                      className="mt-1 inline-block text-[11px] text-[#f8c060] underline decoration-dotted hover:text-[#ffd479]"
                      href={f.trade2}
                      target="_blank"
                      rel="noreferrer"
                    >
                      去 trade2 搜这条 ↗
                    </a>
                  ) : null}
                </div>
              ))
            : null}

          <div className="flex items-center gap-2 border-t border-amber-500/20 px-3 py-2 text-[11px] text-amber-200/70">
            <span>{state.kind === 'ready' && state.data.character ? `${state.data.character}` : ''}</span>
            {runId ? (
              <a className="ml-auto text-[#f8c060] underline decoration-dotted" href={`${API_BASE}/api/report?id=${runId}`} target="_blank" rel="noreferrer">
                完整报告 ↗
              </a>
            ) : null}
            <button className="rounded border border-amber-500/30 px-2 py-0.5 hover:bg-amber-500/15" onClick={() => void load()} type="button">
              刷新
            </button>
          </div>
        </div>
      ) : null}

      <button
        className="pointer-events-auto flex h-12 items-center gap-2 rounded-full bg-[#f88820] px-3 text-[12.5px] font-semibold text-[#2a1600] shadow-lg hover:bg-[#ff9b3d]"
        onClick={() => setOpen((v) => !v)}
        type="button"
        title="最该改的三件事"
      >
        <span className="grid h-5 w-5 place-items-center rounded-full bg-[#2a1600]/15 text-[12px]">!</span>
        {open ? '收起' : '体检建议'}
        {count > 0 ? <span className="rounded-full bg-[#2a1600]/20 px-1.5 text-[11px]">{count}</span> : null}
      </button>
    </div>
  );
}
