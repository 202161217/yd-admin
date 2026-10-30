#!/usr/bin/env node
/**
 * RTL 物理方向守卫 — CI 阻断脚本
 *
 * 背景（2026-10-30 立项，见 `.omo/plans/2026-10-26-ai-components-optimization.md`
 * 「明确暂缓」列表最后一项「全库无 RTL 支持」）：
 *
 *   本库对 RTL 的支持度是 0 —— 全库 `margin-inline-*` / `inset-inline-*` /
 *   `border-inline-*` 命中 **0**，物理方向声明 **~300 处**。而这项债务**仍在增长**：
 *   立项后 15 个提交里有 6 个又新增了物理方向声明。没有守卫，迁移永远追不上新增。
 *
 * 本守卫只做两件事：
 *
 *   A. **锁住债务规模**（基线只许收缩，与 z-index / unused-props / test-inventory 同族）
 *   B. **锁住迁移的安全前提**（零容忍）
 *
 * ── A. 债务基线 ───────────────────────────────────────────────
 *
 * 计入债务的 6 族（都是「有逻辑等价物、可机械迁移」的）：
 *   margin/padding-left|right · border-left|right(-width/-color/-style)
 *   border-top|bottom-left|right-radius · text-align: left|right
 *   裸 left: / right: · float: left|right
 *
 * 三类**自动豁免**（改它们纯属增加风险，不是欠债）：
 *
 *   ① **对称块**：同一规则块内 `left` 与 `right` 声明了**相同的值**（典型
 *      `left:0;right:0` 撑满）。RTL 下视觉结果相同，无需翻转。
 *      ⚠️ 必须同值才算 —— `left: auto; right: 12px`（贴结束边并清起始边）与
 *      `left: calc(50% + 16px); right: calc(-50% + 16px)`（stepper 连线两端）
 *      都**不是**对称，前者要转 `inset-inline-end`，后者两端都要镜像。
 *      ⚠️ 只豁免 `inset` 族 —— 同块里的 `margin-left: 0` 之类与对称性无关，
 *      仍要计入债务（否则它们永远无法迁移，基线里留下一批假债务）。
 *   ② **居中块**：含 `left: 50%` / `right: 50%`。配 `translateX(-50%)` 居中，
 *      与方向无关。**整块豁免全部族** —— 实测这类块里有
 *      `border-left: none`（旋转 45° 拼出的气泡箭头），那两条边是**视觉几何**，
 *      不是方向语义，转成逻辑属性会让箭头缺口跑到另一侧。
 *   ③ **显式方向选择器**：选择器里带 `--left` / `--right` 修饰类
 *      （`.yd-drawer--left`、`.yd-table__th--fixed-left` …）。
 *      这类类的方向**由 prop 值决定**，而 prop 值在 RTL 下由 JS 层做方位映射
 *      （`mirrorPlacement`）—— CSS 侧保持物理是正确的，改成逻辑反而会让
 *      「用户显式传 left」在 RTL 下失效。
 *
 * 不计入债务、也不豁免的两类（**已知无逻辑等价物**，永久例外，登记在
 * `KNOWN_UNMAPPABLE` 里并在 RTL 文档中说明）：
 *   `linear-gradient(to right|left)` · `box-shadow` 带非零水平偏移 ·
 *   `background-position: left|right ...` · `translateX(±N)` 方向性位移
 *   —— 这些由 `[dir="rtl"]` 覆盖层处理（Phase 5），不走逻辑属性。
 *
 * ⚠️ **JS 侧不在本守卫范围内**（`style.left` / `getBoundingClientRect().left`
 * 共 125 处）。那些是**物理坐标计算**，RTL 下数学本来就对；需要改的只是方位名
 * 语义，由 `mirrorPlacement` 在 Phase 4 处理。把它们计入债务会逼出一批假工作。
 *
 * ── B. 迁移安全前提（零容忍，无基线）──────────────────────────
 *
 * 逻辑属性在 **LTR 下与物理属性严格等价**，前提只有两条：
 *   1. `writing-mode` 全库保持 `horizontal-tb`（默认值，不声明）
 *   2. `direction` 不由 CSS 声明（只由 `dir` 属性 / ConfigProvider 控制）
 *
 * 这两条一旦被破坏，`margin-inline-start ≡ margin-left` 就不成立，
 * 整个机械迁移的安全性失效。所以它们**必须在守卫里硬拦**，不能靠注释约定。
 * 例外走 `DIRECTION_ALLOWLIST`（每项必须写理由，不许当垃圾场）。
 *
 * 用法：
 *   node scripts/check-rtl-physical.js                 # 阻断检查
 *   node scripts/check-rtl-physical.js --update-baseline
 *   node scripts/check-rtl-physical.js --report        # 只打印分族统计，不阻断
 */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
