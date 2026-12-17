# PoE2 1.0 天赋树坐标修复（移植官方 PoB2）

## 结论

界面现在使用与 **PathOfBuildingCommunity/PathOfBuilding-PoE2** 相同的 1.0 天赋树坐标。
之前的错误不是渲染器，而是数据生成把 1.0 的 `groups` 转成了 0-based 数组，而节点的
`group` 仍是 1-based，导致每个节点拿到了相邻组的坐标；同时 y 轴和轨道角度公式与
PoB2 不一致。修复后 4,964 个主节点、1,828 个组的坐标与官方公式逐项一致。

## 上游

- 仓库：<https://github.com/PathOfBuildingCommunity/PathOfBuilding-PoE2>（`dev`）
- 提交：`01b8050f86f9bb5ec4680b0e27106b343ed95b48`
- 文件：`src/TreeData/1_0/tree.lua`
- 坐标公式来自 `src/Classes/PassiveTree.lua` 的 `ProcessNode`：
  - `x = group.x + sin(angle) * orbitRadius`
  - `y = group.y - cos(angle) * orbitRadius`
- 轨道角度取 `orbitAngles[orbit][orbitIndex]`，半径取 `orbitRadii[orbit]`。

## 改动

1. 解析器把 1.0 的连续整数键 `groups` 还原为以 1-based id 为键的对象。
2. 数据生成按 PoB2 的轨道坐标公式计算节点位置，不再翻转 y 轴。
3. 重新生成 `apps/web/public/data/poe2-tree-1_0.json`，并更新 manifest 哈希。
4. 新增回归断言：节点 #4（Shock Chance）必须落在 `group=1330`，且该组坐标为
   官方值 `(3249.41, 4552.82)`。

## 验证

| 检查 | 结果 |
| --- | --- |
| 官方公式逐节点比对 | 4,964 个主节点，最大坐标误差 0（按圆整后的整数比较） |
| 组坐标比对 | 1,828 个组，不一致 0 |
| 紧凑树结构 | 5,198 个节点（含 234 个 shadow）；`asymmetricEdges=0`、`danglingEdges=0` |
| 主图连线 | 6,000 条双向边；95% 分位 815.3，99% 分位 1,335；超过 3,000 的 26 条全部是飞升节点到职业起点的连接 |
| 解析器回归测试 | 28 passed, 0 failed |
| WebPoB `pnpm typecheck` | exit 0 |
| WebPoB `pnpm test` | 123 files / 2,874 tests passed |
| WebPoB `pnpm build` | exit 0 |
| 真实 Edge 打开预览（1600×1000） | `v1_0 · 4,495 nodes`；缩放、框选已点、全景可用；console error / exception / failed request 全为 0 |

## 截图与抓取记录

- `01-whole-tree-pob2-coordinates.png`：全景。树是完整的圆形轮盘，已点路径是一个连通子图。
- `02-allocated-pob2-coordinates.png`：框选已点。扇形节点、环线与金色已点高亮、蓝色路径分离清楚。
- `capture-report.json`：相机参数、节点数、浏览器错误清单。
- `run-capture.mjs` / `cdp.mjs`：可复跑的 Edge CDP 抓取脚本（连接到已启动的 4173 预览）。

## 复跑

```bash
pnpm typecheck
pnpm test
pnpm build
# 在另一终端启动预览后：
pnpm --filter @webpob/web preview --host 127.0.0.1 --port 4173
cd docs/tree-port-pob2 && node run-capture.mjs
```

> 本修复只替换坐标与对应静态数据的哈希，不改动旧版拦截、导入路线或 0.5 数据文件。
