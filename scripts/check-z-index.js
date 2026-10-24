#!/usr/bin/env node
/**
 * z-index guard（T2.3，见 docs/reviews/OPTIMIZATION_PLAN_2026-10-24.md）
 *
 * 背景：CSS 令牌 `--yd-z-index-*` 与 TS 常量 `Z_INDEX` 双轨齐备，但 CSS 侧
 * `z-index: <数字>` 曾有 76 处硬编码 vs 走令牌仅 19 处（80% 硬编码）——
 * 两个同层浮层谁压谁全凭手写数字。本守卫**只锁增量**：存量 76 处入基线
 * 只允许收缩；新增硬编码一律要求改用 `var(--yd-z-index-*)` 令牌。
 *
 * 规则（基线只许收缩，与 unused-props / test-inventory 同族）：
 *   A. 扫描 src 下全部 .css 与 .vue 文件中的 `z-index: <数字>`（var() 令牌天然不匹配）；
 *   B. 基线里没有的文件出现硬编码 → 阻断；
 *   C. 基线内文件计数上涨 → 阻断；下降 → 放行并报告进度。
 *
 * 用法：node scripts/check-z-index.js [--update-baseline]
 */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { resolve, join, relative } from "node:path";

const root = resolve(import.meta.dirname, "..");
const srcDir = join(root, "src");
const baselinePath = join(import.meta.dirname, "z-index-baseline.json");
const Z_INDEX_RE = /z-index:\s*\d+/g;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : /\.(css|vue)$/.test(p) ? [p] : [];
  });
}

/** 统计单个文件的硬编码 z-index 出现次数 */
function countOf(file) {
  return (readFileSync(file, "utf8").match(Z_INDEX_RE) ?? []).length;
}

const current = new Map();
for (const file of walk(srcDir)) {
  const n = countOf(file);
  if (n > 0) current.set(relative(root, file).replace(/\\/g, "/"), n);
}

if (process.argv.includes("--update-baseline")) {
  const prev = JSON.parse(readFileSync(baselinePath, "utf8")).files;
  const next = Object.fromEntries([...current.entries()].sort());
  writeFileSync(baselinePath, `${JSON.stringify({ files: next }, null, 2)}\n`);
  const prevTotal = Object.values(prev).reduce((a, b) => a + b, 0);
  const nextTotal = Object.values(next).reduce((a, b) => a + b, 0);
  console.log(`z-index 基线已更新：${prevTotal} → ${nextTotal} 处`);
  if (nextTotal > prevTotal) {
    console.error("⚠️ 基线总量上涨——确认这是有意的再登记，而不是新增硬编码。");
    process.exit(1);
  }
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(baselinePath, "utf8")).files;
const problems = [];

for (const [file, count] of current) {
  if (!(file in baseline)) {
    problems.push(`新增硬编码文件：${file}（${count} 处）——请改用 var(--yd-z-index-*) 令牌`);
  } else if (count > baseline[file]) {
    problems.push(`硬编码增加：${file} ${baseline[file]} → ${count} 处`);
  }
}

if (problems.length > 0) {
  console.error(`❌ z-index guard：发现 ${problems.length} 处新增/上涨的硬编码 z-index：`);
  for (const p of problems) console.error(`   ${p}`);
  process.exit(1);
}

const baselineTotal = Object.values(baseline).reduce((a, b) => a + b, 0);
const currentTotal = [...current.values()].reduce((a, b) => a + b, 0);
console.log(
  `✅ z-index guard passed（基线 ${baselineTotal} 处 → 现存 ${currentTotal} 处，只许收缩；` +
    `新增必须走 var(--yd-z-index-*)）`,
);
