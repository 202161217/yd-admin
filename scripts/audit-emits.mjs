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
  const start = lines.findIndex((l) => EVENT_HEADING_RE.test(l.trim()));
  if (start === -1) return [];
  const names = [];
  let sawTable = false;
  for (let i = start + 1; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed.startsWith("|")) {
      // 空行允许出现在表内（部分表格会空行分隔），但一旦出现**非表格文本**就结束
      if (trimmed === "") continue;
      if (sawTable) break;
      continue;
    }
    const cells = trimmed.split("|").map((s) => s.trim());
    const name = (cells[1] ?? "").replace(/`/g, "");
    if (!name || name === "事件名" || /^-+$/.test(name)) continue;
    // 事件名必须是合法标识符（可含 `:` 的 v-model 形式）；含空格/中文的一律不是事件名
    if (!/^[A-Za-z_$][\w$-]*$/.test(name)) continue;
    names.push(name);
    sawTable = true;
  }
  return names;
}

// ---------------- 幻影事件基线（供 pnpm guard 阻断） ----------------
/**
 * 「文档有、组件没声明」的事件 —— 与 `check-docs.js` 的幻影 prop 同构的反方向：
 * 用户在文档里看到 `<Comp @foo="…">`，实际 `foo` 永远不会触发。
 * 存量记基线，**新增即阻断**（`--update-phantom-baseline` 同步）。
 */
const docsFiles2 = readdirSync(DOCS).filter((f) => f.endsWith(".md"));
// ⚠️ 这里必须自建索引：`byCompPath` 在文件后半段才声明（`--check` 分支会提前 exit）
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

  console.log(
    `✅ Emits guard passed（${comp.length} 个组件，${found.size} 个死事件 = 基线，0 个新增；` +
      `幻影事件 ${phantomFound.size} 项 = 基线，0 个新增）`,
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
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^##\s*事件/.test(l));
  if (start === -1) continue;
  docPages++;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (/^##\s/.test(lines[i])) {
      end = i;
      break;
    }
  }
  const evNames = [];
  for (const line of lines.slice(start, end)) {
    const cells = line.split("|").map((s) => s.trim());
    if (cells.length < 3) continue;
    const name = cells[1].replace(/`/g, "");
    if (!name || name === "事件名" || /^-+$/.test(name)) continue;
    evNames.push(name);
  }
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
