/**
 * 注册守卫 — CI 阻断脚本
 *
 * 背景：`src/plugin.ts` 的安装循环是
 *   for (const component of components) { const comp = component; if (comp.name) app.component(comp.name, component); }
 * ——「没写 name」或「忘了加进 components 数组」都会被**静默跳过**：`app.use(YdAdmin)` 看似成功，
 * 但模板里用 `<YdXxx>` 会在运行时才报 "Failed to resolve component"。本脚本把这两类漏注册
 * 提前到构建期。
 *
 * 检查项：
 *   1. 注册完整性：类别 barrel 导出的每个 `Yd*` 组件都必须出现在 `plugin.ts` 的 `components` 数组里。
 *   2. 名称一致性：数组里每个组件的源文件必须声明 `name: "<同名的 Yd*>"`，否则全局注册无效。
 *   3. 反向多余：数组里的标识符必须能在 `plugin.ts` 的 import 里找到来源（防止复制粘贴残留）。
 *   4. 未导出组件（反向盲区，审计 #9）：类别 barrel 是「导出侧」的起点，
 *      **一个组件目录若压根没被写进 barrel，就不在检查集合里** —— 新增组件忘加
 *      `index.ts` 导出时，本守卫（以及 `validate:exports` 的产物校验）都会静默放过。
 *      本项从「文件系统」出发反向比对，覆盖这个盲区。
 *   5. 样式清单新鲜度（CSS 按需拆分，审计 #1）：`src/resolver/style-map.generated.ts`
 *      必须与「模板扫描重算的依赖闭包」一致 —— 组件新增了内部 `<YdXxx>` 依赖却没重跑
 *      `pnpm styles:build` 时，消费者会拿到缺样式的组件（静默视觉破损）。
 *
 * 组件发现逻辑（resolveModule / findDeclaringFile / collectExportedNames 等）
 * 在 scripts/lib/component-registry.mjs —— 守卫与 build-styles.mjs 共用同一实现。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { join, relative } from "path";
import {
  COMP_ROOT,
  ROOT,
  collectExportedNames,
  collectReachableVue,
  findDeclaringFile,
  isComponentName,
  resolveModule,
} from "./lib/component-registry.mjs";

const PLUGIN = join(ROOT, "src", "plugin.ts");

/** 有意不全局注册的组件（内部基件 / 需业务显式引入的宿主型组件） */
const UNREGISTERED_BY_DESIGN = new Set([
  // R11-2 抽出的内部基件：只服务于 feedback-buttons / message-actions，不进公共 API
  "YdAiActionButton",
  "YdAiFeedbackPanel",
  // table 的内部渲染件：由 table/index.ts 导出（供 `yd-admin/data-display/table`
  // 子路径直接组合使用），但不注册全局、不进主 barrel 的公共组件面。
  "YdTableHeader",
  "YdTableBody",
]);

/**
 * 检查项 4 的**有意例外**：目录级「只导出函数/命令式 API，不导出组件」的模块，
 * 或**有意不对外导出**的库内共享基件。
 *
 * 判据（两条满足其一）：
 *   a. 该目录 `index.ts` 存在且只导出非组件 API（如 `message/` 的 `Message()`、
 *      `notification/` 的 `Notification()`）；
 *   b. 该组件目录**完全没有 `index.ts`**、且其 `.vue` 只被库内其它组件相对导入
 *      （如 `ai-action-button` / `ai-feedback-panel`，见下方 UNREGISTERED_BY_DESIGN
 *      同名条目与 `base/index.ts` 的说明注释）。
 */
const NON_COMPONENT_MODULES_BY_DESIGN = new Set([
  "message",
  "notification",
  // 有意不对外导出的库内共享基件（与 UNREGISTERED_BY_DESIGN 一一对应）
  "ai-action-button",
  "ai-feedback-panel",
]);

// ── 1. 收集类别 barrel 导出的组件名 ──────────────────────────────────
const exportedNames = collectExportedNames();

// ── 2. 解析 plugin.ts：import 映射 + components 数组 ─────────────────
const pluginSrc = readFileSync(PLUGIN, "utf-8");

const importMap = new Map(); // 标识符 -> 模块说明符
for (const m of pluginSrc.matchAll(/import\s+([A-Za-z0-9_]+)\s+from\s*["']([^"']+)["']/g)) {
  importMap.set(m[1], m[2]);
}
for (const m of pluginSrc.matchAll(/import\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)) {
  for (const spec of m[1].split(",")) {
    const parts = spec
      .trim()
      .split(/\s+as\s+/)
      .map((s) => s.trim());
    const local = parts[1] ?? parts[0];
    if (local && isComponentName(local)) importMap.set(local, m[2]);
  }
}

const arrStart = pluginSrc.indexOf("const components = [");
if (arrStart === -1) {
  console.error("❌ [registration] src/plugin.ts 未找到 `const components = [`");
  process.exit(1);
}
const arrBody = pluginSrc.slice(arrStart + 21, pluginSrc.indexOf("];", arrStart));
const registered = new Set(
  arrBody
    .replace(/\/\/[^\n]*/g, "")
    .split(/[,\n]/)
    .map((s) => s.trim())
    .filter((s) => isComponentName(s)),
);

// ── 3. 逐项检查 ──────────────────────────────────────────────────────
let failed = false;
/** @type {{ missing: string[], unnamed: string[], orphan: string[] }} */
const problems = { missing: [], unnamed: [], orphan: [] };

for (const name of [...exportedNames].sort((a, b) => a.localeCompare(b))) {
  if (registered.has(name) || UNREGISTERED_BY_DESIGN.has(name)) continue;
  problems.missing.push(name);
}

