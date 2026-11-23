/**
 * attrs 透传守卫 — CI 阻断脚本
 *
 * 两类「消费者传了 class 却什么也没发生」的静默失效，`vue-tsc` 与其余 27 个守卫
 * 都看不见（属性名合法、类型也合法，只是运行时被丢弃）：
 *
 *   ① **`inheritAttrs: false` 却没绑 `$attrs`**
 *      显式关掉自动继承后，必须自己把 `$attrs` 绑到根元素；忘了就等于丢弃全部
 *      非 props 属性。实测修复前：
 *      `<YdCrudPage class="my-cls" data-x="1">` → `<div class="yd-crud-page">`。
 *
 *   ② **fragment 根（真正的多根）**
 *      模板里主元素与另一个**同级**元素同时渲染时，Vue 判定为 fragment 并丢弃全部
 *      attrs，只留一条开发期 `Extraneous non-props attributes` 警告。
 *      实测 `YdImage`：主 `<div role="img">` 与 `<Teleport to="body">` 并列 ⇒
 *      `<YdImage class="w-32 h-32">` 的尺寸类完全失效。
 *
 * ⚠️ **`v-if` / `v-else` 的顶层分支不算多根**：Vue 把它们识别为互斥的单根语义，
 *    attrs 正常继承。用静态深度扫描时必须区分这两者，否则 `table-header`
 *    （`<thead v-if>` / `<div v-else>`）这类合法结构会被误报。
 *
 * 用法：
 *   node scripts/check-attrs-passthrough.js            # 阻断检查
 *   node scripts/check-attrs-passthrough.js --report   # 打印全部组件清单
 */
import { readFileSync, readdirSync } from "fs";
import { join, relative, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const COMP_ROOT = join(ROOT, "src", "components");

/** 自闭合 / 空元素：不参与深度累积 */
const VOID_ELEMENTS = new Set([
  "input",
  "img",
  "br",
  "hr",
  "meta",
  "link",
  "source",
  "area",
  "base",
  "col",
  "embed",
  "param",
  "track",
  "wbr",
]);

function walkVue(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walkVue(p, out);
    else if (e.name.endsWith(".vue")) out.push(p);
  }
  return out;
}

/**
 * 取模板源码（`<template>` 到文件末尾之前的第一段）。
 * 本仓库的组件一律把 `<template>` 放在最前，`#!/bin` 之类不存在，直接按第一个
 * `<template>` / 最后一个 `</template>` 截取对 `.vue` 足够。
 */
function templateOf(src) {
  const start = src.indexOf("<template>");
  if (start === -1) return null;
  const end = src.lastIndexOf("</template>");
  if (end === -1 || end <= start) return null;
  return src.slice(start + "<template>".length, end);
}

/**
 * 统计模板顶层**同时渲染**的元素数。
 *
 * ⚠️ 关键规则：同一层里若某个顶层节点带 `v-if`/`v-else-if`/`v-else`，
 *    它与其后的 v-else 兄弟**共享一个槽位**，不增加根数。
 *    这条规则让 `table-header`（thead v-if / div v-else）不被误判。
 */
function countRealRoots(tpl) {
  const cleaned = tpl.replace(/<!--[\s\S]*?-->/g, "");
  const tagRe = /<(\/?)([A-Za-z][\w.-]*)((?:"[^"]*"|'[^']*'|`[^`]*`|[^>"'`])*?)(\/?)>/g;
  let depth = 0;
  let roots = 0;
  let lastTopHadIf = false;
  let m;
  while ((m = tagRe.exec(cleaned))) {
    const [, closing, name, attrs, selfClose] = m;
    if (closing) {
      depth = Math.max(0, depth - 1);
      continue;
    }
    const isTop = depth === 0;
    const lower = name.toLowerCase();
    const hasIf = /\bv-if\b/.test(attrs);
    const hasElse = /\bv-else(-if)?\b/.test(attrs);
    if (isTop) {
      if (hasElse && lastTopHadIf) {
        // v-else 链：复用上一槽位，不增根
        lastTopHadIf = true;
      } else {
        roots++;
        lastTopHadIf = hasIf;
      }
    }
    if (selfClose || VOID_ELEMENTS.has(lower)) continue;
    depth++;
  }
  return roots;
}

/**
 * 「无渲染但带模板」的组件：模板只转发插槽（`<slot />` / `<slot name="x" />`），
 * 自身不产出 DOM 节点。给这类组件绑 `$attrs` 会把属性落到**插槽内容**上，
 * 反而是错的 —— 它们该保持 `inheritAttrs: false` 且不绑。
 * 例：`YdTableColumn`（模板只有 `<slot name="columns" />`）。
 */
function isSlotOnlyTemplate(tpl) {
  const cleaned = tpl
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<slot\b[^>]*\/?>/g, "")
    .replace(/<\/slot>/g, "")
    .trim();
  return cleaned === "";
}

