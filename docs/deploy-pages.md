# WebPoB fork 构建与部署（Cloudflare Pages）

Fork: https://github.com/8hk7hg22d7-cpu/WebPoB （上游 `zhnpeng/WebPoB`，MIT；LICENSE 与版权声明原样保留）

## 构建配置（Cloudflare Pages 直接照抄）

```
Node: 22
Build command: pnpm install && pnpm --filter @webpob/web build
Output dir: apps/web/dist
```

> - 本机实测：Node **22.22.2**、pnpm **10.32.1**（`corepack prepare pnpm@10.32.1 --activate`）。Cloudflare Pages 自带 pnpm，Node 选 22 即可；如需锁定版本，在 Pages 环境变量里加 `NODE_VERSION=22.22.2`。
> - 首次构建会执行 `tsc -p tsconfig.json --noEmit && vite build`，本机耗时约 25 秒（1772 modules）。
> - 产物 `apps/web/dist`：120 个文件、约 **38.04 MB**（大头是 `data/poe1-gems.json` 6.52MB、`data/poe2-gems.json` 2.54MB、`assets/calc.worker-*.js` 1.99MB、`data/timeless/*.bin`）；Cloudflare Pages 单次发布上限 20,000 文件 / 25MB 单文件，均未触及，整体体积在免费额度内。
> - `robots.txt`/`_headers` 等非必需；站点是纯 SPA，Cloudflare Pages 对未知路径默认回退 `index.html`，无需额外 rewrite。

## 本地验证

- 本机没有 `python`，用等价 Node 静态服务器验证：
  `node <static-server.js> apps/web/dist` → `http://127.0.0.1:8080/` 返回 HTTP 200（4,045B index.html）。
- 截图：`docs/site-local-verify.png`（Edge headless 1440×900，页面完整渲染：左侧属性面板 / 中间 Canvas 天赋树 / PoE1·PoE2 双 tab / 简中）。

## 上线三步（需要你本人点授权，我不代填任何凭据）

1. 打开 Cloudflare Pages → **Connect to Git** → 授权 GitHub 并选择仓库 `8hk7hg22d7-cpu/WebPoB`。
2. Framework preset 选 **Vite**（或 None），填入上面的三行（Node / Build command / Output dir）。
3. 点 **Deploy**，等构建完成，拿到 `xxx.pages.dev` 域名；之后每次 push 到 `main` 会自动重新发布。

> 若想自定义域名：Pages 项目 → Custom domains → 添加并按其提示配 DNS；不需要现在做。

## 许可与红线

- 上游为 MIT：保留 `LICENSE` 与原版权声明即可商用/改动。
- 本 fork 只新增 `docs/`（本文与截图），**未改动** `packages/calc`、`packages/i18n`、`data/` 任何一行。
- 不注册账号、不绑卡、不用任何 token 代建 Pages 项目；部署授权动作由用户完成。