for (const name of [...registered].sort((a, b) => a.localeCompare(b))) {
  const spec = importMap.get(name);
  if (!spec) {
    problems.orphan.push(`${name}（plugin.ts 无对应 import）`);
    continue;
  }
  const modFile = resolveModule(PLUGIN, spec);
  if (!modFile) {
    problems.orphan.push(`${name}（import 路径无法解析：${spec}）`);
    continue;
  }
  const declFile = findDeclaringFile(modFile, name) ?? modFile;
  const declSrc = readFileSync(declFile, "utf-8");
  const declared = new RegExp(`name\\s*:\\s*["']${name}["']`).test(declSrc);
  if (!declared) {
    problems.unnamed.push(
      `${name}（${declFile.replace(/\\/g, "/").replace(`${ROOT.replace(/\\/g, "/")}/`, "")} 未声明 name: "${name}"）`,
    );
  }
}

// 反向：plugin.ts 里 import 了但没进数组的组件（漏加 / 残留）
for (const name of [...importMap.keys()].sort((a, b) => a.localeCompare(b))) {
  if (!exportedNames.has(name)) continue;
  if (registered.has(name) || UNREGISTERED_BY_DESIGN.has(name)) continue;
  if (!problems.missing.includes(name)) problems.missing.push(name);
}

// ── 4. 未导出组件（反向盲区，审计 #9）────────────────────────────────
//
// 前 1~3 项都以「类别 barrel 导出集」为起点 ⇒ **没被写进 barrel 的组件
// 完全不在检查集合里**。新增组件忘加 `index.ts` 导出时，守卫静默通过、
// `validate:exports` 也查不出来（它校验的是 `package.json` exports 声明的
// 子路径是否存在，而 `./base` 这类聚合入口永远存在）。
//
// 本项从文件系统反向核对：`<分类>/<目录>/<同名>.vue` 这类「顶层组件文件」
// 必须能在对应分类 barrel 里被间接解析到。

const reachableVue = new Set();
for (const cat of readdirSync(COMP_ROOT, { withFileTypes: true })) {
  if (!cat.isDirectory()) continue;
  const barrel = join(COMP_ROOT, cat.name, "index.ts");
  if (existsSync(barrel)) collectReachableVue(barrel, new Set(), reachableVue);
}

/** 只考核「顶层组件」：`<分类>/<目录>/<同名>.vue`，排除内部子件与分组目录 */
function isTopLevelComponentVue(vuePath) {
  const rel = relative(COMP_ROOT, vuePath).replace(/\\/g, "/");
  const parts = rel.split("/");
  // <分类>/<目录>/<目录>.vue —— 恰 3 段且末段（去 .vue）等于中段
  if (parts.length !== 3) return false;
  const [, dir, file] = parts;
  if (file.slice(0, -4) !== dir) return false;
  // 有意例外：命令式 API 模块（只导出 Message()/Notification() 函数）
  if (NON_COMPONENT_MODULES_BY_DESIGN.has(dir)) return false;
  return true;
}

const unexported = [];
for (const cat of readdirSync(COMP_ROOT, { withFileTypes: true })) {
  if (!cat.isDirectory()) continue;
  const catDir = join(COMP_ROOT, cat.name);
  for (const entry of readdirSync(catDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const vue = join(catDir, entry.name, `${entry.name}.vue`);
    if (!existsSync(vue)) continue;
    if (!isTopLevelComponentVue(vue)) continue;
    if (reachableVue.has(vue.replace(/\\/g, "/"))) continue;
    unexported.push(`${cat.name}/${entry.name}/${entry.name}.vue`);
  }
}

// ── 5. 样式清单新鲜度（CSS 按需拆分）─────────────────────────────────
// build-styles.mjs 生成 `dist/styles/<x>.css`（组件自有样式，依赖由 resolver 按
// style-map 以独立模块导入）与 `src/resolver/style-map.generated.ts`（名称 →
// 依赖闭包文件清单）。本项用**同一套扫描逻辑**重算闭包并逐键比对 —— 生成器与
// 守卫共用 lib，扫描规则若漂移会在这里暴露。
const { verifyStyleMap } = await import("./lib/style-map-core.mjs");
const styleMapProblems = verifyStyleMap();

for (const p of problems.missing) {
  console.error(`❌ [registration] ${p} 已导出但未注册到 plugin.ts 的 components 数组`);
  failed = true;
}
for (const p of problems.unnamed) {
  console.error(`❌ [registration] ${p} —— 会被安装循环静默跳过`);
  failed = true;
}
for (const p of problems.orphan) {
  console.error(`❌ [registration] ${p}`);
  failed = true;
}
for (const p of unexported) {
  console.error(
    `❌ [registration] src/components/${p} 存在顶层组件文件，但未被任何类别 barrel 导出 —— ` +
      `不会进 dist，用户无法从 "yd-admin" 导入（若属有意内部件，请加进 NON_COMPONENT_MODULES_BY_DESIGN）`,
  );
  failed = true;
}
for (const p of styleMapProblems) {
  console.error(`❌ [registration] ${p}`);
  failed = true;
}

console.log(
  `Registration guard: ${exportedNames.size} exported, ${registered.size} registered, ` +
    `${UNREGISTERED_BY_DESIGN.size} by-design internal, ` +
    `${reachableVue.size} reachable .vue, ${unexported.length} unexported top-level` +
    `${styleMapProblems.length === 0 ? `, style map fresh` : `, style map ${styleMapProblems.length} drift(s)`}`,
);
if (failed) {
  console.error(`\n❌ 组件注册不完整：漏注册或缺少 name 会导致 <YdXxx> 运行时无法解析。`);
  process.exit(1);
}
console.log("✅ Registration guard passed");
