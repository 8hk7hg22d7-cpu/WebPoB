import { describe, expect, it } from 'vitest';
import { filterRefTreeEdges, type RefEdgeEndpoints } from './refTreeEdges';

const edge = (a: number, b: number): RefEdgeEndpoints => ({ a: { id: a }, b: { id: b } });

describe('filterRefTreeEdges (#63)', () => {
  it('keeps an edge whose two endpoints are both reference nodes', () => {
    const refIds = new Set(['1', '2']);
    expect(filterRefTreeEdges([edge(1, 2)], refIds)).toEqual([edge(1, 2)]);
  });

  it('drops a pathfinding bridge with one endpoint outside the reference set', () => {
    const refIds = new Set(['1', '2']);
    const bridge = edge(2, 9); // 9 是 BFS 用来「连通」的过路节点
    expect(filterRefTreeEdges([edge(1, 2), bridge], refIds)).toEqual([edge(1, 2)]);
  });

  it('drops edges with both endpoints outside the reference set', () => {
    const refIds = new Set(['1']);
    expect(filterRefTreeEdges([edge(7, 8)], refIds)).toEqual([]);
  });

  it('matches numeric node ids against string ref ids', () => {
    const refIds = new Set(['535', '4500']);
    expect(filterRefTreeEdges([edge(535, 4500)], refIds)).toEqual([edge(535, 4500)]);
  });

  it('returns nothing for an empty reference set', () => {
    expect(filterRefTreeEdges([edge(1, 2), edge(2, 3)], new Set())).toEqual([]);
  });

  it('machine invariant: every drawn edge has both endpoints in refIds', () => {
    const refIds = new Set(['10', '11', '12']);
    const edges = [edge(10, 11), edge(11, 12), edge(12, 99), edge(99, 10), edge(50, 51)];
    const kept = filterRefTreeEdges(edges, refIds);
    expect(kept.length).toBe(2);
    for (const e of kept) {
      expect(refIds.has(String(e.a.id))).toBe(true);
      expect(refIds.has(String(e.b.id))).toBe(true);
    }
  });

  it('leaves a genuine gap (no bridge) instead of reconnecting clusters', () => {
    // 两个参照集群 {1,2} 与 {8,9}，中间 3-7 未被参照 BD 点亮。
    const refIds = new Set(['1', '2', '8', '9']);
    const edges = [edge(1, 2), edge(2, 3), edge(3, 7), edge(7, 8), edge(8, 9)];
    expect(filterRefTreeEdges(edges, refIds)).toEqual([edge(1, 2), edge(8, 9)]);
  });
});