import { resolve, join, relative } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src");
const BASELINE_FILE = join(import.meta.dirname, "rtl-physical-baseline.json");

/** 计入债务的 6 族（顺序即报告顺序） */
const FAMILIES = [
  { key: "margin/padding-*", re: /\b(?:margin|padding)-(?:left|right)\s*:/g },
  { key: "border-*", re: /\bborder-(?:left|right)(?:-width|-color|-style)?\s*:/g },
  { key: "corner-radius", re: /\bborder-(?:top|bottom)-(?:left|right)-radius\s*:/g },
  { key: "text-align", re: /\btext-align\s*:\s*(?:left|right)\b/g },
  { key: "inset", re: /(?<![-\w])(?:left|right)\s*:/g },
  { key: "float", re: /\bfloat\s*:\s*(?:left|right)\b/g },
];

/** 显式方向修饰类：方向由 prop 值决定，CSS 保持物理是正确的 */
const EXPLICIT_DIRECTION_SELECTOR = /--[\w-]*(?:left|right)\b/;

/**
 * 剥掉选择器里的 `:not(...)` 再判断显式方向修饰类。
 *
 * ⚠️ 必须剥：`.yd-table__th:not(.yd-table__th--fixed-left)` 里的 `--fixed-left`
 * 表达的是**排除**（= 普通列），而这条规则恰恰是默认样式 —— 它的
 * `text-align: left` 应当迁移成 `start`。不剥的话会被误判成「显式方向修饰类」
 * 而永久豁免，RTL 下表头就会继续左对齐。
 */
function stripNotPseudo(selector) {
  let out = selector;
  let prev;
  do {
    prev = out;
    out = out.replace(/:not\(([^()]*)\)/g, "");
  } while (out !== prev);
  return out;
}

/**
 * 选择器判定用的规范化：剥注释 + 剥 `:not()`。
 *
 * ⚠️ 必须剥注释：规则块的选择器捕获会带上紧邻的前置注释，而 `table.css` 那条
 * 虚拟表头规则的前注释里就写着 `th--fixed-left`（解释为什么要排除固定列）。
 * 不剥会把它误判成「显式方向修饰类」而永久豁免，表头在 RTL 下继续左对齐。
 * 迁移器 `_migrate-rtl-phase1.js` 必须用**完全相同的口径**，否则两边计数对不上。
 */
