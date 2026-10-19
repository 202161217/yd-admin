/**
 * 文档「插槽 / 方法」守卫 — CI 阻断脚本
 *
 * 与 `check-docs.js` 的幻影 prop、`audit-emits.mjs` 的幻影事件**同构**，补上最后两个
 * 对外用法面：
 *
 *   - **幻影插槽**：文档 `## 插槽` 表里写了 `<template #foo>`，组件里根本没有这个
 *     `<slot name="foo">` ⇒ 用户填进去的内容永远不渲染（静默，无任何警告）；
 *   - **幻影方法**：文档 `## 方法` 表里写了 `ref.value.foo()`，`defineExpose` 里没有
 *     这个键 ⇒ 调用时 `TypeError: x.foo is not a function`。
 *
 * 两条都是「文档承诺了、组件没兑现」，与本仓库治理的缺陷同族，而 `vue-tsc` /
 * lint / 其余守卫都不覆盖（文档不在编译范围内）。
 *
 * 判定口径（与另两个守卫一致，宁可漏报不可误报）：
 *   - 只取 `## 插槽` / `## 方法` **标题下第一张连续表格**的首列（避免字段说明表被误读）；
 *   - 标题必须就是 `插槽`（否则 `## 插槽用法` 之类会整页收进来）；
 *   - 组件侧：插槽 = 模板里 `<slot name="x">` + 默认 `<slot>`（`default`）；
 *     方法 = `defineExpose({ ... })` 的键（含展开写法只认字面量键）；
 *   - 解析不出组件的页面整体跳过（只读报告里提示，不阻断）。
 *
 * 用法：
 *   node scripts/check-doc-slots-methods.js              # 阻断检查
 *   node scripts/check-doc-slots-methods.js --report     # 打印明细
 *   node scripts/check-doc-slots-methods.js --update-baseline
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from "fs";
import { join, resolve, relative, dirname, basename } from "path";
import { createPropsAnalysis } from "./lib/props-analysis.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const DOCS = join(ROOT, "docs", "components");
const BASELINE_FILE = join(import.meta.dirname, "doc-slots-methods-baseline.json");

/**
 * ⚠️ 必须先剥注释：`defineExpose` 里给方法写 JSDoc 是常态（input.vue 的
 *    `focus` / `blur` / `select` 三个键前面各有一行注释），不剥掉会把带注释的
 *    条目整条漏掉，把真实方法误判成幻影。
 */
const { stripComments } = createPropsAnalysis(ROOT);

/**
 * 函数式 API 页：文档里的「方法」是 **静态函数**（`Message.success()`），
 * 不是实例方法，`defineExpose` 里当然没有 ⇒ 与 `check-docs.js` 的 METHOD_ONLY 同源。
 */
const METHOD_ONLY = new Set(["message", "notification"]);

/**
 * 动态插槽名 ⇒ 静态解析不出名字全集，只能跳过（否则会把真实插槽判成幻影）。
 *
 * ⚠️ 这里不是「免死金牌」：下列 3 页已在 2026-10-20 **逐条人工复核**，确认文档里的
 *    插槽都真实存在（table 6 个 / crud-page 9 个 / filter-criteria 3 个）。
 *    若将来要给这些页加插槽，复核责任回到人 —— 守卫帮不上。
 */
const DYNAMIC_SLOT_PAGES = new Set(["table", "crud-page", "filter-criteria"]);

/** 标题必须就是插槽/方法表（与 audit-emits 的降噪规则同源） */
const SLOT_HEADING = /^#{2,4}\s*(?:[\w一-龥]+\s+)?插槽$/;
const METHOD_HEADING = /^#{2,4}\s*(?:[\w一-龥]+\s+)?方法(?:（[^）]*）)?$/;

/**
 * 取标题下第一张连续表格的首列标识符。
 *
 * ⚠️ 必须**先认表头**：`flow-chart.md` 的 `### Expose 方法` 之后紧跟的第一张表其实是
 *    「键盘快捷键」表（首列 `Escape` / `Arrow` / `Shift+Arrow`），不校验表头就会把
 *    按键名当成方法名，制造 2 个假幻影。
 */
