#!/usr/bin/env node
/**
 * Entry-closure guard —— 入口静态闭包守卫
 *
 * 背景（2026-10-30）：
 *   本库的入口是「纯 re-export barrel」（`dist/index.js` 顶层可执行语句 0 条，
 *   `package.json` 的 `sideEffects` 只标 `./dist/style.css`），因此生产构建的
 *   tree-shaking 本来就能正确剪枝 —— **运行体积不是问题**。
 *
 *   真正会退化的是**构建/开发态成本**：打包器必须先读入并分析整个静态闭包，
 *   才能确定哪些可丢；Vite dev server 更是压根不做 tree-shaking。实测基线：
 *     dist/index.js                2352 KB / 38 模块
 *     dist/data-display/index.js   1440 KB / 26 模块
 *     dist/base/index.js            963 KB / 22 模块
 *     dist/base/chat.js             636 KB / 17 模块
 *   其中 `flow-chart` 单文件 405 KB、`table-column` 347 KB、`mention` 315 KB。
 *
 *   问题在于**没有任何门禁看得见这个数字**。新增一个大组件（或一次不小心的
 *   `export *`）就能让每个消费者的 dev 启动变慢，而 CI 全绿。本守卫补上这一环。
 *
 * 规则（与 unused-props / z-index / test-inventory 同族 —— 基线只允许收缩）：
 *   A. 从 `vite.config.ts` 的 `pack.entry` 读出全部入口（源码解析，不硬编码清单）；
 *   B. 对每个入口，沿**构建产物** `dist/` 的静态 import 图求闭包（大小 + 模块数）；
 *   C. 任一入口闭包超过基线 → 阻断，并打印该入口里最大的 5 个模块（定位元凶）；
 *   D. 入口消失 → 阻断（`pack.entry` 与基线漂移）；新增入口 → 要求先入基线。
 *
 * ⚠️ 依赖 `dist/`：本守卫读的是构建产物而非源码 —— 只有产物才反映真实的
 *    chunk 切分（源码里的 import 关系被 rolldown 重排过，按源码算会得到不同的
 *    数字，且与消费者实际加载的东西不一致）。因此本守卫**必须**在 `vp pack`
 *    之后运行，不在 `pnpm guard` 链里（那个链不构建）。
 *
 * 用法：
 *   node scripts/check-entry-closure.js                # 阻断检查
 *   node scripts/check-entry-closure.js --report       # 只打印，不阻断
 *   node scripts/check-entry-closure.js --update-baseline
 */
import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DIST = join(ROOT, "dist");
const VITE_CONFIG = join(ROOT, "vite.config.ts");
const BASELINE = join(import.meta.dirname, "entry-closure-baseline.json");

const args = new Set(process.argv.slice(2));
const REPORT_ONLY = args.has("--report");
const UPDATE = args.has("--update-baseline");

/**
 * 从 `vite.config.ts` 解析 `pack.entry`。
 *
 * 只认 `"<子路径>": resolve(root, "<src 路径>")` 这一种写法 —— 本项目的
 * `pack.entry` 全部是这种形态。用正则而不是 AST：这里要的是「入口清单」，
 * 不是完整语义，且 `vite.config.ts` 是 TS、单独引 ts 编译器不划算。
 *
 * 输出：`{ 入口名 → dist 产物路径 }`。入口名 `index` → `dist/index.js`，
 * `data-display/table` → `dist/data-display/table.js`（与 rolldown 的
 * 多入口产物命名一致）。
 */