/**
 * 剥掉 JS 块注释与行注释 —— **只对 `<script>` 段**。
 *
 * ⚠️ 必须在判定 `inheritAttrs: false` **之前**剥：组件里给这行写解释性 JSDoc 是常态
 * （`image.vue` 就用 "inheritAttrs: false + v-bind=$attrs" 说明用意），不剥会让
 * 「已移除该选项」的组件仍被判为显式处理后跳过，检测整条失效（负向验证时实测踩到）。
 *
 * ⚠️⚠️ **绝不能把 `//` 规则套到模板上**：`checkbox.vue` / `spin.vue` 的 SVG 路径数据
 * 与提示文本里含 `//`，剥掉后会破坏标签结构，使深度扫描把内层元素判成顶层
 * ——负向验证后的正向运行实测报出 2 个假 fragment。
 */
function stripScriptComments(text) {
  return text
    .replace(/<script\b[^>]*>([\s\S]*?)<\/script>/g, (_, body) =>
      body.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, ""),
    )
    .replace(/\/\*[\s\S]*?\*\/\s*(?=<script)/g, "");
}

const problems = [];
const scanned = [];

for (const file of walkVue(COMP_ROOT)) {
  const rel = relative(ROOT, file).split("\\").join("/");
  const src = stripScriptComments(readFileSync(file, "utf8"));
  const tpl = templateOf(src);
  const disablesInherit = /inheritAttrs:\s*false/.test(src);
  const bindsAttrs = /(?:v-bind="\$attrs"|v-bind="restAttrs"|v-bind="mergedAttrs")/.test(src);

  // ① inheritAttrs: false 却没绑定
  if (disablesInherit && !bindsAttrs) {
    // 无模板 / 纯插槽转发 ⇒ 不产出 DOM，不绑是对的
    if (tpl !== null && !isSlotOnlyTemplate(tpl)) {
      problems.push(
        `${rel}: 声明了 inheritAttrs: false 但模板里没有绑定 $attrs` +
          ` —— 消费者传的 class / data-* / aria-* 会被静默丢弃`,
      );
    }
    continue;
  }

  if (disablesInherit) continue; // 已显式处理
  if (tpl === null) continue;

  // ② 真 fragment 根
  const roots = countRealRoots(tpl);
  if (roots > 1) {
    problems.push(
      `${rel}: 模板有 ${roots} 个同时渲染的根节点（fragment），` +
        `Vue 会丢弃全部非 props 属性 —— 请加 inheritAttrs: false + 根元素 v-bind="$attrs"`,
    );
  }
  scanned.push(rel);
}

if (process.argv.includes("--report")) {
  console.log(`扫描 ${scanned.length} 个组件（已排除 inheritAttrs: false 的显式处理者）`);
  for (const p of problems) console.log(`  • ${p}`);
  process.exit(0);
}

if (problems.length) {
  console.error(
    `\n❌ [attrs-passthrough] ${problems.length} 个组件会丢弃消费者传入的属性：\n` +
      problems.map((p) => `   • ${p}`).join("\n") +
      `\n→ 消费者的 class / data-testid / aria-* 会静默失效（不报错、不警告）。`,
  );
  process.exit(1);
}

console.log(`✅ Attrs-passthrough guard passed（${scanned.length} 个组件，0 处丢弃）`);
