# WebPoB fork 构建与部署（Cloudflare Workers 静态资源）

Fork: https://github.com/8hk7hg22d7-cpu/WebPoB （上游 `zhnpeng/WebPoB`，MIT；`LICENSE` 与版权声明原样保留）

**当前状态：已部署成功** —— `https://liufangpob2.8hk7hg22d7.workers.dev`
（Worker 名 `liufangpob2`，Version ID `57c1df2d-3663-4cb2-8efb-1d6e16916e4b`）

## 构建配置（Cloudflare Workers Builds 实测可用）

Cloudflare 新版控制台把「连接 Git 仓库」的新项目默认接到 **Workers Builds**（不是 Pages），填法：

```
Node: 22（Cloudflare 默认 nodejs@24 也可用）
Build command: pnpm install && pnpm --filter @webpob/web build
Deploy command: npx wrangler deploy
```

仓库根需要 `wrangler.jsonc`（Workers 静态资源模式下用它指定产物目录与 SPA 回退）：

```jsonc
{
  "name": "liufangpob2",
  "compatibility_date": "2026-12-07",
  "assets": {
    "directory": "./apps/web/dist",
    "not_found_handling": "single-page-application"
  }
}
```

## 踩过的坑：`_redirects` 与 Workers 冲突

- 上游 `apps/web/public/_redirects` 内容是 `/* /index.html 200`（Cloudflare **Pages** 的 SPA 规则）。
- Workers 静态资源会把它判成自循环：`Invalid _redirects configuration: Line 1: Infinite loop detected in this rule. ... [code: 100324]`，部署步骤直接失败（构建本身是成功的）。
- 修复：删除 `apps/web/public/_redirects`（commit `72f21df`），SPA 回退交给上面的 `not_found_handling: "single-page-application"`。第二次部署即成功。

## 本地构建验证

- 本机 Node **22.22.2**、pnpm **10.32.1**（`corepack prepare pnpm@10.32.1 --activate`）。
- `pnpm install --frozen-lockfile` → 126 包；`pnpm --filter @webpob/web build` → 1772 modules、约 25s。
- 产物 `apps/web/dist`：**120 个文件、约 38.04 MB**（大头 `data/poe1-gems.json` 6.52MB、`data/poe2-gems.json` 2.54MB、`assets/calc.worker-*.js` 1.99MB、`data/timeless/*.bin`）。
- 本机无 `python`，用 Node 静态服务器验证：`http://127.0.0.1:8080/` 返回 200。
- 截图：`docs/site-local-verify.png`（Edge headless 1440×900，页面完整渲染）。

## 访问性提示（中国大陆网络）

- 本机实测：`workers.dev` 域名 **DNS 被污染**（`nslookup` 返回 `31.13.90.19` / `2a03:2880:f10d:83:face:b00c:0:25de`，属 Facebook 网段），`curl` 80/443 均超时；对照组 `https://webpob.pages.dev/` 可正常返回 **200（0.88s）**。
- 结论：**域名本身已部署成功**（Cloudflare 构建日志确认），只是这套网络打不开 `*.workers.dev`。要国内可访问，两条路：
  1. 在 Worker 上绑自己的域名（Custom Domain，需自有域名并配 DNS）；
  2. 另建一个 **Pages** 项目接同一个 fork：Pages 配 `Node 22` / `pnpm install && pnpm --filter @webpob/web build` / 输出 `apps/web/dist`，拿到 `*.pages.dev`。注意 Pages 若也要 SPA 深层链接回退，需要把 `_redirects` 放回（但与 Workers 部署冲突，二选一；根路径访问不受影响）。

## 验收结果（2026-12-07）

- 用户 PC 浏览器**确认可正常打开** `https://liufangpob2.8hk7hg22d7.workers.dev`（WebPoB 界面、天赋树可用）。
- 用户手机网络**打不开**同一域名（`*.workers.dev` 在移动网络的访问被挡，站点本身正常）；经确认**不绑域名、不挂 Pages 备份**，接受「仅 PC 访问」这一限制。
- 因此本项目的验收口径定为：**部署成功 + PC 可访问** 即完成；移动端可达性不在本次范围内。

## 许可与红线

- 上游 MIT：保留 `LICENSE` 与原版权声明即可商用/改动；本 fork 未改 `packages/calc`、`packages/i18n`、`data/` 任何一行。
- 部署授权（GitHub/Cloudflare 登录与授权）全部由用户本人完成，本仓库不含任何 token/凭据。