function readPackEntries() {
  const src = readFileSync(VITE_CONFIG, "utf-8");
  const start = src.indexOf("pack: {");
  if (start === -1) throw new Error("vite.config.ts 未找到 `pack: {`");
  // 截到 `dts:` 之前 —— entry 表一定在它上面
  const end = src.indexOf("dts:", start);
  const block = src.slice(start, end === -1 ? undefined : end);

  const entries = new Map();
  // ⚠️ 键可以**不带引号**（`index: resolve(root, "src/index.ts")` 就是这种）——
  // 只匹配带引号的键会静默漏掉根入口，而它恰恰是闭包最大的那个。
  for (const m of block.matchAll(
    /(?:["']([\w/-]+)["']|([A-Za-z_$][\w$]*))\s*:\s*resolve\(\s*root\s*,\s*["']([^"']+)["']\s*\)/g,
  )) {
    const name = m[1] ?? m[2];
    const srcPath = m[3];
    // `src/styles/tokens.css` 这类非 JS 入口不参与闭包分析（它是 css 产物）
    if (!/\.(ts|tsx|js|mjs)$/.test(srcPath)) continue;
    entries.set(name, join(DIST, `${name}.js`));
  }
  return entries;
}

/** 沿构建产物的静态 import 图求闭包（大小 + 文件集合） */
function closureOf(entryFile) {
  const seen = new Set();
  const queue = [entryFile];
  let bytes = 0;

  while (queue.length > 0) {
    const file = queue.shift();
    if (seen.has(file)) continue;
    seen.add(file);

    let src;
    try {
      src = readFileSync(file, "utf-8");
    } catch {
      continue; // 动态 import 指向的文件可能不存在（按需 chunk），忽略
    }
    bytes += src.length;

    for (const m of src.matchAll(/(?:from|import)\s*["']([^"']+)["']/g)) {
      const spec = m[1];
      if (!spec.startsWith(".")) continue; // 裸模块（vue / pinia 等）不计入本库体积
      const target = resolve(dirname(file), spec);
      if (!seen.has(target)) queue.push(target);
    }
  }

  return { bytes, files: seen };
}

/** 闭包里最大的 N 个模块（用于定位「是谁把入口撑大的」） */
function topModules(files, n = 5) {
  return [...files]
    .map((f) => {
      let size = 0;
      try {
        size = statSync(f).size;
      } catch {
        /* 忽略 */
      }
      return { name: relative(DIST, f).replace(/\\/g, "/"), size };
    })
    .filter((x) => x.size > 0)
    .sort((a, b) => b.size - a.size)
    .slice(0, n);
}

// ── 前置检查 ──────────────────────────────────────────────────────────
if (!existsSync(DIST)) {
  console.error("❌ [entry-closure] 找不到 dist/ —— 本守卫读构建产物，请先跑 `vp pack`");
  process.exit(1);
}

const entries = readPackEntries();
if (entries.size === 0) {
  console.error("❌ [entry-closure] 未能从 vite.config.ts 解析出任何 pack entry");
  process.exit(1);
}

// ── 计算 ─────────────────────────────────────────────────────────────
/** @type {Record<string, { bytes: number, modules: number, top: {name:string,size:number}[] }>} */
const measured = {};
const missing = [];

for (const [name, file] of entries) {
  if (!existsSync(file)) {
    missing.push(name);
    continue;
  }
  const { bytes, files } = closureOf(file);
  measured[name] = { bytes, modules: files.size, top: topModules(files) };
}

if (missing.length > 0) {
  console.error(`❌ [entry-closure] 以下入口在 dist/ 中找不到产物：${missing.join(", ")}`);
  console.error("   → 先跑 `vp pack`；若入口已改名，跑 `--update-baseline` 同步。");
  process.exit(1);
}

// ── 基线写入 / 对比 ──────────────────────────────────────────────────
const next = Object.fromEntries(
  Object.entries(measured)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => [k, { bytes: v.bytes, modules: v.modules }]),
);

if (UPDATE) {
  writeFileSync(BASELINE, `${JSON.stringify(next, null, 2)}\n`, "utf-8");
  console.log(
    `✅ 已写入入口闭包基线 ${relative(ROOT, BASELINE)}（${Object.keys(next).length} 个入口）`,
  );
  process.exit(0);
}

const baseline = existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, "utf-8")) : null;

// 打印当前状态（无论是否阻断，这本身就是有价值的观测）
console.log("入口静态闭包（构建产物口径）：");
for (const [name, v] of Object.entries(measured)) {
  const base = baseline?.[name];
  const delta = base ? v.bytes - base.bytes : 0;
  const flag = base && delta > 0 ? `  ⚠️ +${(delta / 1024).toFixed(0)} KB` : "";
  console.log(
    `  ${name.padEnd(30)} ${(v.bytes / 1024).toFixed(0).padStart(5)} KB / ${String(v.modules).padStart(3)} 模块${flag}`,
  );
}

if (!baseline) {
  console.error(`\n❌ [entry-closure] 没有基线文件 ${relative(ROOT, BASELINE)}`);
  console.error("   → 跑 `node scripts/check-entry-closure.js --update-baseline` 收录。");
  process.exit(REPORT_ONLY ? 0 : 1);
}

let failed = false;

// A. 新增入口未入基线
const newEntries = Object.keys(measured).filter((n) => !(n in baseline));
if (newEntries.length > 0) {
  console.error(
    `\n❌ [entry-closure] ${newEntries.length} 个入口不在基线里：${newEntries.join(", ")}`,
  );
  console.error("   → 确认闭包规模合理后，跑 `--update-baseline` 收录。");
  failed = true;
}

// B. 基线里的入口在 pack.entry 中消失
const goneEntries = Object.keys(baseline).filter((n) => !(n in measured));
if (goneEntries.length > 0) {
  console.error(`\n❌ [entry-closure] 基线里的入口已从 pack.entry 消失：${goneEntries.join(", ")}`);
  console.error("   → 若为有意移除，跑 `--update-baseline` 同步（基线只允许收缩）。");
  failed = true;
}

// C. 闭包膨胀
const grown = Object.entries(measured).filter(([n, v]) => {
  const base = baseline[n];
  return base && v.bytes > base.bytes;
});
if (grown.length > 0) {
  console.error(`\n❌ [entry-closure] ${grown.length} 个入口的静态闭包**超过基线**：`);
  for (const [name, v] of grown) {
    const base = baseline[name];
    const delta = v.bytes - base.bytes;
    console.error(
      `   • ${name}  ${(base.bytes / 1024).toFixed(0)} → ${(v.bytes / 1024).toFixed(0)} KB` +
        `（+${(delta / 1024).toFixed(0)} KB，模块 ${base.modules} → ${v.modules}）`,
    );
    console.error("     该入口最大的模块：");
    for (const m of v.top) {
      console.error(`       ${m.name.padEnd(40)} ${(m.size / 1024).toFixed(0).padStart(5)} KB`);
    }
  }
  console.error(
    "\n   → 常见原因：某个入口新增了 `export *`，或引入了一个重依赖（图表 / 编辑器 / 解析器）。" +
      "\n   → 若确认不可避（如新增了必要的重型组件），跑 `--update-baseline` 并在 CHANGELOG 记录理由。",
  );
  failed = true;
}

if (failed && !REPORT_ONLY) {
  process.exit(1);
}

if (!failed) {
  console.log(
    `\n✅ Entry-closure guard passed（${Object.keys(measured).length} 个入口，闭包均在基线内）`,
  );
}