function firstTableFirstColumn(text, headingRe, headerRe) {
  const lines = text.split("\n");
  const names = [];
  // ⚠️ 必须扫**所有**同名标题：`table.md` 有两张插槽表（`### 插槽` 声明式列 +
  //    `## 插槽` 表级插槽），只看第一张会把第二类整类漏掉。
  for (let h = 0; h < lines.length; h++) {
    if (!headingRe.test(lines[h].trim())) continue;
    let sawHeader = false;
    let sawTable = false;
    for (let i = h + 1; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (/^#{2,4}\s/.test(trimmed)) break; // 下一节标题 ⇒ 本节结束
      if (!trimmed.startsWith("|")) {
        if (trimmed === "") continue;
        if (sawTable) break;
        continue;
      }
      const cells = trimmed.split("|").map((s) => s.trim());
      const cell = (cells[1] ?? "").replace(/`/g, "");
      if (!cell || /^-+$/.test(cell)) continue;
      if (!sawHeader) {
        // 首行的首列必须像表头（插槽名 / 方法名 / 名称 …），否则这张表不是我们要的
        if (!headerRe.test(cell)) break;
        sawHeader = true;
        sawTable = true;
        continue;
      }
      if (!/^[A-Za-z_$][\w$-]*$/.test(cell)) continue;
      names.push(cell);
    }
  }
  return names;
}

/** 表头识别：`插槽名` / `插槽` / `name` / `slot` */
const SLOT_HEADER_RE = /^(?:插槽名?|名称|name|slot)$/i;
/** 表头识别：`方法名` / `方法` / `名称` / `function` / `method` */
const METHOD_HEADER_RE = /^(?:方法名?|名称|function|method)$/i;

/**
 * 组件里声明的插槽名（含 `default` = 无 name 的 `<slot>`）。
 *
 * ⚠️ 返回 null 表示该组件用了**动态插槽名**（`<slot :name="col.key">`）——
 *    静态解析不出名字全集，此时**跳过**比对（宁可漏报，不可误报）。
 *    实证：table.vue 的列插槽就是动态名，按字面量比对会把 `value` / `operator`
 *    等真实插槽全判成幻影。
 */
function declaredSlots(source) {
  if (/<slot\b[^>]*:name\s*=/.test(source)) return null;
  const slots = new Set();
  // ① 模板写法：`<slot name="x">`（无 name 即 default）
  for (const m of source.matchAll(/<slot\b[^>]*>/g)) {
    const name = m[0].match(/name\s*=\s*"([^"]+)"/);
    slots.add(name ? name[1] : "default");
  }
  // ② 渲染函数写法（`tree-node.ts` 一类 .ts 组件）：`slots.foo(` / `slots["expand-icon"](`
  for (const m of source.matchAll(/\bslots\.([A-Za-z_$][\w$]*)\s*\(/g)) slots.add(m[1]);
  for (const m of source.matchAll(/\bslots\[\s*"([^"]+)"\s*\]\s*\(/g)) slots.add(m[1]);
  return slots;
}

/**
 * 把 `defineExpose({ ... })` 的**顶层**条目按逗号切开（括号/花括号内不切）。
 * 简写条目（`{ focus, blur }`）必须与 `key: value` 同等对待 ——
 * 实测 loading-bar / input 全是简写，只认 `key:` 会把 6 个真实方法全判成幻影。
 */
function topLevelEntries(body) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of body) {
    if (ch === "{" || ch === "(" || ch === "[") depth++;
    else if (ch === "}" || ch === ")" || ch === "]") depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((s) => s.trim()).filter(Boolean);
}

/**
 * 组件 `defineExpose` 暴露的键。
 * ⚠️ 只认**字面量键**：`defineExpose({ ...ctx })` 这种展开写法静态解析不出来，
 *    此时该函数返回 null ⇒ 调用方跳过该组件的方法比对（不制造假阳性）。
 */
function exposedKeys(source, isTs) {
  const at = source.indexOf("defineExpose(");
  // ⚠️ 没有 `defineExpose`：
  //   - `.vue` ⇒ 确实什么都没暴露，贡献空集（否则 `loading-bar.md` 会因同页 import 的
  //     `button.vue` 没有 expose 而整页跳过，白白丢掉 6 个方法的比对）；
  //   - `.ts` 渲染函数组件 ⇒ 可能走 `setup(ctx)` 的 `ctx.expose`，静态解析不出 ⇒ 未知（跳过）。
  if (at === -1) return isTs ? null : new Set();
  let i = at + "defineExpose(".length;
  while (i < source.length && /\s/.test(source[i])) i++;
  if (source[i] !== "{") return null;
  const start = i;
  let depth = 0;
  for (; i < source.length; i++) {
    if (source[i] === "{") depth++;
    else if (source[i] === "}") {
      depth--;
      if (depth === 0) break;
    }
  }
  const body = source.slice(start + 1, i);
  const keys = new Set();
  for (const entry of topLevelEntries(body)) {
    if (entry.startsWith("...")) return null; // 整包展开：解析不出，交给调用方跳过
    // `key: value` 取冒号前的标识符；`key` 单独出现即简写
    const named = entry.match(/^([A-Za-z_$][\w$]*)\s*:/);
    if (named) {
      keys.add(named[1]);
      continue;
    }
    const shorthand = entry.match(/^([A-Za-z_$][\w$]*)$/);
    if (shorthand) keys.add(shorthand[1]);
  }
  return keys;
}

/**
 * 文档页 → 组件文件。
 *
 * ⚠️ 不能只信 import：`loading-bar.md` 的示例里只 import 了 `YdButton`（用于触发按钮），
 *    真正被文档描述的 `loading-bar.vue` 根本没被 import —— 只按 import 解析会把
 *    start / finish / setPercent 等 6 个真实方法全判成幻影。
 *    规则：import 命中里有与页面同名的组件 ⇒ 只用它们；否则 `import 目标 ∪ 同名组件`。
 */
function resolveTargets(text, df, allVue) {
  const page = basename(df, ".md");
  const refs = [...text.matchAll(/(?:\.\.\/)+src\/components\/[^\s'"`)]+\.vue/g)].map((x) => x[0]);
  const imported = [];
  for (const r of refs) {
    const abs = relative(ROOT, resolve(DOCS, r)).replace(/\\/g, "/");
    if (allVue.has(abs)) imported.push(abs);
  }
  const stripExt = (k) => basename(k).replace(/\.(vue|ts)$/, "");
  const sameName = [...allVue.keys()].filter((k) => stripExt(k) === page);
  const importedSameName = imported.filter((k) => stripExt(k) === page);
  if (importedSameName.length) return importedSameName;
  const out = new Set([...imported, ...sameName]);
  return [...out];
}

// ── 收集所有组件文件（.vue 与 .ts）──
//    ⚠️ 只收 `.vue` 会漏掉 `tree-node.ts` 这类**渲染函数组件**，对应文档页只能跳过。
const allVue = new Map();
(function walk(d) {
  for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const full = join(d, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith(".vue") || (e.name.endsWith(".ts") && !e.name.endsWith(".d.ts")))
      allVue.set(relative(ROOT, full).split("\\").join("/"), full);
  }
})(join(ROOT, "src"));

const found = [];
const skipped = [];

for (const df of readdirSync(DOCS).filter((f) => f.endsWith(".md"))) {
  const text = readFileSync(join(DOCS, df), "utf8");
  const page0 = basename(df, ".md");
  const docSlots = DYNAMIC_SLOT_PAGES.has(page0)
    ? []
    : firstTableFirstColumn(text, SLOT_HEADING, SLOT_HEADER_RE);
  const docMethods = METHOD_ONLY.has(page0)
    ? []
    : firstTableFirstColumn(text, METHOD_HEADING, METHOD_HEADER_RE);
  if (!docSlots.length && !docMethods.length) continue;

  const targets = resolveTargets(text, df, allVue);
  if (!targets.length) {
    skipped.push(`${df}（未解析到组件）`);
    continue;
  }

  let slots = new Set();
  let methods = new Set();
  let slotsUnknown = false;
  let methodsUnknown = false;
  for (const t of targets) {
    const src = stripComments(readFileSync(allVue.get(t), "utf8"));
    const s = declaredSlots(src);
    if (s === null) slotsUnknown = true;
    else for (const n of s) slots.add(n);
    const keys = exposedKeys(src, t.endsWith(".ts"));
    if (keys === null) methodsUnknown = true;
    else for (const k of keys) methods.add(k);
  }

  const page = df.replace(/\.md$/, "");
  if (!slotsUnknown) {
    for (const n of docSlots) {
      const real = n === "-" || n === "default" ? "default" : n;
      if (!slots.has(real)) found.push(`slot:${page}::${n}`);
    }
  } else if (docSlots.length) {
    skipped.push(`${df}（含动态插槽名，插槽比对跳过）`);
  }
  if (!methodsUnknown) {
    for (const n of docMethods) if (!methods.has(n)) found.push(`method:${page}::${n}`);
  } else if (docMethods.length) {
    skipped.push(`${df}（defineExpose 含展开写法，方法比对跳过）`);
  }
}

const foundSet = new Set(found);

if (process.argv.includes("--report")) {
  for (const k of [...foundSet].sort()) console.log(k);
  console.log(`\n跳过 ${skipped.length} 页：`);
  for (const s of skipped) console.log(`   • ${s}`);
  process.exit(0);
}

if (process.argv.includes("--update-baseline")) {
  const next = [...foundSet].sort((a, b) => a.localeCompare(b));
  writeFileSync(BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入基线 ${relative(ROOT, BASELINE_FILE)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：修掉一处文档就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

const baseline = existsSync(BASELINE_FILE)
  ? new Set(JSON.parse(readFileSync(BASELINE_FILE, "utf8")))
  : new Set();
const newly = [...foundSet].filter((k) => !baseline.has(k)).sort((a, b) => a.localeCompare(b));
const stale = [...baseline].filter((k) => !foundSet.has(k)).sort((a, b) => a.localeCompare(b));

if (newly.length) {
  console.error(
    `\n❌ [doc-slots-methods] ${newly.length} 处**文档写了但组件没有**的插槽/方法：\n` +
      newly.map((k) => `   • ${k}`).join("\n") +
      `\n→ 用户照文档填插槽 / 调方法会静默失效。三选一：① 改文档 ② 补实现 ` +
      `③ 记入基线 \`node scripts/check-doc-slots-methods.js --update-baseline\`。`,
  );
}
if (stale.length) {
  console.error(
    `\n❌ [doc-slots-methods] 基线里有 ${stale.length} 处已经不存在：\n` +
      stale.map((k) => `   • ${k}`).join("\n") +
      `\n→ 基线只允许收缩。请运行 \`node scripts/check-doc-slots-methods.js --update-baseline\` 同步。`,
  );
}
if (newly.length || stale.length) process.exit(1);

console.log(
  `✅ Doc slots/methods guard passed（${foundSet.size} 处 = 基线，0 个新增；跳过 ${skipped.length} 页）`,
);
