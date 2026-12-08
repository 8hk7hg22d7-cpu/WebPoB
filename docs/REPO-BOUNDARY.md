# REPO-BOUNDARY — 两个仓库的分工（谁的东西放哪）

> 一句话：**用户能看到的界面只活在 WebPoB；数据、分析、报告只活在 poe2-bd-optimizer。**
> 违反这条的典型：#70 把主题系统写进 8787 原型（用户根本看不到）；此前也出现过把分析结论只写进 markdown、却不改页面。

## 1. 两半

| 仓库 | 角色 | 线上 | 允许放什么 |
|---|---|---|---|
| `poe2-bd-optimizer`（私有） | 数据与分析 | 无 | 游戏数据快照、抓取脚本、分析/校验脚本、报告、交接文档、issue 流程资产 |
| `WebPoB`（公开 fork，MIT） | 产品前端 | https://liufangpob2.8hk7hg22d7.workers.dev | 唯一允许写 UI / 交互 / 主题 / 页面逻辑的地方（`apps/web`） |

## 2. 目录归属（判据）

- `poe2-bd-optimizer/data/*`：数据契约（bd / checkup / gaps / prices / compare / equipped…），分析产物的唯一事实源。
- `poe2-bd-optimizer/tools/*`：生成上述 JSON、回帖、上传的脚本（`make-ai-report.mjs`、`make-equip-compare.mjs`、`parse-items.mjs`…）。
- `poe2-bd-optimizer/reports/*`、`docs/*`：人读报告与交接。
- `poe2-bd-optimizer/src/*`、`test/*`：数据层 / 抓取 / 校验逻辑。
- `poe2-bd-optimizer/web/*`：**冻结原型（8787）**，只作历史参考；任何新 UI 不得写入。
- `WebPoB/apps/web/*`：产品页面（主题、天赋树、双 BD 对照、侧栏……）。
- `WebPoB/packages/*`：纯 TS 计算 / 编解码 / 数据契约 / i18n（引擎层）。
- `WebPoB/docs/*`：部署/发布记录与截图证据。

## 3. 三条判定（动手前）

1. 这段代码用户能在浏览器里看到吗？是 → `WebPoB/apps/web`；否 → 数据仓。
2. 产出是文件 / JSON / 报告吗？是 → `poe2-bd-optimizer`（`data/`、`reports/`）。
3. 页面需要这份数据吗？两步走：数据仓先定稿并 commit；再由 WebPoB 以静态 JSON（如 `apps/web/public/data/compare.json`）或接口读取。**不要跨仓直接读本地路径。**

## 4. 常见做错的地方

- 把主题 / 样式 / 组件写进 `poe2-bd-optimizer/web/`（#70）——用户看不到，等于白做。
- 把分析结论只写进 markdown，却不落到 `data/*.json`、也不接到页面。
- 在数据仓 `test/` 里做 UI 断言；或在 WebPoB 里写抓取 / 账号 / 交易逻辑。
- 把 `_ext/`（第三方源码、PoB 引擎、fork 工作区）当产品目录提交或部署。

## 5. 工作区与提交

- 每个克隆 / 工作树先 `git remote -v` + `git status` 确认；别在 `_ext/WebPoB-*` 之间混用分支。
- 数据仓改完：跑 `test/` 自检 + 在 issue 附报告；WebPoB 改完：`pnpm typecheck && pnpm build`（UI 改动需截图）。
- `WebPoB` 的 `main` 合并即触发 Workers Builds → 线上；不确定时先推 `v2-ui` 等分支，验证后再合。

## 6. 例外与许可

- 临时复现 / 探针脚本放 `_x2/` 或 `D:\poe2对话\_ext\`，不入库。
- `WebPoB` 为 MIT；第三方（pob-redux、poe2brain、pob4agents）按各自许可，只在注释里写取用来源，不整段拷贝受限代码。

---
最后更新：2026-12-09（lead）· 维护：改分工先改本文，再改 `AGENTS.md` 顶部指针。
