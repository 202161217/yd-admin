#!/usr/bin/env node
/**
 * Image-alt guard —— `<img>` 必须显式写 `alt`，哪怕是空串。
 *
 * 存在理由（真实缺陷，2026-11-25 第一百九十一轮）：
 * 浏览器对**没有 `alt` 属性**的 `<img>` 会朗读 URL 文件名（`/a8f3c1.png`），
 * 而 `alt=""` 是「装饰性图片，读屏跳过」的明确声明 —— 两者在源码里只差几个字符，
 * 对辅助技术却是「噪音」与「静默」的区别。`vue-tsc` 认为 `alt` 是可选属性，
 * 35 条既有守卫没有一条读 `alt`。
 *
 * 实测两处：`image.vue` 的**预览大图**（同文件缩略图一直有 `:alt="alt"`）、
 * `empty.vue` 的自定义图片（`imageUrl` prop 渲染出的 `<img>` 完全没有 alt）。
 *
 * 判据（前向零容忍）：
 *   扫 `src/**` 的 `.vue` 模板与 `.ts` 渲染函数里的 `<img`，要求同标签上有
 *   `alt` / `:alt` / `v-bind`（含对象展开）。**`alt=""` 与 `:alt="x"` 都算通过** ——
 *   本守卫只防「忘记写」，不判断描述质量。
 *
 * 三处**自动豁免**：
 *   1. **HTML 注释与 JS 注释里的 `<img>`** —— 本库大量 JSDoc 在解释受限场景时写
 *      裸 `<img>` 或 `<img onerror>`（`mermaid-render.ts` / `safe-href.ts` /
 *      `attachment-preview.vue`），首版探针未剥注释直接报出 3 处假阳性。
 *   2. **字符串模板拼装**（`` `<img${srcAttr}>` ``）：markdown 渲染器按 marked 的
 *      alt 语义动态拼接，静态不可判定；遇到时**计数上报**而不是静默跳过。
 *   3. `h("img", { ... })` 渲染函数的对象参数同样检查 `alt:` 键。
 *
 * 用法：`node scripts/check-image-alt.js` / `--report` / `--src-dir=<dir>`
 * （`--src-dir` 供测试在隔离目录里跑，避免往真实 `src/` 写探针时与并发扫描
 *   的其他守卫踩到「目录枚举 → 逐文件读取」之间的窗口）
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const srcArg = process.argv.find((a) => a.startsWith("--src-dir="));
const SRC = srcArg ? resolve(srcArg.slice("--src-dir=".length)) : join(root, "src");
const REPORT = process.argv.includes("--report");

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

function read(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

const files = walk(SRC).filter((f) => f.endsWith(".vue") || f.endsWith(".ts"));
const violations = [];
let checked = 0;
const skipped = [];

for (const file of files) {
  const raw = read(file);
  if (raw === null) continue;
  const rel = (srcArg ? "" : "src/") + relative(SRC, file).replace(/\\/g, "/");

  // 剥注释，避免把 JSDoc 里的 `<img>` 当成真实标签
  const text = raw
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^[ \t]*\/\/.*$/gm, "");

  // 1) 模板 / 字符串里的真实开标签
  const tagRe = /<img\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
  let m;
  while ((m = tagRe.exec(text))) {
    const attrs = m[1];
    const line = text.slice(0, m.index).split("\n").length;
    // 字符串模板拼装（`<img${srcAttr}>`）静态不可判定
    if (/\$\{/.test(attrs) || /^\s*$/.test(attrs)) {
      skipped.push({ file: rel, line, why: "动态拼装" });
      continue;
    }
    checked++;
    if (!/(^|\s)(:?alt|v-bind)\s*=/.test(attrs)) {
      violations.push({
        file: rel,
        line,
        snippet: `<img${attrs}`.replace(/\s+/g, " ").slice(0, 100),
        kind: "模板/字符串",
      });
    }
  }

  // 2) h("img", { ... }) 渲染函数
  const hRe = /\bh\(\s*["'`]img["'`]\s*,\s*\{([\s\S]*?)\}\s*[,)]/g;
  while ((m = hRe.exec(text))) {
    const obj = m[1];
    const line = text.slice(0, m.index).split("\n").length;
    checked++;
    if (!/\balt\s*:/.test(obj)) {
      violations.push({
        file: rel,
        line,
        snippet: `h("img", { ${obj.replace(/\s+/g, " ").trim().slice(0, 60)}... }`,
        kind: "h() 渲染函数",
      });
    }
  }
}

if (REPORT) {
  console.log(`扫描 ${files.length} 个文件，检查 ${checked} 个 <img>，跳过 ${skipped.length} 处`);
  for (const s of skipped) console.log(`  ⤵ ${s.file}:${s.line}  ${s.why}`);
}

if (violations.length) {
  console.error(`\n✗ ${violations.length} 个 <img> 缺少 alt（浏览器会朗读 URL 文件名）：`);
  for (const v of violations) {
    console.error(`  ${v.file}:${v.line}  [${v.kind}] ${v.snippet}`);
  }
  console.error(`\n  修法：装饰性图片写 alt=""，有语义的写 :alt="描述"`);
  process.exit(1);
}

console.log(
  `✓ Image-alt guard passed（${checked} 个 <img> 均带 alt，跳过 ${skipped.length} 处动态拼装）`,
);
