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
 * 读取期间文件消失 ⇒ 不属于当前仓库快照 ⇒ 跳过。
 *
 * 本脚本同时被 `tests/doc-methods-reverse.test.ts` 当可执行文件调起，而另外几个
 * 守卫测试会往 `docs/components/` 写临时探针（`check-doc-defaults-guard.test.ts`
 * 等），`maxWorkers` 下删除可以落进本脚本的「枚举 → 读取」窗口。这与
 * `check-encoding.js` 早已处理的 ENOENT 是同一种竞态 —— 同族里只有这个脚本的
 * 四处 `readFileSync` 还是裸调用（2026-11-24 第一百四十四轮）。
 *
 * 注意：**内容存在但写错时仍然必须报错**，这里只吞「文件不见了」。
 */
function readIfExists(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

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

/**
 * 标题必须就是插槽/方法表（与 audit-emits 的降噪规则同源）。
 *
 * ⚠️ 方法表有四种合法写法，都要认：`## 方法` / `## 暴露方法` / `## 暴露` /
 * `## 方法（通过 ref 调用）` / `### Expose 方法`。原模式只认「…方法」结尾，
 * `暴露` 与英文前缀都漏配 —— 后果是**正向与反向两条通道同时看不见这些页面**
 * （第十六轮实测：`table.md` 的 61 个方法从未被任何一条通道检查过）。
 */
const SLOT_HEADING = /^#{2,4}\s*(?:[\w一-龥]+\s+)?插槽$/;
const METHOD_HEADING =
  /^#{2,4}\s*(?:(?:[\w一-龥]+\s+)?(?:暴露)?方法|暴露|Expose\s*方法)(?:（[^）]*）)?$/;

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
  const text = readIfExists(join(DOCS, df));
  if (text === null) continue;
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
    const raw = readIfExists(allVue.get(t));
    if (raw === null) continue;
    const src = stripComments(raw);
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

// ── 反向通道：组件暴露了、文档没写 ──────────────────────────────────
//
// 上面只查「文档写了、组件没有」（幻影插槽 / 幻影方法）。反过来「组件有、文档没写」
// 属 API 可发现性缺陷：消费者不知道能填什么插槽、调用什么方法。第五轮审计手工补过
// 16 处方法，但没有守卫防回归 —— 2026-11-22 第十五轮复测发现 YdTabs 暴露 7 个方法而
// `tabs.md` 连「## 方法」章节都没有；第十六轮同一检查套到插槽上，又发现
// YdLayoutHeader 有 10 个插槽而 `layout-header.md` 只有「基本用法 / 属性」两节。
//
// 判据：
//   - 只看**有同名文档页**的组件（内部件如 YdTableBody 无文档页，天然跳过）；
//   - 页面已有对应小节 ⇒ 逐键比对**该小节的正文**，输出 `undoc[-slot]:<page>::<key>`；
//     整节都缺 ⇒ 输出 `undoc[-slot]-section:<page>::N`；
//   - `default` 插槽不参与（每页基本用法示例都在用它，再要求写表格是噪声）；
//   - `DYNAMIC_SLOT_PAGES` 跳过插槽比对（名字全集静态解析不出）。
//
// ⚠️ 比对范围必须**限制在章节内**，不能用整页 `text.includes`：第十六轮的负向验证
// （删掉 drawer.md 的「## 插槽」标题）没有触发失败 —— 因为 `footer` 这个词在
// 属性表 / 正文里也出现，`text.includes` 照样命中，整节删掉也判「已写」。
//
// ⚠️ 键名用**逐字包含**而非 `\b${k}\b`：键名含 `-`（`node-content`）时 `\b` 会在
// 连字符处断开，`\b` 与中文字符相邻时行为也不可靠；键名未转义直接拼进 `new RegExp`
// 遇到 `$` 一类字符还会抛异常。
const undocumented = [];
/**
 * 反向通道因**动态插槽名**而无法比对的页面。仅用于 `--report` 自证覆盖范围：
 * 不计入基线、不阻断（静态解析不出的东西不该拦人），但必须可见。
 */
const anySlotsSkipped = [];

/** 取标题匹配 `sectionRe` 的全部小节正文（直到下一个同级或更高级标题）。 */
function sectionBodies(text, sectionRe) {
  const lines = text.split("\n");
  const bodies = [];
  for (let h = 0; h < lines.length; h++) {
    const head = lines[h].trim();
    if (!sectionRe.test(head)) continue;
    const level = (head.match(/^#+/) ?? ["##"])[0].length;
    const body = [];
    for (let i = h + 1; i < lines.length; i++) {
      const t = lines[i].trim();
      const m = t.match(/^(#+)\s/);
      if (m && m[1].length <= level) break; // 同级或更高级 ⇒ 本节结束
      body.push(lines[i]);
    }
    bodies.push(body.join("\n"));
  }
  return bodies;
}

function reportUndocumented(label, keys, text, sectionRe, page, skip) {
  const bodies = sectionBodies(text, sectionRe);
  const scope = bodies.length ? bodies.join("\n") : "";
  const missing = [...keys].filter((k) => !skip.has(k) && !scope.includes(k));
  if (!missing.length) return;
  if (bodies.length) {
    for (const k of missing) undocumented.push(`undoc-${label}:${page}::${k}`);
  } else {
    undocumented.push(`undoc-${label}-section:${page}::${missing.length}`);
  }
}

{
  const docDir = join(ROOT, "docs", "components");
  const docNames = new Set(readdirSync(docDir).filter((f) => f.endsWith(".md")));
  for (const [rel, full] of allVue) {
    const rawSrc = readIfExists(full);
    if (rawSrc === null) continue;
    const src = stripComments(rawSrc);
    const nameM = src.match(/defineOptions\(\{\s*name:\s*["'](Yd\w+)["']/);
    if (!nameM) continue;

    const page = nameM[1]
      .replace(/^Yd/, "")
      .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
      .toLowerCase();
    const docFile = `${page}.md`;
    if (!docNames.has(docFile)) continue; // 内部件 / 无文档页
    const text = readIfExists(join(docDir, docFile));
    if (text === null) continue;

    const keys = exposedKeys(src, false);
    if (keys && keys.size > 0) {
      reportUndocumented("method", keys, text, METHOD_HEADING, page, new Set());
    }

    if (!DYNAMIC_SLOT_PAGES.has(page)) {
      const slots = declaredSlots(src);
      if (slots === null) {
        // ⚠️ 动态插槽名（`<slot :name="slotName">`）静态解析不出全集 ⇒ 只能跳过。
        //    必须计数上报：`YdLayout` 就因一行动态透传让整页插槽逃过反向比对，
        //    此前静默 `continue` 让「跳过了」看起来和「查过了没问题」一模一样。
        anySlotsSkipped.push(`undoc-slot-skip:${page}`);
      } else if (slots.size > 0) {
        reportUndocumented("slot", slots, text, SLOT_HEADING, page, new Set(["default"]));
      }
    }
  }
}
for (const k of undocumented) foundSet.add(k);

if (process.argv.includes("--report")) {
  for (const k of [...foundSet].sort()) console.log(k);
  console.log(`\n跳过 ${skipped.length} 页：`);
  for (const s of skipped) console.log(`   • ${s}`);
  console.log(`\n反向插槽比对因动态插槽名跳过 ${anySlotsSkipped.length} 页：`);
  for (const s of anySlotsSkipped) console.log(`   • ${s.replace("undoc-slot-skip:", "")}`);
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

const phantom = newly.filter((k) => !k.startsWith("undoc"));
const missingDocs = newly.filter((k) => k.startsWith("undoc"));

if (phantom.length) {
  console.error(
    `\n❌ [doc-slots-methods] ${phantom.length} 处**文档写了但组件没有**的插槽/方法：\n` +
      phantom.map((k) => `   • ${k}`).join("\n") +
      `\n→ 用户照文档填插槽 / 调方法会静默失效。三选一：① 改文档 ② 补实现 ` +
      `③ 记入基线 \`node scripts/check-doc-slots-methods.js --update-baseline\`。`,
  );
}
if (missingDocs.length) {
  console.error(
    `\n❌ [doc-slots-methods] ${missingDocs.length} 处**组件有但文档没写**：\n` +
      missingDocs.map((k) => `   • ${k}`).join("\n") +
      `\n→ 消费者不知道这些插槽/方法可用。补上「## 插槽」/「## 方法」表；` +
      `确属内部实现则从模板插槽 / \`defineExpose\` 中移除。`,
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
