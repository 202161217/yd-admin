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
 */
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { dirname, join, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const COMP_ROOT = join(ROOT, "src", "components");
const PLUGIN = join(ROOT, "src", "plugin.ts");

/** 有意不全局注册的组件（内部基件 / 需业务显式引入的宿主型组件） */
const UNREGISTERED_BY_DESIGN = new Set([
  // R11-2 抽出的内部基件：只服务于 feedback-buttons / message-actions，不进公共 API
  "YdAiActionButton",
  "YdAiFeedbackPanel",
]);

// ── 工具 ─────────────────────────────────────────────────────────────
const isComponentName = (n) => /^Yd[A-Z][A-Za-z0-9]*$/.test(n);

/** 解析模块说明符到真实文件（.ts / .vue / .js / <dir>/index.ts） */
function resolveModule(fromFile, spec) {
  const base = resolve(dirname(fromFile), spec);
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.vue`,
    `${base}.js`,
    join(base, "index.ts"),
    join(base, "index.js"),
  ];
  for (const c of candidates) if (existsSync(c) && statSync(c).isFile()) return c;
  return null;
}

/**
 * 从 barrel 出发，找到「声明」目标导出名的那份源文件。
 * 会穿透 `export { X } from "..."` 与 `export * from "..."`。
 */
function findDeclaringFile(file, name, seen = new Set()) {
  if (!file || seen.has(file)) return null;
  seen.add(file);
  if (file.endsWith(".vue")) return file;
  const src = readFileSync(file, "utf-8");

  // export { default as YdX, YdY } from "./rel"
  for (const m of src.matchAll(/export\s*\{([^}]+)\}\s*from\s*["']([^"']+)["']/g)) {
    for (const spec of m[1].split(",")) {
      const parts = spec
        .trim()
        .split(/\s+as\s+/)
        .map((s) => s.trim());
      const exported = parts[1] ?? parts[0];
      if (exported !== name) continue;
      const target = resolveModule(file, m[2]);
      return findDeclaringFile(target, name, seen) ?? target;
    }
  }

  // export * from "./rel"
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    const hit = findDeclaringFile(resolveModule(file, m[1]), name, seen);
    if (hit) return hit;
  }

  // 就地声明（tree-node.ts 这类 defineComponent）
  return file;
}

// ── 1. 收集类别 barrel 导出的组件名 ──────────────────────────────────
const exportedNames = new Set();
for (const cat of readdirSync(COMP_ROOT, { withFileTypes: true })) {
  if (!cat.isDirectory()) continue;
  const barrel = join(COMP_ROOT, cat.name, "index.ts");
  if (!existsSync(barrel)) continue;
  const src = readFileSync(barrel, "utf-8");

  for (const m of src.matchAll(/export\s*\{\s*default\s+as\s+(Yd[A-Za-z0-9_]+)/g)) {
    exportedNames.add(m[1]);
  }
  for (const m of src.matchAll(/export\s*\{([^}]+)\}/g)) {
    for (const spec of m[1].split(",")) {
      const parts = spec
        .trim()
        .split(/\s+as\s+/)
        .map((s) => s.trim());
      const n = parts[1] ?? parts[0];
      if (n && isComponentName(n)) exportedNames.add(n);
    }
  }
  // export * from "./x" —— 穿透子 barrel（flow-chart / knowledge-graph）
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    const target = resolveModule(barrel, m[1]);
    if (!target) continue;
    const sub = readFileSync(target, "utf-8");
    for (const n of sub.matchAll(/export\s*\{\s*default\s+as\s+(Yd[A-Za-z0-9_]+)/g)) {
      exportedNames.add(n[1]);
    }
  }
}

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

console.log(
  `Registration guard: ${exportedNames.size} exported, ${registered.size} registered, ` +
    `${UNREGISTERED_BY_DESIGN.size} by-design internal`,
);
if (failed) {
  console.error(`\n❌ 组件注册不完整：漏注册或缺少 name 会导致 <YdXxx> 运行时无法解析。`);
  process.exit(1);
}
console.log("✅ Registration guard passed");
