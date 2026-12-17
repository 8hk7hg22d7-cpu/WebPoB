# #75 双价展示 —— 交付记录

分支：`feat/issue75-dual-price`，基于 #76 第二刀的 `9a71a9c`。

## 改了什么

- 在装备页补上可独立交付的「双 BD 逐槽对比」表（9 槽，5 列 + 双价格列），并挂载到 `ItemsTab` 的全宽网格行。
- 新增 `utils/priceCompare.ts`：统一用 exalted 做数值比较，显示时保留各自原始口径；聚合价取 `prices.json` 的 `medianDiv / currencyRatesDiv.exalted`，实盘价取 `checkup.json` 的 `items[].priceExalted`。
- 两列始终同时存在、各自带 UTC 报价时间；价差超过 5% 时在实盘价格旁显示黄三角及完整 `title` 说明；一源缺失只显示「未采集」，绝不互相顶替。
- 戒指 1/2 没有聚合价时，明确提示「聚合价缺失：prices.json 未覆盖戒指槽」；武器两侧均未采集，并注明 DPS 未采集、无法匹配实盘候选。
- 数据来自 optimizer 的原始静态快照（`prices.json` / `equip-compare.json` 由 worktree 的 `data/` 原样复制，`checkup.json` 保留 clean branch 原内容），只做了 manifest hash 登记；未新增 npm 依赖。

## 怎么验证

1. `pnpm typecheck`：exit 0。
2. `pnpm test`：124 个测试文件全部通过，共 2879 个测试（含新增 `priceCompare.test.ts` 5 个双价规则测试）。
3. `pnpm build`：exit 0。
4. 真实 Edge 无头浏览器打开 clean 构建预览（1600×1400）：
   - 表头同时出现 `聚合价` 与 `实盘价`，9 槽齐全；
   - 胸甲：聚合 `1 ex · 12-07 07:31Z` / 实盘 `5 ex · 12-06 12:32Z`，黄三角 tooltip「两源不一致：聚合 1 ex / 实盘 5 ex（价差 80.3%）」；
   - 项链：聚合 `40 ex · 12-07 07:31Z` / 实盘 `2 ex · 12-06 12:32Z`，黄三角「价差 95%」；
   - 基线黄三角共 2 个；其它 7 槽按规则显示单源或未采集；
   - 页面正文无「实时 / 刚刚 / realtime / live」；0 console error、0 exception、0 failed request；
   - 自证截图：`docs/compare-dual-price.png`。
5. 价格改动负控（证明页面真在比对、不是写死三角）：只修改构建产物 `apps/web/dist/data/prices.json` 的胸甲 `medianDiv` 为 `0.010145`（= 5 ex × 0.002029），强刷后页面从网络读到新值，胸甲聚合价显示 `5 ex`、与实盘 5 ex 一致，黄三角消失，总数 `2 → 1`（只剩项链）；恢复该文件并刷新后，胸甲恢复 `1 ex` + ▲，总数 `1 → 2`。源码 `apps/web/public/data/prices.json` 全程未改。完整 JSON 见 `docs/issue75/capture-report.json` 与 `capture-run.log`。

## 尚未覆盖

- 冰抗「poe.ninja 29% / 本机 4%」的双值抗性展示本轮未做：当前 clean 分支演示构建的本机计算值（冰抗 44%）与 checkup 的角色快照（冰抗 29%）不是同一份角色状态，且 checkup 中没有完整的火/电/混沌双源字段；需要先确认双源口径，不能用示例数硬编码。
- 完整 `pnpm test:e2e:ninja` 本轮未重跑（上一轮本地 orphan 的尝试也未跑完）；本轮替代证据为上面的真实浏览器交互探针 + 全量单测/构建。
