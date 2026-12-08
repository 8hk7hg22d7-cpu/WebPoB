import { describe, expect, it } from 'vitest';
import { buildRecommendLayer, type RecommendEdgeLike } from './recommendLayer';

type Node = { id: string; name: string };
type Edge = { a: { id: string }; b: { id: string } };

const node = (id: string): Node => ({ id, name: `n${id}` });
const edge = (a: string, b: string): Edge => ({ a: { id: a }, b: { id: b } });

const edges: Edge[] = [edge('1', '2'), edge('2', '3'), edge('3', '4'), edge('4', '5'), edge('1', '4')];

describe('buildRecommendLayer', () => {
  it('推荐节点先去掉已点，只留差异部分', () => {
    const layer = buildRecommendLayer(edges, [node('1'), node('2'), node('3')], ['1']);
    expect(layer.nodes.map((n) => n.id)).toEqual(['2', '3']);
    expect(layer.alreadyAllocated).toEqual(['1']);
  });

  it('只保留两端都在推荐集合里的官方边（含负控：端点不在集合的边必须被滤掉）', () => {
    const layer = buildRecommendLayer(edges, [node('1'), node('2'), node('3')], []);
    expect(layer.edges).toEqual([edge('1', '2'), edge('2', '3')]);
    expect(layer.edges.map((e) => [e.a.id, e.b.id])).not.toContainEqual(['3', '4']);
  });

  it('推荐节点与我已点之间的边不算推荐层（不跨层）', () => {
    // 推荐 2,3；我已点 4 → 3-4 这条边一端不属于推荐层
    const layer = buildRecommendLayer(edges, [node('2'), node('3')], ['4']);
    expect(layer.edges).toEqual([edge('2', '3')]);
  });

  it('不加寻路补边：缺一条官方边时不会凭空出现连线', () => {
    const withGap = [edge('1', '2'), edge('3', '4')]; // 2-3 缺失
    const layer = buildRecommendLayer(withGap, [node('1'), node('2'), node('3'), node('4')], []);
    expect(layer.edges).toEqual(withGap);
    expect(layer.edges).toHaveLength(2);
  });

  it('空推荐集合返回空层', () => {
    const layer = buildRecommendLayer(edges, [], []);
    expect(layer.nodes).toEqual([]);
    expect(layer.edges).toEqual([]);
  });

  it('推荐集合全在已点里时返回空层（没有差异可涂）', () => {
    const layer = buildRecommendLayer(edges, [node('1'), node('2')], ['1', '2']);
    expect(layer.nodes).toEqual([]);
    expect(layer.edges).toEqual([]);
    expect(layer.alreadyAllocated).toEqual(['1', '2']);
  });

  it('string / number id 混用也按字符串比较（树数据两种都会出现）', () => {
    const numeric = [{ a: { id: 1 }, b: { id: 2 } }] as unknown as RecommendEdgeLike[];
    const layer = buildRecommendLayer(numeric, [{ id: '1' }, { id: 2 }], new Set<number>([9]));
    expect(layer.nodes.map((n) => String(n.id))).toEqual(['1', '2']);
    expect(layer.edges).toHaveLength(1);
  });
});