function normalizeSelectorForCheck(selector) {
  return stripNotPseudo(selector.replace(/\/\*[\s\S]*?\*\//g, ""));
}

/** 居中块：与方向无关 */
const CENTERING = /(?<![-\w])(?:left|right)\s*:\s*50%/;

/**
 * 允许在 CSS 里声明 `direction` / `writing-mode` 的文件（**零容忍，逐项写理由**）。
 * 键：仓库相对路径（正斜杠）；值：理由。
 */
const DIRECTION_ALLOWLIST = new Map([
  [
    "src/components/base/code-block/code-block.css",
    "代码块必须强制 LTR：RTL 界面下 JS/JSON 会被 bidi 重排成错误的视觉顺序（配 unicode-bidi: isolate）",
  ],
  [
    "src/components/base/markdown/markdown.css",
    "Markdown 内的代码块（pre）同上；行内 code 只用 isolate 不改方向",
  ],
]);

/**
 * 取 `left:` / `right:` 的声明值（规范化后）。
 * 只有两值**完全相等**才算对称（见头注 ①）。
 */
function insetValues(body) {
  const grab = (side) => {
    const m = body.match(new RegExp(`(?<![-\\w])${side}\\s*:\\s*([^;]+)`, "i"));
    return m ? m[1].trim().replace(/\s+/g, " ") : null;
  };
  return { left: grab("left"), right: grab("right") };
}

/** 递归收集 .css / .vue */
function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (/\.(css|vue)$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** 剥掉 CSS 注释（否则注释里举例的 `margin-left` 会被计入） */
function stripCssComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "");
}

/**
 * 取出文件里参与检查的样式文本。
 *
 * `.vue` **只取 `<style>` 块** —— `<script>` 里的 `style.left = ...` 是 JS 侧
 * 物理坐标计算（见头注），不属于本守卫的债务口径。
 */
function styleTextOf(file) {
  const raw = readFileSync(file, "utf8");
  if (!file.endsWith(".vue")) return stripCssComments(raw);
  const blocks = raw.match(/<style[^>]*>[\s\S]*?<\/style>/g) ?? [];
  return stripCssComments(blocks.join("\n"));
}

/** 逐规则块分类计数：返回 { count, families } */
function analyze(styleText) {
  let count = 0;
  const families = {};
  // 只按最内层 `选择器 { 声明 }` 切分（at-rule 的外层块 body 为空，天然跳过）
  for (const m of styleText.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const selector = (m[1].split("}").pop() ?? "").trim();
    const body = m[2];
    const hits = {};
    let blockTotal = 0;
    for (const { key, re } of FAMILIES) {
      const n = (body.match(re) ?? []).length;
      if (n) {
        hits[key] = n;
        blockTotal += n;
      }
    }
    if (blockTotal === 0) continue;

    // 豁免 ③：显式方向修饰类（整块）。`:not(…--fixed-left)` 与前置注释都不算
    if (EXPLICIT_DIRECTION_SELECTOR.test(normalizeSelectorForCheck(selector))) continue;
    // 豁免 ②：居中（整块 —— 见头注，气泡箭头的 border-* 是几何不是方向）
    if (CENTERING.test(body)) continue;
    // 豁免 ①：对称块（left/right **同值**）—— 只豁免 inset 族
    const { left: lv, right: rv } = insetValues(body);
    const symmetric = lv !== null && rv !== null && lv === rv;

    for (const [key, v] of Object.entries(hits)) {
      if (symmetric && key === "inset") continue;
      count += v;
      families[key] = (families[key] ?? 0) + v;
    }
  }
  return { count, families };
}

/** 扫描迁移安全前提：CSS 里出现 `direction:` 或 `writing-mode:` */
const DIRECTION_DECL = /(?<![-\w])direction\s*:\s*(?:ltr|rtl)\b/g;
const WRITING_MODE_DECL = /\bwriting-mode\s*:/g;

const files = walk(SRC);
const current = new Map();
const familyTotals = {};
const preconditionViolations = [];

for (const file of files) {
  const rel = relative(ROOT, file).replace(/\\/g, "/");
  const text = styleTextOf(file);
  if (!text) continue;

  const { count, families } = analyze(text);
  if (count > 0) current.set(rel, count);
  for (const [k, v] of Object.entries(families)) familyTotals[k] = (familyTotals[k] ?? 0) + v;

  if (!DIRECTION_ALLOWLIST.has(rel)) {
    const dir = (text.match(DIRECTION_DECL) ?? []).length;
    const wm = (text.match(WRITING_MODE_DECL) ?? []).length;
    if (dir) preconditionViolations.push(`${rel}：${dir} 处 CSS direction 声明`);
    if (wm) preconditionViolations.push(`${rel}：${wm} 处 writing-mode 声明`);
  }
}

const total = [...current.values()].reduce((a, b) => a + b, 0);

if (process.argv.includes("--report")) {
  console.log(`RTL 物理方向债务：${total} 处 / ${current.size} 文件`);
  for (const { key } of FAMILIES) console.log(`  ${key.padEnd(18)} ${familyTotals[key] ?? 0}`);
  const top = [...current.entries()].sort((a, b) => b[1] - a[1]).slice(0, 15);
  console.log("\nTop 15 文件：");
  for (const [f, n] of top) console.log(`  ${String(n).padStart(3)}  ${f}`);
  if (preconditionViolations.length) {
    console.log("\n前提违规：");
    for (const v of preconditionViolations) console.log(`  ${v}`);
  }
  process.exit(0);
}

if (process.argv.includes("--update-baseline")) {
  const isFirstRun = !existsSync(BASELINE_FILE);
  const prev = isFirstRun ? {} : JSON.parse(readFileSync(BASELINE_FILE, "utf8")).files;
  const next = Object.fromEntries([...current.entries()].sort());
  writeFileSync(
    BASELINE_FILE,
    `${JSON.stringify({ updated: "2026-10-30", families: familyTotals, files: next }, null, 2)}\n`,
  );
  const prevTotal = Object.values(prev).reduce((a, b) => a + b, 0);
  console.log(`RTL 物理方向基线已更新：${prevTotal} → ${total} 处`);
  // 首次登记不判「上涨」——否则基线永远建不起来
  if (!isFirstRun && total > prevTotal) {
    console.error(
      "⚠️ 基线总量上涨——确认这是有意的再登记，而不是新增物理方向声明。" +
        "\n   （基线只允许收缩；新增请改用 margin-inline-* / inset-inline-* / text-align: start|end）",
    );
    process.exit(1);
  }
  process.exit(0);
}

// ── 阻断检查 ──────────────────────────────────────────────
const preconditionProblems = [];
const debtProblems = [];

if (preconditionViolations.length) {
  preconditionProblems.push(
    "**迁移安全前提被破坏**（逻辑属性在 LTR 下的等价性依赖这两条）：",
    ...preconditionViolations.map((v) => `  ${v}`),
    "  → `writing-mode` 必须保持默认 horizontal-tb；`direction` 只能由 `dir` 属性 /",
    "    ConfigProvider 控制，不得写进 CSS。确有必要请加入 DIRECTION_ALLOWLIST 并写明理由。",
  );
}

if (!existsSync(BASELINE_FILE)) {
  preconditionProblems.push(
    `缺少基线文件 ${relative(ROOT, BASELINE_FILE)}`,
    "  → 跑 `node scripts/check-rtl-physical.js --update-baseline` 收录。",
  );
} else {
  const baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf8")).files;
  for (const [file, count] of current) {
    if (!(file in baseline)) {
      debtProblems.push(
        `新增物理方向文件：${file}（${count} 处）——请改用 margin-inline-* / ` +
          `inset-inline-* / border-inline-* / text-align: start|end`,
      );
    } else if (count > baseline[file]) {
      debtProblems.push(`物理方向声明增加：${file} ${baseline[file]} → ${count} 处`);
    }
  }
}

if (preconditionProblems.length || debtProblems.length) {
  const groups = [
    ...(preconditionProblems.length
      ? [{ n: preconditionViolations.length, lines: preconditionProblems }]
      : []),
    ...(debtProblems.length ? [{ n: debtProblems.length, lines: debtProblems }] : []),
  ];
  const n = groups.reduce((a, g) => a + g.n, 0);
  console.error(`❌ RTL 物理方向守卫：发现 ${n} 项问题：`);
  for (const g of groups) for (const line of g.lines) console.error(`   ${line}`);
  process.exit(1);
}

const baseline = JSON.parse(readFileSync(BASELINE_FILE, "utf8")).files;
const baselineTotal = Object.values(baseline).reduce((a, b) => a + b, 0);
console.log(
  `✅ RTL 物理方向守卫通过（基线 ${baselineTotal} 处 → 现存 ${total} 处，只许收缩；` +
    `新增必须走逻辑属性）`,
);
if (baselineTotal > total) {
  console.log(`   已收缩 ${baselineTotal - total} 处 —— 跑 --update-baseline 同步基线。`);
}
