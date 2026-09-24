/**
 * Token 引用守卫 — CI 阻断脚本
 *
 * 背景：`var(--yd-x, <fallback>)` 里的 fallback 会掩盖「token 根本不存在」——
 * CSS 不会报错，浏览器静默使用 fallback。若 fallback 是浅色字面量（如 `#fff`），
 * 组件在暗色主题下就会恒为浅色，而且**不写 [data-theme="dark"] 覆盖**时无从察觉。
 * 实测本仓库曾存在 `--yd-color-bg-container` / `--yd-color-bg-mask` /
 * `--yd-color-bg-spring` 三个幽灵 token，散落在 10 余个组件里。
 *
 * 检查项：
 *   1. 组件 CSS 中引用的 `--yd-*` 必须能在 `src/styles/` 里找到定义。
 *   2. 组件 CSS 自己定义的局部变量（同文件内 `--yd-x:`）视为已定义。
 *   3. 豁免名单：仅用于「业务可覆盖的定制点」的变量，需在此显式登记理由。
 */
import { readFileSync, readdirSync } from "fs";
import { join, relative, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src");

/**
 * 允许「只被引用、不被本库定义」的变量：调用方注入的定制点。
 * 格式：变量名 → 理由
 */
const EXTERNAL_TOKENS = new Map([
  // 运行期按需注入的定制点：有值即生效、无值走 CSS 里的真实 fallback
  ["--yd-copilot-width", "YdCopilot 经内联 style 注入的宽度（组件自身定义、运行期赋值）"],
  [
    "--yd-ai-action-button-radius",
    "YdAiActionButton 仅在传 radius prop 时经内联 style 注入，未传时回退 var(--yd-radius-base)",
  ],
]);

// ── 1. 收集全库已定义的 token ────────────────────────────────────────
// 定义位置不限于 src/styles/：组件自己的 CSS（如 flow-chart 的 --yd-flow-chart-*）
// 与 <script setup> 里的内联 style（如 --yd-ai-action-button-size）同样算已定义。
function walk(dir, filter) {
  const out = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p, filter));
    else if (filter(p)) out.push(p);
  }
  return out;
}

/** `--yd-x:` / `"--yd-x":` / `'--yd-x':` 均视为定义 */
const DEFINE_RE = /(--yd-[a-z0-9-]+)["']?\s*:/g;

const defined = new Set();
for (const file of walk(SRC, (p) => /\.(css|vue|ts)$/.test(p))) {
  const text = readFileSync(file, "utf-8");
  for (const m of text.matchAll(DEFINE_RE)) defined.add(m[1]);
}
const tokenSourceCount = defined.size;

// ── 2. 扫描组件 CSS 的引用 ───────────────────────────────────────────
const COMPONENTS = join(SRC, "components");
const problems = [];

for (const file of walk(COMPONENTS, (p) => p.endsWith(".css"))) {
  const css = readFileSync(file, "utf-8");
  // 本文件内定义的局部变量也算已定义
  const local = new Set([...css.matchAll(/(--yd-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  for (const m of css.matchAll(/var\(\s*(--yd-[a-z0-9-]+)\s*(,)?/g)) {
    const name = m[1];
    if (defined.has(name) || local.has(name) || EXTERNAL_TOKENS.has(name)) continue;
    // 只报带 fallback 的（不带 fallback 的会直接失效，同样是 bug，一并报）
    problems.push({
      file: relative(ROOT, file).replace(/\\/g, "/"),
      name,
      hasFallback: Boolean(m[2]),
    });
  }
}

// ── 3. 输出 ──────────────────────────────────────────────────────────
if (problems.length > 0) {
  const grouped = new Map();
  for (const p of problems) {
    if (!grouped.has(p.name)) grouped.set(p.name, []);
    grouped.get(p.name).push(p.file);
  }
  for (const [name, files] of [...grouped].sort((a, b) => a[0].localeCompare(b[0]))) {
    const uniq = [...new Set(files)].sort((a, b) => a.localeCompare(b));
    console.error(`❌ [token] ${name} 全库未定义，却被 ${uniq.length} 个文件引用：`);
    for (const f of uniq) console.error(`     ${f}`);
  }
  console.error(
    `\n❌ 幽灵 token 会让 CSS 静默回退到 fallback（暗色主题下表现为恒浅色）。` +
      `请改用真实 token，或在 src/styles/tokens/ 下补定义。`,
  );
  process.exit(1);
}

console.log(`Token guard: ${tokenSourceCount} tokens defined, 0 dangling references`);
console.log("✅ Token guard passed");
