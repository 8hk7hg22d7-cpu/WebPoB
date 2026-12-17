# #76 第二刀：PoE2 1.0 天赋树与旧 BD 迁移拦截

## 改动

- 官方树切换：`manifest.json` 的 PoE2 `latestTreeVersion` 改为 `1_0`，新增 `poe2-tree-1_0.json`；core 默认版本同步改为 `1_0`，不删除历史 `0_5` 数据。
- 数据契约：1,327,975 B，5,197 个精简节点（4,963 个主节点 + 234 个 shadow）、1,827 个 group；主节点的边全部双向补齐，`sync-webpob-tree.mjs --check` 报告 `asymmetricEdges: 0` 且无悬空边。
- 旧 BD 拦截：新增 `legacyTreeGuard.ts`。PoE2 构建声明非 `1_0` 版本时抛出 `POE2_LEGACY_TREE_VERSION`，提示“这个 BD 是 0.5 的，1.0 天赋树已变，需手动迁移”；没有版本号或 PoE1 构建不受影响。
- 拦截范围：PoB 码 / XML 导入（主线程与 Worker）、经典模板、角色官服/WeGame 导入、JSON 导入、BD 库加载、本地旧状态恢复，统一在 `replaceBuild` 前校验；失败不写入构建、不清空已选天赋点。
- 导出与文案：构建卡片动态读取版本号；旧模板的“POE 2 · 0.5”标签改为“旧版 · 需迁移”；错误文案支持 zh-CN / en / zh-TW。
- 不改计算口径：未把任何 0.5 数值套到 1.0，也不为旧 BD 猜点位。

## 自动化验证

- 上游工具链：`optimizer` commit `e43b3af`（`feat(#76): switch optimizer analysis to PoE2 1.0 tree`），树转换/双向边/文件名契约单测 44 项通过，`sync-webpob-tree.mjs --check` 通过。
- 前端：`pnpm typecheck` 通过；`pnpm test` 通过 **123 个测试文件 / 2,874 项测试**；`pnpm build` 通过。
- 浏览器实测（1,600×1,000）：默认 PoE2 样例显示 `v1_0 · 4,496 nodes`，全树视图、加减缩放 / 滚轮缩放、拖拽、点选与已点高亮蓝线均正常；控制台异常、error 日志、console error 均为 0。
- 旧版负控：PoE2 0.5 经典模板点击后显示迁移提示，页面不切到旧树，原构建仍为 `v1_0` 且已点天赋保持不变；随后切回天赋页头部仍为 `v1_0 · 4,496 nodes`。

## 浏览器截图与数据

1. [全树视图：v1_0](01-whole-tree-1_0.png)
2. [缩放、拖拽后的已点高亮与蓝线](02-allocated-zoom-1_0.png)
3. [0.5 旧模板手动迁移提示](03-legacy-0_5-migration-notice.png)
4. [CDP 实测数据](capture-report.json)

## 部署边界

本次仅在分支交付并验证本地构建，不触碰线上 Worker（Cloudflare Workers Builds 仍为红）；合并与部署由后续流程决定。
