#!/usr/bin/env node
/**
 * check-controlled-props.js
 *
 * 冻结一类无声漂移：组件把受控 prop 复制进本地 ref（`const localX = ref(props.x)`），
 * 但**没有监听 `props.x` 的 watcher**。初值之后父组件的改写永远进不来，
 * 受控 prop 退化成只读初值 —— 而它明明声明了 `update:x` 事件对外承诺双向。
 *
 * 判定规则（两者同时满足才算缺陷）：
 *   1. 该组件 emit 了 `update:<prop>`（`defineEmits` 里出现 —— 这是「受控」的声明）；
 *   2. 存在 `const <refName> = ref(props.<prop>)` 形式的播种；
 *   3. 全文件搜不到监听 `() => props.<prop>` 的 watch。
 *
 * 不检查：`default*` 前缀的一次性初值（约定为开场配置，见 artifacts-panel.split /
 * source-panel.defaultSelectedIndex / tour.startCurrent）。
 *
 * ESM（仓库 package.json 是 "type": "module"）。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..");
const SRC = path.join(root, "src", "components");

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      walk(full, out);
    } else if (entry.isFile() && entry.name.endsWith(".vue")) {
      out.push(full);
    }
  }
  return out;
}

/** 剥掉注释，避免注释里的示例代码被当成真实声明 */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

const findings = [];
const skippedDefaults = [];
let scanned = 0;

/**
 * 白名单：本地 ref 的名字与 prop 名不同，且 getter 里做了完整回落 ——
 * 播种只是「初始猜测」，不是「受控值的镜像」。
 * 每条必须写清为什么不需要 watcher。
 */
const ALLOWLIST = [
  {
    file: "src/components/data-display/artifact/artifacts-panel.vue",
    prop: "artifacts",
    ref: "innerActiveId",
    reason:
      "innerActiveId 只是「用户点过哪个」的偏好；activeId 的 getter 每次都校验它是否仍在 props.artifacts 里，" +
      "不在就回落到 artifacts[0] —— 外部换数据后选中项自动跟随，无需 watcher",
  },
];

for (const file of walk(SRC)) {
  const raw = fs.readFileSync(file, "utf8");
  const src = stripComments(raw);
  const rel = path.relative(root, file).replaceAll("\\", "/");

  // 1. 该组件声明了哪些 update:<prop>
  const updateProps = new Set();
  for (const m of src.matchAll(/["']update:([A-Za-z0-9_$]+)["']\s*:/g)) {
    updateProps.add(m[1]);
  }
  for (const m of src.matchAll(/\(e:\s*["']update:([A-Za-z0-9_$]+)["']/g)) {
    updateProps.add(m[1]);
  }
  if (updateProps.size === 0) continue;
  scanned++;

  // 2. 找本地 ref 播种：const x = ref(props.<prop>) / ref([...props.<prop>])
  const seeds = [];
  for (const m of src.matchAll(
    /const\s+([A-Za-z0-9_$]+)\s*=\s*(?:shallowRef|ref)\(\s*(?:\[\s*\.\.\.)?\s*props\.([A-Za-z0-9_$]+)/g,
  )) {
    const [, refName, propName] = m;
    if (!updateProps.has(propName)) continue;
    seeds.push({ refName, propName });
  }
  if (seeds.length === 0) continue;

  // 3. 每个播种的 prop 是否真有 watcher
  for (const { refName, propName } of seeds) {
    if (/^default[A-Z]/.test(propName)) {
      skippedDefaults.push(`${rel}: ${propName}`);
      continue;
    }
    const allowed = ALLOWLIST.some(
      (a) => a.file === rel && a.prop === propName && a.ref === refName,
    );
    if (allowed) continue;
    // 监听形式：watch(() => props.x, ...) —— 允许换行与括号空白
    const watcherRe = new RegExp(`watch\\(\\s*\\(\\s*\\)\\s*=>\\s*props\\.${propName}\\b`);
    if (watcherRe.test(src)) continue;
    findings.push({ file: rel, propName, refName });
  }
}

console.log(
  `Controlled-props guard: 扫描 ${scanned} 个声明了 update:* 的组件；` +
    `播种本地 ref 且需 watcher 的已全部核对`,
);
if (skippedDefaults.length > 0) {
  console.log(`  跳过 default* 一次性初值 ${skippedDefaults.length} 处：`);
  for (const s of skippedDefaults) console.log(`    · ${s}`);
}

if (findings.length > 0) {
  console.error("\n❌ 以下组件把受控 prop 复制进本地 ref，但没有监听它的 watcher：");
  console.error("   父组件在外部改写该 prop 时不会反映到组件内（受控退化为只读初值）。\n");
  for (const f of findings) {
    console.error(`  ${f.file}`);
    console.error(`    prop：${f.propName}   本地 ref：${f.refName}`);
    console.error(`    修复：watch(() => props.${f.propName}, v => { ${f.refName}.value = v })`);
  }
  console.error("\n若确实是设计上的一次性初值，请改名为 default<X> 以表明语义。");
  process.exit(1);
}

console.log("✅ Controlled-props guard passed");
