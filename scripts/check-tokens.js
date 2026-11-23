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
 *   1. 组件 CSS 与 `.vue`（模板 + 内联 style）中引用的 `--yd-*` 必须能在 `src/styles/`
 *      里找到定义。
 *   2. 组件自己定义的局部变量（同文件内 `--yd-x:`）视为已定义。
 *   3. 豁免名单：仅用于「业务可覆盖的定制点」的变量，需在此显式登记理由。
 *
 * ⚠️ `.vue` 扫描是 2026-11-23 第 35 轮补上的：此前只扫 `*.css`，而 SVG 的
 * `fill="var(--yd-…)"` 全写在模板里。实测 `flow-minimap.vue` /
 * `stencil-panel.vue` 因此藏了 13 个幽灵 token，fallback 全是硬编码浅色，
 * 暗色主题下 minimap 背景恒为 #f7f8fa。.vue 中约 6% 的引用此前毫无保护。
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
  [
    "--yd-spin-duration",
    "YdSpin 经 :style 注入 `${duration}s`（spin.vue），未传时回退 var(--yd-duration-pulse)",
  ],
  [
    "--yd-form-label-auto-width",
    "YdForm 在 labelWidth='auto' 时经 :style 注入实测宽度（form.vue），未注入时回退 auto",
  ],
  [
    "--yd-ai-provider-${slug}",
    "YdModelSelector 按 provider slug 拼 token 名（每家的颜色由消费方在 ai.css 添加），缺省回退 --yd-ai-provider-default",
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

// ── 2. 扫描组件 CSS 与 .vue 的引用 ───────────────────────────────────
const COMPONENTS = join(SRC, "components");
const problems = [];

/** 提取 `var(--yd-*)` 引用：跳过 `${…}` 拼接的动态名（那份由 EXTERNAL_TOKENS 豁免） */
function collectRefs(text, fileRel) {
  const local = new Set([...text.matchAll(/(--yd-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  for (const m of text.matchAll(/var\(\s*(--yd-[a-z0-9-]+[^\s,)]*)\s*(,)?/g)) {
    const name = m[1];
    // 动态拼接（如 `var(--yd-ai-provider-${slug}, …)`）只捕获到前缀，按前缀登记豁免
    if (defined.has(name) || local.has(name) || EXTERNAL_TOKENS.has(name)) continue;
    problems.push({ file: fileRel, name, hasFallback: Boolean(m[2]) });
  }
}

for (const file of walk(COMPONENTS, (p) => /\.(css|vue)$/.test(p))) {
  collectRefs(readFileSync(file, "utf-8"), relative(ROOT, file).replace(/\\/g, "/"));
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

// ── 4. 三层同源：CSS 令牌 / tokens.<family> / cssVar.<family> / Z_INDEX ──
//
// 2026-11-22 第十四轮实测两类缺口：
//   ① CSS 有 `--yd-z-index-affix`（`back-top.css` 在用），而 `tokens.zIndex` /
//      `cssVar.zIndex` / `Z_INDEX` 三处 JS 面都没有 —— 消费者写
//      `cssVar.zIndex.affix` 会 TS 报错，但令牌其实存在；
//   ② CSS 有 `--yd-radius-xs` / `--yd-radius-xl`，`tokens.radius` 有 `xl` 但
//      `cssVar.radius` 没有；且 `tokens.radius.sm` 是 `3px` 而 CSS 已收敛为 `4px`
//      （2026-11-06 只改了 CSS）。
// `check-tokens` 原本只查「CSS 引用 → 是否已定义」这一向，反向完全空白。
{
  const tokensTs = readFileSync(join(ROOT, "src/styles/tokens.ts"), "utf-8");
  const readTokens = (marker, indent) => {
    const i = tokensTs.indexOf(marker);
    if (i < 0) return { keys: new Set(), body: "" };
    const start = tokensTs.indexOf("{", i);
    let depth = 0;
    let end = start;
    for (let j = start; j < tokensTs.length; j++) {
      if (tokensTs[j] === "{") depth++;
      else if (tokensTs[j] === "}") {
        depth--;
        if (depth === 0) {
          end = j;
          break;
        }
      }
    }
    const body = tokensTs.slice(start + 1, end);
    const re = new RegExp(`^\\s{${indent}}(\\w+):`, "gm");
    return { keys: new Set([...body.matchAll(re)].map((m) => m[1])), body };
  };

  const cssFile = readFileSync(join(ROOT, "src/styles/tokens/spacing.css"), "utf-8");
  const cssFamily = (prefix) =>
    [...cssFile.matchAll(new RegExp(`--yd-${prefix}-([a-z-]+)\\s*:`, "g"))].map((m) =>
      m[1].replace(/-([a-z])/g, (_, c) => c.toUpperCase()),
    );

  const families = [
    { name: "z-index", cssPrefix: "z-index", tsKey: "zIndex", constBlock: true },
    { name: "radius", cssPrefix: "radius", tsKey: "radius", constBlock: false },
  ];

  let sameCount = 0;
  for (const fam of families) {
    const cssNames = new Set(cssFamily(fam.cssPrefix));
    const tokensSide = readTokens(`  ${fam.tsKey}: {\n`, 4);
    const cssVarSide = readTokens(
      `  ${fam.tsKey}: {\n    none: "var(--yd-${fam.cssPrefix}-none)"`,
      4,
    );
    // cssVar 块若 marker 不匹配（如 zIndex 无 none），退回按顺序取第二个同名块
    const cssVarKeys =
      cssVarSide.keys.size > 0
        ? cssVarSide.keys
        : (() => {
            const all = [
              ...tokensTs.matchAll(
                new RegExp(`^  ${fam.tsKey}: \\{\\n([\\s\\S]*?)\\n  \\},`, "gm"),
              ),
            ];
            if (all.length < 2) return new Set();
            return new Set([...all[1][1].matchAll(/^ {4}(\w+):/gm)].map((m) => m[1]));
          })();

    const surfaces = [
      [`tokens.${fam.tsKey}`, tokensSide.keys],
      [`cssVar.${fam.tsKey}`, cssVarKeys],
    ];
    if (fam.constBlock) {
      const constKeys = new Set(
        [
          ...tokensTs.matchAll(new RegExp(`^\\s{2}[A-Z_]+: tokens\\.${fam.tsKey}\\.(\\w+),`, "gm")),
        ].map((m) => m[1]),
      );
      surfaces.push(["Z_INDEX", constKeys]);
    }

    for (const [label, keys] of surfaces) {
      const missing = [...cssNames].filter((n) => !keys.has(n));
      const extra = [...keys].filter((n) => !cssNames.has(n));
      if (missing.length) {
        console.error(
          `\n❌ [token] ${label} 缺 ${missing.join(", ")} —— CSS 有 --yd-${fam.cssPrefix}-* 令牌但 JS 面没有，消费者无法引用`,
        );
        process.exit(1);
      }
      if (extra.length) {
        console.error(
          `\n❌ [token] ${label} 多 ${extra.join(", ")} —— JS 面有但 CSS 令牌不存在（cssVar 指向未定义变量）`,
        );
        process.exit(1);
      }
    }
    sameCount += cssNames.size;
  }
  console.log(
    `   tokens 同源校验：z-index ${cssFamily("z-index").length} 项 · radius ${cssFamily("radius").length} 项`,
  );
  void sameCount;
}
console.log("✅ Token guard passed");
