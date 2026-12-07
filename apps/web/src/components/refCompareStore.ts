// #47 双 BD 对照：轻量外部 store，让 canvas 能订阅"参照角色独有的点"。
// 数据来源：public/data/compare.json（schema poe2bd/compare@1），只读。

export type RefCompareState = {
  onlyRef: string[];
  overlap: string[];
  source?: string;
};

let state: RefCompareState | null = null;
const listeners = new Set<() => void>();

export function getRefCompare(): RefCompareState | null {
  return state;
}

export function setRefCompare(next: RefCompareState | null): void {
  state = next;
  for (const fn of listeners) fn();
}

export function subscribeRefCompare(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

let bootstrapped = false;

/** 页面加载时拉一次 compare.json；没有该文件就当没开对照（不报错、不阻塞渲染）。 */
export async function bootstrapRefCompare(): Promise<void> {
  if (bootstrapped) return;
  bootstrapped = true;
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}data/compare.json`, { cache: 'no-store' });
    if (!res.ok) return;
    const json = await res.json();
    const onlyRef = Array.isArray(json?.diff?.tree?.onlyRef) ? json.diff.tree.onlyRef.map(String) : [];
    const overlap = Array.isArray(json?.diff?.tree?.overlap) ? json.diff.tree.overlap.map(String) : [];
    if (!onlyRef.length && !overlap.length) return;
    setRefCompare({
      onlyRef,
      overlap,
      source: String(json?.meta?.refCharacter?.account ?? 'compare.json'),
    });
    // eslint-disable-next-line no-console
    console.info(`[ref-compare] 参照独有 ${onlyRef.length} 点，重合 ${overlap.length} 点`);
  } catch {
    /* 对照数据缺失不影响主流程 */
  }
}
