// 构建后把 PoE 1 的静态数据从 `apps/web/dist` 里剔掉（issue #50：站点只保留 PoE 2）。
//
// 为什么不在 `public/data` 里直接删：`packages/calc` / `packages/data` / `apps/web/src/utils`
// 的 PoE 1 机制测试直接按文件名读取 `public/data/poe1-*.json` 当 fixture（约 130 处引用），
// 动源码数据目录会把共享引擎的测试打成大面积红，与 issue「拿不准就保留」冲突。
// 所以只在「发布产物」这一层裁剪：源码保留，dist 不含 poe1-* 文件、manifest.games 里也不再有 poe1。
//
// 用法：node scripts/strip-poe1-data.mjs（apps/web 的 build 脚本最后一步自动调用）

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const distData = path.join(root, 'apps/web/dist/data');
const manifestPath = path.join(distData, 'manifest.json');

if (!fs.existsSync(distData)) {
  console.error(`[strip-poe1] dist/data 不存在：${distData}（先跑 vite build）`);
  process.exit(1);
}

const dirSize = (dir) => {
  let total = 0;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    total += entry.isDirectory() ? dirSize(full) : fs.statSync(full).size;
  }
  return total;
};

const before = dirSize(distData);
let removedFiles = 0;
let removedBytes = 0;

for (const entry of fs.readdirSync(distData, { withFileTypes: true })) {
  if (entry.isFile() && entry.name.startsWith('poe1-')) {
    const full = path.join(distData, entry.name);
    removedBytes += fs.statSync(full).size;
    fs.rmSync(full);
    removedFiles += 1;
  }
}

let manifestNote = 'manifest 未改动';
if (fs.existsSync(manifestPath)) {
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const hadPoe1 = Boolean(manifest?.games?.poe1);
  const hashKeys = manifest?.hashes && typeof manifest.hashes === 'object' ? Object.keys(manifest.hashes) : [];
  const poe1Hashes = hashKeys.filter((k) => k.startsWith('poe1-'));
  if (hadPoe1) delete manifest.games.poe1;
  for (const key of poe1Hashes) delete manifest.hashes[key];
  fs.writeFileSync(manifestPath, JSON.stringify(manifest), 'utf8');
  manifestNote = `manifest: games.poe1 ${hadPoe1 ? '已移除' : '本就不存在'}，hashes 移除 ${poe1Hashes.length} 条`;
}

const after = dirSize(distData);
console.log(
  [
    `[strip-poe1] 删除 ${removedFiles} 个 poe1-* 文件 / ${(removedBytes / 1024 / 1024).toFixed(2)} MB`,
    `[strip-poe1] dist/data ${(before / 1024 / 1024).toFixed(2)} MB -> ${(after / 1024 / 1024).toFixed(2)} MB`,
    `[strip-poe1] ${manifestNote}`,
  ].join('\n'),
);
