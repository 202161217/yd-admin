/**
 * emits 审计脚本（只读，不阻断 CI）
 *
 * 背景（2026-10-09 全量审计实证）：
 *   `defineEmits<Emits>()` 只约束「能不能 emit 某个名字」，**不约束「声明了的事件有没有真的被 emit」**。
 *   因此「文档/类型里承诺了一个事件，但全库从未发射」可以长期潜伏：
 *   - `vue-tsc` 不查（TS 没有「声明即必须使用」的语义）；
 *   - `oxlintrc.json` 里虽配了 `vue/no-unused-emit-declarations`，但
 *     ① oxlint 1.85 的 vue 插件**没有这条规则**（46 条 vue 规则里没有它），
 *     ② `vp lint` 也没有传 `--vue-plugin`（该插件在 oxlint 中默认关闭）
 *     → 实测对「声明了 3 个、只 emit 了 2 个」的 .vue 报 0 告警。
 *
 * 本脚本做三向比对：
 *   ① 声明 → 调用：解析每个 `defineEmits<T>()`（含 inline 类型字面量、命名 interface、
 *      `interface X extends Y` 继承链），与「本组件 + 相对 import 闭包内」的
 *      `emit("x")` / `$emit('x')`（含 `<template>`）比对，找**死事件**。
 *   ② 动态名：`emit(`update:${key}`)` 这类拼接发射，类型检查完全覆盖不到，单独列出。
 *   ③ 文档：解析 `docs/components/*.md` 的 `## 事件` 表，与组件声明比对，找**文档漂移**。
 *
 * 用法：node scripts/audit-emits.mjs
 *
 * ⚠️ 已知解析噪声：文档事件表若用「多行单元格 / 二级表头」写法，会被误读为事件名
 *   （calendar / voice-input / knowledge-graph 出现过）。结论需人工复核。
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from "fs";
import { join, resolve, dirname, relative, basename } from "path";
import { createEmitsAnalysis } from "./lib/emits-analysis.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const DOCS = join(ROOT, "docs", "components");

/**
 * 解析逻辑全部下沉到 `lib/emits-analysis.mjs` —— 与 `check-event-listeners.js`
 * **同源**。两处若各自实现，「声明集」会漂移，使用者无法判断该信哪个。
 */
const { allFiles, read, localDeps, emitInfo, componentMeta } = createEmitsAnalysis(ROOT);

// ---------------- 主流程 ----------------
/**
 * ⚠️ 遍历**全部** `src/**` 文件，而不是只遍历 `.vue`：
 *   选项式组件（`defineComponent({ name, emits: [...] })`）根本不在 `.vue` 里
 *   —— 实测 `tree-node.ts` 声明了 9 个事件、承载 27 处监听，只扫 `.vue` 会整体漏掉。
 *   `componentMeta` 只在真的解析出声明集时才返回非空，故不会引入噪声。
 */
const comp = [];
for (const file of allFiles) {
  const { declared: declaredSet, via } = componentMeta(file);
  if (!declaredSet.size) continue;

  const declared = declaredSet;

  const statics = new Set();
  const dynamics = new Set();
  for (const f of localDeps(file)) {
    const { statics: s, dynamics: dy } = emitInfo(f);
    for (const n of s) statics.add(n);
    for (const n of dy) dynamics.add(n);
  }

  const missing = [];
  const dynamicCovered = [];
  for (const n of declared) {
    if (statics.has(n)) continue;
    if ([...dynamics].some((p) => n.startsWith(p))) dynamicCovered.push(n);
    else missing.push(n);
  }

  comp.push({
    file: relative(ROOT, file).replace(/\\/g, "/"),
    declared: [...declared],
    missing,
    dynamicCovered,
    dynamics: [...dynamics],
  });
}

