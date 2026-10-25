#!/usr/bin/env node
/**
 * Test-inventory guard（T1.1，见 docs/reviews/OPTIMIZATION_PLAN_2026-10-24.md）
 *
 * 管辖对象：tests/ 下「无领域语义」的 branch-push 遗留系列（覆盖率冲刺期的批量产物，
 * 单文件最多 21 个 src import / 24 个 describe，共 17 个文件 ≈ 2.5 万行，占测试代码 ~20%）。
 *
 * 规则（与 unused-props 等守卫同族——基线只允许收缩）：
 *   A. 禁止新增：任何匹配遗留命名模式、但不在基线里的测试文件 → 阻断；
 *   B. 允许收缩：基线文件被删除/拆走（按领域拆入具名文件）→ 放行并报告进度；
 *      晴雨表 = 基线内仍存活的文件数与总行数，下降必须由真实拆分产生。
 *
 * 判定模式（精确到全名，不用模糊子串，避免误伤带领域前缀的合法文件，
 * 如 table-header-branches.test.ts / markdown-branches-extra.test.ts）：
 *   /^(ts-)?branch-(ts-)?push(-\d+)?\.test\.ts$/ 或 ts-branch-exhaustive.test.ts
 *
 * 用法：node scripts/check-test-inventory.js [--update-baseline]
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { resolve, join, relative } from "node:path";

const root = resolve(import.meta.dirname, "..");
const testsDir = join(root, "tests");
const baselinePath = join(import.meta.dirname, "test-inventory-baseline.json");
const LEGACY_RE =
  /^(?:ts-)?branch-(?:ts-)?push(?:-\d+)?\.test\.ts$|^ts-branch-exhaustive\.test\.ts$/;

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : p.endsWith(".test.ts") ? [p] : [];
  });
}

const existing = walk(testsDir)
  .map((p) => relative(testsDir, p).replace(/\\/g, "/"))
  .filter((rel) => LEGACY_RE.test(rel.split("/").pop()))
  .sort();

const linesOf = (rel) => readFileSync(join(testsDir, rel), "utf8").split("\n").length;

if (process.argv.includes("--update-baseline")) {
  const prev = JSON.parse(readFileSync(baselinePath, "utf8")).files;
  writeFileSync(baselinePath, `${JSON.stringify({ files: existing }, null, 2)}\n`);
  console.log(`test-inventory 基线已更新：${prev.length} → ${existing.length}`);
  if (existing.length > prev.length) {
    console.error(
      `⚠️ 基线从 ${prev.length} 增长到 ${existing.length}——确认这是有意的再登记，而不是新增遗留命名。`,
    );
    process.exit(1);
  }
  process.exit(0);
}

const baseline = JSON.parse(readFileSync(baselinePath, "utf8")).files;
const baselineSet = new Set(baseline);

const unregistered = existing.filter((rel) => !baselineSet.has(rel));
if (unregistered.length > 0) {
  console.error(
    `❌ test-inventory guard：发现 ${unregistered.length} 个新的遗留命名测试文件（该系列只允许收缩，不允许新增）：`,
  );
  for (const rel of unregistered) console.error(`   ${rel}`);
  console.error(`   请改用领域语义命名（如 use-table-keyboard.test.ts）。`);
  process.exit(1);
}

const alive = existing;
const dissolved = baseline.filter((rel) => !alive.includes(rel));
const aliveLines = alive.reduce((n, rel) => n + linesOf(rel), 0);
console.log(
  `✅ Test-inventory guard passed（遗留系列 ${baseline.length} → 存活 ${alive.length} / ${aliveLines} 行` +
    (dissolved.length ? `；已拆出 ${dissolved.length}：${dissolved.join("、")}` : "") +
    `，只许收缩）`,
);
