#!/usr/bin/env node
/**
 * Transition-name guard —— `<Transition name="x">` 必须真有 `.x-enter-active` 一类的规则。
 *
 * 存在理由（真实缺陷，2026-11-24 第一百九十轮）：
 * Vue 的过渡类是按 `name` 拼出来的（`.{name}-enter-active` / `-leave-active` /
 * `-enter-from` / `-leave-to` / `-move`）。`name` 写错或压根没写对应规则时，
 * 组件**不报错、不告警**，过渡只是静默消失 —— 与「本来就没打算做动画」在 DOM 上
 * 完全一样。`vue-tsc` 认为 `name` 就是 string，`check-prop-drift` 只比组件 prop
 * 名，`check-doc-*` 只看文档，34 条既有守卫没有一条读过渡名。
 *
 * 实测两处同族缺陷：
 *   ① `drawer.vue` 的 loading 遮罩写 `name="yd-fade"`，全库**没有任何**
 *      `.yd-fade-*` 规则 —— 加载层是瞬间出现/消失的。同文件的外层用的是
 *      `yd-drawer-fade`（有规则），**同一文件内的不一致**就是遗漏信号。
 *   ② `menu.css` 的主题动画写成 `.yd-menu__dropdown-enter-active`（BEM 元素名），
 *      而 `<Transition name="yd-menu-dropdown">` 生成的是 `.yd-menu-dropdown-enter-active`
 *      —— 8 条规则永远匹配不到，主题切换的进出场动画全部失效。
 *
 * 判据（前向零容忍、无基线）：
 *   收集 src 下所有**静态**过渡名 —— `.vue` 模板的 `name="…"` 与 `.ts` 渲染函数里的
 *   `h(Transition(Group), { name: "…" })`；再收集全部 CSS（`.css` 与 `.vue` 的
 *   `<style>` 块）里的 `.{name}-(enter|leave)-(active|from|to)` / `.{name}-move`。
 *   有名字找不到规则的即失败。
 *
 * 两处**自动豁免**：
 *   1. **无 `name` 的 `<Transition>`** —— 走 JS 钩子（`collapse.vue` 的 @enter/@leave）
 *      或 Vue 默认的 `v-` 前缀，本就不依赖组件 CSS。
 *   2. `.vue` 里 `<style>` 块与 `.css` 同等对待，**避免把样式写在 SFC 内被判缺失**
 *      （`tree-select.vue` 的 `yd-tree-select-dropdown` 就是这样，首版探针只扫
 *      `.css` 时报过假阳性）。
 *
 * ⚠️ 反向（CSS 有规则、无人使用）**只报告不失败**：这类名字可能是给消费者
 * 自建 `<Transition>` 预留的入口（如 `layout-sidebar.css` 的 `yd-layout-slide`），
 * 删不删是取舍而非缺陷；真正会坏渲染的是前向那一侧。
 *
 * 用法：`node scripts/check-transition-names.js` / `--report` / `--src-dir=<dir>`
 * （`--src-dir` 供测试在隔离目录里跑，避免往真实 `src/` 写探针时与并发
 *   扫描的其他守卫踩到「目录枚举 → 逐文件读取」之间的窗口）
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const srcArg = process.argv.find((a) => a.startsWith("--src-dir="));
const SRC = srcArg ? resolve(srcArg.slice("--src-dir=".length)) : join(root, "src");
const REPORT = process.argv.includes("--report");
const displayPath = (file) => (srcArg ? "" : "src/") + relative(SRC, file).replace(/\\/g, "/");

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

const files = walk(SRC);
const usages = new Map();
const defined = new Map();

const addUsage = (name, file) => {
  if (!usages.has(name)) usages.set(name, new Set());
  usages.get(name).add(displayPath(file));
};

for (const file of files) {
  if (!file.endsWith(".vue") && !file.endsWith(".ts")) continue;
  const text = read(file);
  if (text === null) continue;
  if (file.endsWith(".vue")) {
    const re = /<(transition|transition-group)\b[^>]*?\bname="([^"]+)"/gi;
    let m;
    while ((m = re.exec(text))) addUsage(m[2], file);
  } else {
    const re = /h\(\s*Transition(?:Group)?\s*,\s*\{[^}]*?\bname:\s*"([^"]+)"/g;
    let m;
    while ((m = re.exec(text))) addUsage(m[1], file);
  }
}

for (const file of files) {
  const isCss = file.endsWith(".css");
  const isVue = file.endsWith(".vue");
  if (!isCss && !isVue) continue;
  const text = read(file);
  if (text === null) continue;
  let css = text;
  if (isVue) {
    css = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
    if (!css.trim()) continue;
  }
  const re = /\.([a-zA-Z0-9_-]+)-(?:enter|leave)-(?:active|from|to)\b|\.([a-zA-Z0-9_-]+)-move\b/g;
  let m;
  while ((m = re.exec(css))) {
    const name = m[1] || m[2];
    if (!defined.has(name)) defined.set(name, new Set());
    defined.get(name).add(displayPath(file));
  }
}

const usageNames = [...usages.keys()].sort();
const missing = usageNames.filter((name) => !defined.has(name));
const unused = [...defined.keys()].filter((name) => !usages.has(name)).sort();

// 第二通道：BEM 元素名当过渡名。
// `.yd-menu__dropdown-enter-active` 在语法上是合法选择器，但它只有在某个
// `<Transition name="yd-menu__dropdown">` 存在时才可能命中 —— 而 BEM 的 `__`
// 是元素分隔符，`name` 里几乎不可能写它（本库 24 处过渡名无一含 `__`）。
// 实测这 8 条规则因此全部静默失效（第一百九十轮 menu 主题动画）。
const bemTransition = [];
for (const file of files) {
  const isCss = file.endsWith(".css");
  const isVue = file.endsWith(".vue");
  if (!isCss && !isVue) continue;
  const text = read(file);
  if (text === null) continue;
  let css = text;
  if (isVue) {
    css = [...text.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
    if (!css.trim()) continue;
  }
  const lines = css.split("\n");
  lines.forEach((line, index) => {
    const m = line.match(/\.([a-z0-9_-]+__[a-z0-9_-]+)-(?:enter|leave)-(?:active|from|to)\b/i);
    if (m) {
      bemTransition.push({
        name: m[1],
        file: displayPath(file),
        line: index + 1,
      });
    }
  });
}

if (REPORT) {
  console.log(`过渡名使用 ${usageNames.length} 个，CSS 定义 ${defined.size} 个`);
  for (const name of usageNames) {
    console.log(`  ${name}  <- ${[...usages.get(name)].join(", ")}`);
  }
  if (unused.length) {
    console.log(`\nCSS 定义但无人使用（不失败，可能是消费者入口）：`);
    for (const name of unused) console.log(`  ${name}  <- ${[...defined.get(name)].join(", ")}`);
  }
}

if (missing.length) {
  console.error(`\n✗ ${missing.length} 个过渡名找不到对应 CSS 规则（过渡会静默消失）：`);
  for (const name of missing) {
    console.error(`  "${name}"  <- ${[...usages.get(name)].join(", ")}`);
    console.error(`    期望 .${name}-enter-active / .${name}-leave-active 之一`);
  }
  process.exit(1);
}

if (bemTransition.length) {
  console.error(`\n✗ ${bemTransition.length} 处把 BEM 元素名当过渡名（规则永远不命中）：`);
  for (const { name, file, line } of bemTransition) {
    console.error(`  ${file}:${line}  .${name}-…`);
  }
  console.error(`  Transition 的 name 不含 "__"；应写成 .<组件名>--<修饰> 或无 BEM 的裸名`);
  process.exit(1);
}

console.log(`✓ 过渡名检查通过：${usageNames.length} 个使用全部有对应 CSS`);
