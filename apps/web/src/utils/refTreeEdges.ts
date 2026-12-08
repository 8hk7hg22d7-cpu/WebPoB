// #63 参照 BD 连线：天赋树是「图」不是「树」。
// 旧实现用 BFS 最小连通子树把参照 BD 的已点节点串起来，最短路会穿过无关集群，
// 屏幕上横跨半圈 → 用户看到的「乱连 / 瞎连」。
// 正确口径：只画两端都在「参照已点」集合里的真实相邻边；不连通就留断口。

export type RefEdgeEndpoints = {
  a: { id: number };
  b: { id: number };
};

/** Keep only tree edges whose two endpoints are both reference-allocated nodes. */
export function filterRefTreeEdges<T extends RefEdgeEndpoints>(
  edges: readonly T[],
  refIds: ReadonlySet<string>,
): T[] {
  return edges.filter(
    (edge) => refIds.has(String(edge.a.id)) && refIds.has(String(edge.b.id)),
  );
}
