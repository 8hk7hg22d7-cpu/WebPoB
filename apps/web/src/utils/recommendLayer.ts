/**
 * #63 第三层：本项目推荐（自算，非官方数据）。
 *
 * 规则（用户 00:14 铁律 + 00:18 口径）：
 * - 推荐层只画「推荐节点 − 我的已点」，已经点亮的节点不再涂紫；
 * - 边只取官方 adjacency 里两端都在这一层集合内的真边，不寻路、不跨层连线；
 * - 空集合返回空，不做任何推断。
 */

export interface RecommendEdgeEnd {
  readonly id: number | string;
}

export interface RecommendEdgeLike {
  readonly a: RecommendEdgeEnd;
  readonly b: RecommendEdgeEnd;
}

export interface RecommendNodeLike {
  readonly id: number | string;
}

export interface RecommendLayer<N extends RecommendNodeLike, E extends RecommendEdgeLike> {
  /** 推荐节点里、去掉我已点之后剩下的差异部分 */
  readonly nodes: readonly N[];
  /** 两端都在 nodes 集合内的官方边 */
  readonly edges: readonly E[];
  /** 推荐里本来就已经点掉的节点（不涂紫，仅用于回帖/导出核对） */
  readonly alreadyAllocated: readonly string[];
}

/**
 * 计算推荐层：先做「推荐 − 已点」，再只保留两端都在集合内的官方边。
 * 这是纯函数，便于单测与回帖里的「边子集关系」举证。
 */
export function buildRecommendLayer<N extends RecommendNodeLike, E extends RecommendEdgeLike>(
  edges: readonly E[],
  recommended: readonly N[],
  allocatedIds: Iterable<string | number>,
): RecommendLayer<N, E> {
  const allocated = new Set<string>();
  for (const id of allocatedIds) allocated.add(String(id));

  const alreadyAllocated: string[] = [];
  const nodes: N[] = [];
  for (const node of recommended) {
    if (allocated.has(String(node.id))) alreadyAllocated.push(String(node.id));
    else nodes.push(node);
  }

  const nodeIds = new Set<string>(nodes.map((node) => String(node.id)));
  const kept = edges.filter((edge) => {
    const a = edge?.a;
    const b = edge?.b;
    if (!a || !b || a.id === undefined || b.id === undefined) return false;
    return nodeIds.has(String(a.id)) && nodeIds.has(String(b.id));
  });

  return { nodes, edges: kept, alreadyAllocated };
}