// ---------------- 文档事件表解析（供阻断门禁复用） ----------------
/**
 * 取某页「## 事件」标题下**第一张连续表格**的事件名。
 *
 * 两条降噪规则都是实测逼出来的（2026-10-20）：
 *   1. **标题必须就是事件表**：`/^#{2,4}\s*(?:[\w一-龥]+\s+)?事件$/`。
 *      `calendar.md` 的 `## 事件类型样式`（todo / event / deadline / reminder）
 *      会被宽松匹配整页收进来，制造 5 个假幻影。
 *   2. **只取第一张连续表格**：`voice-input.md` 在事件表之后还有一张
 *      `stop` 的 payload 字段表（text / blob / duration …），不限制就会整张误读。
 */
const EVENT_HEADING_RE = /^#{2,4}\s*(?:[\w一-龥]+\s+)?事件$/;
function docEventNames(text) {
  const lines = text.split("\n");
  const names = [];
  // ⚠️ 必须扫**所有**事件标题：`checkbox.md` 有 `## Checkbox 事件` 与
  //    `## CheckboxGroup 事件` 两张表，`radio.md` 同理。原来用 `findIndex`
  //    只取第一个标题，第二张表的事件从未被幻影通道检查过 —— 负向验证：
  //    往 `## CheckboxGroup 事件` 表注入不存在的 `ghostEvent`，守卫仍 exit 0。
  //    （`check-doc-slots-methods.js` 在第十六轮已修过同族缺陷，本文件漏改。）
  for (let h = 0; h < lines.length; h++) {
    if (!EVENT_HEADING_RE.test(lines[h].trim())) continue;
    const level = (lines[h].trim().match(/^#+/) ?? ["##"])[0].length;
    let sawTable = false;
    for (let i = h + 1; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      const m = trimmed.match(/^(#+)\s/);
      if (m && m[1].length <= level) break; // 同级或更高级 ⇒ 本节结束
      if (!trimmed.startsWith("|")) {
        // 空行允许出现在表内（部分表格会空行分隔），但一旦出现**非表格文本**就结束
        if (trimmed === "") continue;
        if (sawTable) break;
        continue;
      }
      const cells = trimmed.split("|").map((s) => s.trim());
      const name = (cells[1] ?? "").replace(/`/g, "");
      if (!name || name === "事件名" || /^-+$/.test(name)) continue;
      // 事件名必须是合法标识符（可含 `:` 的 v-model 形式，如 `update:modelValue`）；
      // 含空格/中文的一律不是事件名。⚠️ 字符类必须显式含 `:`——漏掉会让全部
      // update:* 行被静默丢弃，幻影事件守卫对 v-model 事件族完全失明（六审实锤）。
      if (!/^[A-Za-z_$][\w$:-]*$/.test(name)) continue;
      names.push(name);
      sawTable = true;
    }
  }
  return names;
}

// ---------------- 反向通道：组件 emit 了、文档没写 ----------------
const docsFiles2 = readdirSync(DOCS).filter((f) => f.endsWith(".md"));
/**
 * 前两条件都只查「文档有、组件没有」（幻影）与「声明了、从不 emit」（死事件）。
 * 反向 —— **组件声明并真的 emit 了、文档的事件表里没有** —— 无人覆盖，属可发现性
 * 缺陷：消费者不知道能监听什么。第十六轮实测 `YdLayoutHeader` 13 个事件全缺，
 * 当时只手工补了文档，没有守卫防回归。
 *
 * 判据（与 `check-doc-slots-methods` 的插槽/方法反向通道同构）：
 *   - 只看**有同名文档页**的组件（内部渲染件如 `message.vue` 无独立页，天然跳过）；
 *   - 比对范围限定在「## 事件」**章节正文**（标题到下一个同级/更高级标题）——
 *     整页 `includes` 会被属性表里的同名词误命中（第十六轮踩过）；
 *   - `update:modelValue` / `update:xxx` 允许以 `v-model` / `v-model:xxx` 记录；
 *   - `FUNCTIONAL_API_PAGES` 跳过（`Message` / `Notification` 的 `destroy` 是内部
 *     挂载件的生命周期事件，函数式 API 不对外暴露它）。
 */
const FUNCTIONAL_API_PAGES = new Set(["message", "notification"]);

function docEventSectionText(text) {
  const lines = text.split("\n");
  const bodies = [];
  for (let h = 0; h < lines.length; h++) {
    const head = lines[h].trim();
    if (!EVENT_HEADING_RE.test(head)) continue;
    const level = (head.match(/^#+/) ?? ["##"])[0].length;
    const body = [];
    for (let i = h + 1; i < lines.length; i++) {
      const t = lines[i].trim();
      const m = t.match(/^(#+)\s/);
      if (m && m[1].length <= level) break;
      body.push(lines[i]);
    }
    bodies.push(body.join("\n"));
  }
  return bodies.join("\n");
}

const compByPathForUndoc = new Map(comp.map((c) => [c.file, c]));
const undocEvents = [];
for (const df of docsFiles2) {
  const page = basename(df, ".md");
  if (FUNCTIONAL_API_PAGES.has(page)) continue;
  const full = join(DOCS, df);
  const text = read(full);

  let targets = [];
  for (const r of [...text.matchAll(/(?:\.\.\/)+src\/components\/[^\s'"`)]+\.vue/g)].map(
    (x) => x[0],
  )) {
    const abs = relative(ROOT, resolve(dirname(full), r)).replace(/\\/g, "/");
    if (compByPathForUndoc.has(abs)) targets.push(abs);
  }
  const sameName = comp.filter((c) => basename(c.file).replace(/\.(vue|ts)$/, "") === page);
  // ⚠️ 文档示例常 import 一整套组件（`layout-footer.md` 为了演示完整布局同时引了
  // layout-header），不能把**所有** import 目标的声明都算成该页应文档化的内容 ——
  // 那会把 header 的 14 个事件全记到 footer 页上（实测 19 条假阳性）。
  //
  // 判据分三级：
  //   ① 页面有同名组件**且它声明了事件** ⇒ 只比对它；
  //   ② 页面在源码里**有同名文件**但它没有 emits（`layout-footer.vue`）⇒ 跳过
  //      —— 注意不能只看 `sameName`：`comp` 只收「声明了事件」的组件，
  //      `layout-footer.vue` 压根不在里面，会让本页错误地落到第 ③ 级；
  //   ③ 页面没有任何同名源文件（`crud-page.md` 这类聚合页）⇒ 回落到 import 目标。
  const hasSameNameSource = allFiles.some((f) => basename(f).replace(/\.(vue|ts)$/, "") === page);
  if (sameName.length) {
    targets = sameName.map((c) => c.file);
  } else if (hasSameNameSource) {
    continue;
  }
  if (!targets.length) continue;

  const scope = docEventSectionText(text);
  for (const t of targets) {
    // ⚠️ 只对**组件**要求文档：`use-chat.ts` 这类 composable 也声明 emit，
    // 但它的「事件」是宿主回调而非模板监听面，没有对应组件页，天然被上面的
    // 同名匹配过滤掉；`.ts` 渲染函数组件（tree-node）仍纳入。
    if (!/\/components\//.test(t)) continue;
    for (const n of compByPathForUndoc.get(t).declared) {
      if (scope.includes(n)) continue;
      // `update:modelValue` / `update:xxx` 是 `v-model` 的实现细节，Vue 惯例上
      // 由 `v-model` 绑定表达，文档不单列进事件表；只有**组件自定义**的
      // `update:foo` 才要求出现（此时消费者必须写 `v-model:foo` 才能用）。
      if (n === "update:modelValue") continue;
      if (n.startsWith("update:")) {
        const field = n.slice("update:".length);
        const esc = field.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`v-model:${esc}\\b`).test(text)) continue;
      }
      undocEvents.push(`${page}::${n}`);
    }
  }
}

const UNDOC_BASELINE_FILE = join(import.meta.dirname, "emits-undoc-baseline.json");
const undocFound = new Set(undocEvents);

if (process.argv.includes("--update-undoc-baseline")) {
  const next = [...undocFound].sort((a, b) => a.localeCompare(b));
  writeFileSync(UNDOC_BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入未文档化事件基线 ${relative(ROOT, UNDOC_BASELINE_FILE)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：补一处文档就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

const UNDOC_BASELINE = existsSync(UNDOC_BASELINE_FILE)
  ? new Set(JSON.parse(readFileSync(UNDOC_BASELINE_FILE, "utf-8")))
  : new Set();
const newUndocEvents = [...undocFound].filter((k) => !UNDOC_BASELINE.has(k)).sort();
const staleUndocEvents = [...UNDOC_BASELINE].filter((k) => !undocFound.has(k)).sort();
const undocBlocking = newUndocEvents.length > 0 || staleUndocEvents.length > 0;

// ---------------- 幻影事件基线（供 pnpm guard 阻断） ----------------
/**
 * 「文档有、组件没声明」的事件 —— 与 `check-docs.js` 的幻影 prop 同构的反方向：
 * 用户在文档里看到 `<Comp @foo="…">`，实际 `foo` 永远不会触发。
 * 存量记基线，**新增即阻断**（`--update-phantom-baseline` 同步）。
 */
// ⚠️ `byCompPath` 在文件后半段才声明（`--check` 分支会提前 exit），这里另建索引
const compByPath = new Map(comp.map((c) => [c.file, c]));
const phantomEvents = [];
for (const df of docsFiles2) {
  const full = join(DOCS, df);
  const text = read(full);
  const evNames = docEventNames(text);
  if (!evNames.length) continue;
  const refs = [...text.matchAll(/(?:\.\.\/)+src\/components\/[^\s'"`)]+\.vue/g)].map((x) => x[0]);
  const targets = [];
  for (const r of refs) {
    const abs = relative(ROOT, resolve(dirname(full), r)).replace(/\\/g, "/");
    if (compByPath.has(abs)) targets.push(abs);
  }
  if (!targets.length) {
    const base = basename(df, ".md");
    for (const c of comp)
      if (basename(c.file).replace(/\.(vue|ts)$/, "") === base) targets.push(c.file);
  }
  if (!targets.length) continue; // 解析不出组件 → 只读报告里已提示，不阻断
  const declaredUnion = new Set();
  for (const t of targets) for (const n of compByPath.get(t).declared) declaredUnion.add(n);
  for (const n of evNames)
    if (!declaredUnion.has(n)) phantomEvents.push(`${df.replace(/\.md$/, "")}::${n}`);
}

const PHANTOM_BASELINE_FILE = join(import.meta.dirname, "emits-phantom-baseline.json");
const phantomFound = new Set(phantomEvents);

if (process.argv.includes("--update-phantom-baseline")) {
  const next = [...phantomFound].sort((a, b) => a.localeCompare(b));
  writeFileSync(PHANTOM_BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入幻影事件基线 ${relative(ROOT, PHANTOM_BASELINE_FILE)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：修掉一处文档就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

const PHANTOM_BASELINE = existsSync(PHANTOM_BASELINE_FILE)
  ? new Set(JSON.parse(readFileSync(PHANTOM_BASELINE_FILE, "utf-8")))
  : new Set();

const newPhantomEvents = [...phantomFound].filter((k) => !PHANTOM_BASELINE.has(k)).sort();
const stalePhantomEvents = [...PHANTOM_BASELINE].filter((k) => !phantomFound.has(k)).sort();
const phantomBlocking = newPhantomEvents.length > 0 || stalePhantomEvents.length > 0;

// ---------------- 死事件基线（供 pnpm guard 阻断） ----------------
/**
 * 基线机制与 `check-naming` / `check-config-consumers` 同构：
 *   - **新出现的死事件** → 报错（这才是本守卫的价值）；
 *   - **基线里有、但已被修掉** → 也报错，要求同步删掉该行（防止基线变成免死金牌）。
 *
 * 只对「① 死事件」建基线。「③ 文档漂移」噪声较大（多行单元格/二级表头会被误读），
 * 暂只输出报告、不阻断；但「文档有、组件没声明」已按上面两条降噪规则升级为阻断
 * （`emits-phantom-baseline.json`）。
 */
const deadList = [];
for (const c of comp) for (const n of c.missing) deadList.push({ file: c.file, event: n });
const found = new Set(deadList.map((d) => `${d.file}::${d.event}`));

const BASELINE_FILE = join(import.meta.dirname, "emits-baseline.json");

if (process.argv.includes("--update-baseline")) {
  const next = [...found].sort((a, b) => a.localeCompare(b));
  writeFileSync(BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入基线 ${relative(ROOT, BASELINE_FILE)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：修掉一项死事件就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

if (process.argv.includes("--check")) {
  const baseline = existsSync(BASELINE_FILE)
    ? new Set(JSON.parse(readFileSync(BASELINE_FILE, "utf8")))
    : new Set();
  const newlyDead = [...found].filter((k) => !baseline.has(k)).sort((a, b) => a.localeCompare(b));
  const staleBaseline = [...baseline]
    .filter((k) => !found.has(k))
    .sort((a, b) => a.localeCompare(b));

  if (newlyDead.length) {
    console.error(
      `❌ [emits] 新增 ${newlyDead.length} 个**死事件**` +
        `（\`defineEmits\` 声明了却全库从未 emit → 类型/文档承诺了但永不触发）：\n`,
    );
    for (const key of newlyDead) console.error(`   • ${key.replace("::", "  →  ")}`);
    console.error(
      `\n共 ${comp.length} 个组件 / ${found.size} 个死事件（基线 ${baseline.size} + 新增 ${newlyDead.length}）。` +
        `\n→ 三选一：① 补发射 ② 删除声明（连同文档）③ 确为对外保留则记入基线。`,
    );
    process.exit(1);
  }
  if (staleBaseline.length) {
    console.error(
      `❌ [emits] 基线里有 ${staleBaseline.length} 项**已不再是死事件**：\n` +
        staleBaseline.map((k) => `   • ${k.replace("::", "  →  ")}`).join("\n") +
        `\n→ 基线只允许收缩。请运行 \`node scripts/audit-emits.mjs --update-baseline\` 同步。`,
    );
    process.exit(1);
  }
  if (phantomBlocking) {
    if (newPhantomEvents.length) {
      console.error(
        `\n❌ [emits] ${newPhantomEvents.length} 处**文档写了但组件不 emit**的事件（幻影事件）：\n` +
          newPhantomEvents.map((k) => `   • ${k}`).join("\n") +
          `\n→ 用户在文档里看到 \`@foo\` 却永远等不到它。三选一：① 改文档名 / 删行 ② 给组件补 emit ③` +
          ` 记入基线 \`node scripts/audit-emits.mjs --update-phantom-baseline\`。`,
      );
    }
    if (stalePhantomEvents.length) {
      console.error(
        `\n❌ [emits] 幻影事件基线里有 ${stalePhantomEvents.length} 处已经不存在（文档已修或组件已补）：\n` +
          stalePhantomEvents.map((k) => `   • ${k}`).join("\n") +
          `\n→ 基线只允许收缩。请运行 \`node scripts/audit-emits.mjs --update-phantom-baseline\` 同步。`,
      );
    }
    process.exit(1);
  }

  if (undocBlocking) {
    if (newUndocEvents.length) {
      console.error(
        `\n❌ [emits] ${newUndocEvents.length} 处**组件有但文档没写**的事件：\n` +
          newUndocEvents.map((k) => `   • ${k}`).join("\n") +
          `\n→ 消费者不知道可以监听它们。补上「## 事件」表；确属内部实现则从 ` +
          `\`defineEmits\` 移除。确需保留则 \`node scripts/audit-emits.mjs --update-undoc-baseline\`。`,
      );
    }
    if (staleUndocEvents.length) {
      console.error(
        `\n❌ [emits] 未文档化事件基线里有 ${staleUndocEvents.length} 处已经不存在：\n` +
          staleUndocEvents.map((k) => `   • ${k}`).join("\n") +
          `\n→ 基线只允许收缩。请运行 \`node scripts/audit-emits.mjs --update-undoc-baseline\` 同步。`,
      );
    }
    process.exit(1);
  }

  console.log(
    `✅ Emits guard passed（${comp.length} 个组件，${found.size} 个死事件 = 基线，0 个新增；` +
      `幻影事件 ${phantomFound.size} 项 = 基线，0 个新增；` +
      `未文档化事件 ${undocFound.size} 项 = 基线，0 个新增）`,
  );
  process.exit(0);
}

console.log(
  `总组件数: ${comp.length} | 声明事件总数: ${comp.reduce((a, c) => a + c.declared.length, 0)}\n`,
);
console.log("############ 1) 声明了但从未 emit（死事件）############");
let dead = 0;
for (const c of comp) {
  if (!c.missing.length) continue;
  dead += c.missing.length;
  console.log(`- ${c.file}`);
  for (const n of c.missing) console.log(`    ❌ ${n}`);
}
console.log(`小计：${dead} 个死事件，涉及 ${comp.filter((c) => c.missing.length).length} 个组件\n`);

console.log("############ 2) 靠动态拼接发射（类型检查覆盖不到）############");
for (const c of comp) {
  if (!c.dynamicCovered.length) continue;
  console.log(`- ${c.file}`);
  console.log(`    ⚠️ 声明项仅由动态名发射: ${c.dynamicCovered.join(", ")}`);
  console.log(`    ⚠️ 动态前缀: ${c.dynamics.join(", ")}`);
}
console.log();

// ---------------- 文档比对 ----------------
const byCompPath = new Map(comp.map((c) => [c.file, c]));
const docsFiles = readdirSync(DOCS).filter((f) => f.endsWith(".md"));
console.log("############ 3) 文档「事件」表 vs 组件声明 ############");
let docPages = 0;
for (const df of docsFiles) {
  const full = join(DOCS, df);
  const text = read(full);
  // 与阻断侧同源：EVENT_HEADING_RE 锚定 + 标识符过滤 + 只取第一张连续表，
  // 否则「## 事件类型样式」整节、表头单元格、payload 字段表都会被误读成事件名
  const evNames = docEventNames(text);
  if (!evNames.length) continue;
  docPages++;
  // 文档引用的组件：优先按 import 路径，兜底按同名文件
  const refs = [...text.matchAll(/(?:\.\.\/)+src\/components\/[^\s'"`)]+\.vue/g)].map((x) => x[0]);
  const targets = [];
  for (const r of refs) {
    const abs = relative(ROOT, resolve(dirname(full), r)).replace(/\\/g, "/");
    if (byCompPath.has(abs)) targets.push(abs);
  }
  if (!targets.length) {
    const base = basename(df, ".md");
    for (const c of comp)
      if (basename(c.file).replace(/\.(vue|ts)$/, "") === base) targets.push(c.file);
  }
  if (!targets.length) {
    console.log(`- ${df}: 未解析到组件（事件表 ${evNames.length} 项，无法比对）`);
    continue;
  }
  const declaredUnion = new Set();
  for (const t of targets) for (const n of byCompPath.get(t).declared) declaredUnion.add(n);
  const notDeclared = evNames.filter((n) => !declaredUnion.has(n));
  const notDoc = [...declaredUnion].filter((n) => !evNames.includes(n));
  if (!notDeclared.length && !notDoc.length) continue;
  console.log(`- ${df}  →  ${targets.join(", ")}`);
  if (notDeclared.length) console.log(`    ❌ 文档有、组件没声明: ${notDeclared.join(", ")}`);
  if (notDoc.length) console.log(`    ⚠️ 组件声明了、文档没写: ${notDoc.join(", ")}`);
}
console.log(`\n含「事件」表的文档页数: ${docPages}`);
