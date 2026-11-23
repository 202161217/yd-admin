/**
 * 文档守卫 — CI 阻断脚本
 *
 * 1. 覆盖率：每个组件目录（src/components/<category>/<name>/）必须满足以下其一：
 *    a) 存在主文档页 docs/components/<name>.md；
 *    b) 存在子页 docs/components/<name>-*.md（目录型组件，如 chart → chart-bar.md）；
 *    c) 任一文档页以 `Yd<PascalName>` 形式提及该组件。
 * 2. 结构：主文档页必须含属性表标题（`## 属性` 或 `## Props`），
 *    纯函数式 API 组件（Message/Notification 等）在 METHOD_ONLY 白名单中豁免。
 * 3. 单脚本块：每个 md 页面最多一个「顶层」`<script setup>`（不在围栏代码块内）。
 *    VitePress 把整页编译成一个 SFC，而 `@vitepress-code-preview/plugin` 只会把
 *    demo 虚拟模块注入「最后一个」顶层 `<script setup>`；多出来的脚本块会原样留在
 *    模板里，构建期直接报 `Single file component can contain only one <script setup> element`。
 *    注意：写在 `:::demo` 里的 `<script setup>` 在 remark AST 中同样是顶层 html 节点，
 *    一样会被计入 —— 内联 demo 共享页面级脚本，脚本块必须提到页面顶部只写一份。
 * 4. 属性表行数软门禁（2026-10-19 新增）：主文档页的属性区实际覆盖的 prop 数
 *    / 组件 props 总数 < 60% ⇒ 记入「文档债务」并打印，**不阻断**（存量 27 页
 *    不达标，一次性补齐会淹没真正的新增回归）；但**相对基线退化即阻断**
 *    （新增 prop 不补文档、删文档行、props 数变多导致覆盖率下跌都会红）。
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from "fs";
import { resolve, join, relative, sep } from "path";
import { createPropsAnalysis } from "./lib/props-analysis.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const COMP_ROOT = join(ROOT, "src", "components");
const DOCS_DIR = join(ROOT, "docs", "components");

/** 多页组件：组件名 → 允许作为主页的页面名 */
const PAGE_OVERRIDES = {
  "date-picker": ["date-picker", "date-range-picker"],
};

/** 纯函数式 API 组件：文档以「## 方法」为主，无属性表（P5 若补充属性文档可移除） */
const METHOD_ONLY = new Set(["message", "notification"]);

/** 属性表标题：任意 2–4 级标题行包含「属性」或「Props」（兼容 `## Checkbox 属性`、`### 属性` 等写法） */
const PROPS_HEADING = /^#{2,4}\s+.*(?:属性|Props)/m;

/** 围栏代码块起始（``` 或 ~~~） */
const FENCE_RE = /^(`{3,}|~{3,})/;
/** 顶层脚本块（顶层 = 不在围栏代码块内） */
const TOP_SCRIPT_SETUP_RE = /^<script\s+setup\s*>/;

/** 递归收集目录下的文件（跳过 node_modules 与点目录，如 .vitepress） */
function walkFiles(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

/** 统计一页中「顶层」`<script setup>` 的行号（围栏代码块内的不算） */
function topLevelScriptSetups(source) {
  const lines = source.split(/\r?\n/);
  const found = [];
  let fence = null;
  for (const [index, line] of lines.entries()) {
    const trimmed = line.trim();
    const fenceMatch = FENCE_RE.exec(trimmed);
    if (fenceMatch) {
      if (fence === null) fence = fenceMatch[1].charAt(0).repeat(3);
      else if (trimmed.startsWith(fence) && trimmed.slice(fence.length).trim() === "") fence = null;
      continue;
    }
    if (fence === null && TOP_SCRIPT_SETUP_RE.test(trimmed)) found.push(index + 1);
  }
  return found;
}

const kebabToPascal = (name) =>
  name
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

// 收集组件目录（第 2 层）
const components = [];
for (const category of readdirSync(COMP_ROOT, { withFileTypes: true })) {
  if (!category.isDirectory()) continue;
  const catDir = join(COMP_ROOT, category.name);
  for (const entry of readdirSync(catDir, { withFileTypes: true })) {
    if (entry.isDirectory()) components.push({ category: category.name, name: entry.name });
  }
}

// 读取文档页
const pages = new Map(); // pageName -> content
for (const f of readdirSync(DOCS_DIR)) {
  if (f.endsWith(".md"))
    pages.set(f.replace(/\.md$/, ""), readFileSync(join(DOCS_DIR, f), "utf-8"));
}
const pageNames = [...pages.keys()];

let failed = false;

for (const { name } of components) {
  const pascal = `Yd${kebabToPascal(name)}`;

  // 1. 覆盖率
  const hasPrimary = pageNames.includes(name);
  const hasSubPages = pageNames.some((p) => p.startsWith(`${name}-`));
  const mentioned = pageNames.some((p) => pages.get(p).includes(pascal));
  if (!hasPrimary && !hasSubPages && !mentioned) {
    console.error(`❌ [docs] src/components/**/${name} 无文档页（缺 docs/components/${name}.md）`);
    failed = true;
    continue;
  }

  // 2. 结构（仅检查主文档页；子页型组件按需自行维护）
  const primaryNames = PAGE_OVERRIDES[name] ?? [name];
  if (hasPrimary && !METHOD_ONLY.has(name)) {
    for (const pageName of primaryNames) {
      const content = pages.get(pageName);
      if (content !== undefined && !PROPS_HEADING.test(content)) {
        console.error(`❌ [docs] docs/components/${pageName}.md 缺少「## 属性 / Props」表格`);
        failed = true;
      }
    }
  }
}

// 3. 单脚本块：每页最多一个顶层 `<script setup>`
//    VitePress 把整页编译成一个 SFC，`@vitepress-code-preview/plugin` 只把 demo
//    虚拟模块注入「最后一个」顶层脚本块，多出来的会原样留在模板里 →
//    构建期报 `Single file component can contain only one <script setup> element`。
//    写在 `:::demo` 里的脚本块在 remark AST 中同样是顶层 html 节点，一样会被计入。
for (const file of walkFiles(join(ROOT, "docs"))) {
  if (!file.endsWith(".md")) continue;
  const lines = topLevelScriptSetups(readFileSync(file, "utf-8"));
  if (lines.length > 1) {
    const rel = relative(ROOT, file).split(sep).join("/");
    console.error(
      `❌ [docs] ${rel} 含 ${lines.length} 个顶层 <script setup>（第 ${lines.join("、")} 行）：一页只能有一个，否则构建期报 “Single file component can contain only one <script setup> element”`,
    );
    failed = true;
  }
}

// 4. 属性表行数软门禁
//
//    动机：`## 属性` 标题存在 ≠ 属性表真的覆盖 props。上轮全量核实发现 20 页
//    旧表是照抄的空壳（属性名与 defineProps 对不上）。本项把「属性表到底写了
//    几行」变成可度量的数字。
//
//    口径：
//      - 只统计**属性/Props 标题段内**的表格首列标识符（`| name | type | ...`），
//        避开事件表 / 方法表 / 数据模型表；kebab 写法归一成 camel 再比对；
//      - props 成员表解析复用 `lib/props-analysis.mjs`（与 check-unused-props 同源）；
//      - 覆盖率 = 命中的 prop 数 / props 总数；
//      - METHOD_ONLY（函数式 API 页）与「无主文档页 / props 解析不出」的组件跳过；
//      - 多主页组件（PAGE_OVERRIDES）按页面并集计。
//
//    「软」的含义：低于 60% 只警告不阻断（存量债务）；**相对基线退化才阻断**。
const DOC_COVERAGE_THRESHOLD = 0.6;
const COVERAGE_BASELINE_FILE = join(import.meta.dirname, "docs-coverage-baseline.json");
const { parseComponentProps } = createPropsAnalysis(ROOT);

/**
 * 从 md 提取「属性/Props 标题段」下表格首列的标识符集合。
 *
 * ⚠️ 标题层级、子标题形态、表头三者缺一不可，三个真实用例逼出来的：
 *   ① `login.md` / `login-centered.md`：`## 属性` → `### 组件专属`（15 个真 prop）
 *      → `### 通用属性（…）`。`### 组件专属` 不含「属性」关键词，原实现一律置 false
 *      ⇒ 第一张表整张丢失，login 覆盖率被误算成 28/43（15 行文档白写）。
 *   ② `anchor.md` / `tabs.md` / `list.md`：`## 属性` → `### AnchorItem` / `### TabItem`
 *      / `### SkeletonConfig` —— 这些是**嵌套类型**的字段表，不是组件 prop。
 *   ③ `feedback-buttons.md`：`## 属性` → `### 尺寸档位`，表头是 `size | 按钮盒 | 图标`
 *      （尺寸映射表），首列 `mini/small/medium/large` 是枚举值。
 *
 * 判据：进入属性段后，`###` 子节默认**关闭**采集；仅当子标题命中「属性/Props」
 * 关键词（`### 通用属性`）或表头恰为 `属性名` 且子标题是中文描述（`### 组件专属`）时
 * 继续采集。表头白名单同时也挡住了 `### SkeletonConfig`（其表头恰好也写 `属性名`
 * —— 所以**单看表头不够**，必须结合子标题是否为类型名）。
 */

/** 子标题是嵌套类型名（`SkeletonConfig` / `AnchorItem` / `SelectOption 类型` / `MergeCell（…）`） */
const TYPE_LIKE_HEADING = /[A-Za-z]/;

/** 属性表首列表头的合法写法 */
const PROPS_HEADER_RE = /^(?:属性名?|props?|name|名称)$/i;

function documentedPropNames(md) {
  const names = new Set();
  let inPropsSection = false;
  let inFence = false;
  // 当前表格首列是否为 prop 名（按表头判定，按行推进）
  let tableIsProps = false;
  let pendingHeader = false;
  for (const line of md.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (/^(`{3,}|~{3,})/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;

    const h = trimmed.match(/^(#{2,4})\s+(.*)$/);
    if (h) {
      const level = h[1].length;
      const title = h[2];
      const isPropsTitle = /(?:属性|Props)/.test(title);
      if (level === 2) {
        // `##` 是硬边界
        inPropsSection = isPropsTitle;
      } else if (isPropsTitle) {
        // `### 属性`（flow-chart）/ `### 通用属性`（login）⇒ 开启或延续
        inPropsSection = true;
      } else if (inPropsSection && TYPE_LIKE_HEADING.test(title)) {
        // `### AnchorItem` / `### SkeletonConfig` / `### SelectOption 类型`
        // / `### MergeCell（…）` —— 嵌套类型字段表，关闭采集
        inPropsSection = false;
      }
      // 其余不含英文的纯中文描述子标题（`### 组件专属` / `### 尺寸档位`）⇒ 保持，
      // 由下面的表头校验决定该表是否采集
      tableIsProps = false;
      pendingHeader = false;
      continue;
    }

    if (!inPropsSection || !trimmed.startsWith("|")) {
      tableIsProps = false;
      continue;
    }
    if (/^\|[\s:|-]+$/.test(trimmed)) {
      // 分隔行：表头刚结束，确定本表性质
      tableIsProps = pendingHeader;
      pendingHeader = false;
      continue;
    }
    const firstCell = trimmed.split("|")[1]?.trim().replace(/`/g, "") ?? "";
    if (!tableIsProps) {
      // 尚未见过分隔行 ⇒ 这一行是表头
      pendingHeader = PROPS_HEADER_RE.test(firstCell);
      continue;
    }
    const m = firstCell.match(/^([A-Za-z_$][\w$-]*(?:\.[A-Za-z_$][\w$-]*)*)$/);
    if (m) names.add(m[1].replace(/-(\w)/g, (_, c) => c.toUpperCase()));
  }
  return names;
}

/**
 * 组件目录内**所有** `.vue` 的 props 并集。
 *
 * 为什么取并集：一个文档页常常同时描述同目录的多个组件
 * （`checkbox.md` 既有 `## Checkbox 属性` 也有 `## CheckboxGroup 属性`），
 * 只拿主 `.vue` 的 props 比对会把兄弟组件的属性误判成幻影 prop。
 */
const dirPropsCache = new Map();
function propsOfDirectory(name) {
  if (dirPropsCache.has(name)) return dirPropsCache.get(name);
  const cat = categoryOf(name);
  const dir = join(COMP_ROOT, cat, name);
  const all = new Set();
  if (existsSync(dir)) {
    for (const f of readdirSync(dir)) {
      if (!f.endsWith(".vue")) continue;
      const parsed = parseComponentProps(join(dir, f));
      if (parsed) for (const p of parsed.props) all.add(p);
    }
  }
  dirPropsCache.set(name, all);
  return all;
}

/**
 * 文档里的等价写法 → 真实 prop 名。
 * ⚠️ 键是**归一后**的 camel 形态（首列标识符会先做 kebab→camel），所以是 `vModel`。
 */
const DOC_ALIASES = new Map([
  ["vModel", "modelValue"],
  ["v-model", "modelValue"],
]);

const coverageRows = [];
for (const { name } of components) {
  if (METHOD_ONLY.has(name)) continue;
  const primaryNames = PAGE_OVERRIDES[name] ?? [name];
  if (!primaryNames.every((p) => pages.has(p))) continue; // 无主文档页 → 检查 1 已管
  // 主 .vue 固定位于 src/components/<category>/<name>/<name>.vue
  const cat = components.find((c) => c.name === name).category;
  const mainVue = join(COMP_ROOT, cat, name, `${name}.vue`);
  if (!existsSync(mainVue)) continue; // chart 一类无主 .vue 的目录型组件
  const parsed = parseComponentProps(mainVue);
  if (!parsed) continue; // props 解析不出 → 不假装覆盖

  const documented = new Set();
  for (const p of primaryNames)
    for (const n of documentedPropNames(pages.get(p))) documented.add(n);
  const covered = [...parsed.props].filter((p) => documented.has(p));

  // ── 反向：文档写了、但组件根本不认的属性（幻影 prop）──
  //    「属性表缺行」是覆盖率门禁（第 4 项）管的方向；这一项管**反方向**：
  //    照抄出来的旧表里常常留着不存在的属性名（`rate.md` 的 `max`、`badge.md` 的
  //    `hidden` / `type`、`layout.md` 的 `header` / `sidebar` …）。用户照文档传值
  //    会静默 fallthrough 到根元素 —— 与「声明了但不生效」是同一族缺陷，
  //    而 `check-prop-drift` 只扫 src / apps，看不见文档。
  const known = propsOfDirectory(name);
  const phantom = [...documented]
    .map((n) => DOC_ALIASES.get(n) ?? n)
    .filter((n) => !known.has(n))
    .sort();

  coverageRows.push({
    name,
    props: parsed.props.size,
    covered: covered.length,
    ratio: parsed.props.size ? covered.length / parsed.props.size : 1,
    missing: [...parsed.props].filter((p) => !documented.has(p)).sort(),
    phantom,
  });
}

/** 组件名 → 所在 category 目录（components 数组里已带 category） */
function categoryOf(name) {
  return components.find((c) => c.name === name).category;
}

if (process.argv.includes("--update-coverage-baseline")) {
  const next = {};
  for (const r of coverageRows)
    next[r.name] = { props: r.props, covered: r.covered, ratio: r.ratio };
  writeFileSync(COVERAGE_BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入文档覆盖率基线 ${relative(ROOT, COVERAGE_BASELINE_FILE)}（${coverageRows.length} 项）。`,
  );
  process.exit(0);
}

const coverageBaseline = existsSync(COVERAGE_BASELINE_FILE)
  ? JSON.parse(readFileSync(COVERAGE_BASELINE_FILE, "utf-8"))
  : null;

// ── 软门禁：存量债务只警告，相对基线退化才阻断 ──
const debtPages = coverageRows
  .filter((r) => r.ratio < DOC_COVERAGE_THRESHOLD)
  .sort((a, b) => a.ratio - b.ratio);
if (debtPages.length) {
  console.log(
    `\n⚠️ [docs] ${debtPages.length} 个组件页的属性表覆盖率低于 ${DOC_COVERAGE_THRESHOLD * 100}%` +
      `（软门禁：不阻断，逐页补齐后此清单会变短）：`,
  );
  for (const r of debtPages) {
    console.log(
      `   • ${r.name}  ${(r.ratio * 100).toFixed(0)}%（${r.covered}/${r.props}）` +
        `  缺：${r.missing.slice(0, 12).join(", ")}${r.missing.length > 12 ? ` …等 ${r.missing.length} 项` : ""}`,
    );
  }
}

if (coverageBaseline) {
  // 回归判定用**覆盖率**而不是覆盖数：删文档行（covered 降）与「新增 prop
  // 不补文档」（props 涨、covered 不变 ⇒ 覆盖率降）两条路都要拦。
  const regressed = coverageRows.filter((r) => {
    const base = coverageBaseline[r.name];
    return base && r.ratio < base.ratio - 1e-9;
  });
  if (regressed.length) {
    console.error(
      `\n❌ [docs] ${regressed.length} 个组件页的属性表覆盖率**低于基线**（删文档行 / 新增 prop 未补文档）：`,
    );
    for (const r of regressed) {
      const base = coverageBaseline[r.name];
      console.error(
        `   • ${r.name}  ${(base.ratio * 100).toFixed(0)}% → ${(r.ratio * 100).toFixed(0)}%` +
          `（props ${base.props} → ${r.props}，覆盖 ${base.covered} → ${r.covered}）`,
      );
    }
    console.error(
      `→ 若为有意调整（删 prop / 重构文档），跑 \`node scripts/check-docs.js --update-coverage-baseline\` 同步。`,
    );
    failed = true;
  }
  const newPages = coverageRows.filter((r) => !(r.name in coverageBaseline));
  if (newPages.length) {
    console.error(
      `\n❌ [docs] ${newPages.length} 个组件页不在覆盖率基线里（新增组件页或其 props 首次可解析）：`,
    );
    for (const r of newPages) {
      console.error(`   • ${r.name}（props ${r.props} / 覆盖 ${r.covered}）`);
    }
    console.error(`→ 跑 \`node scripts/check-docs.js --update-coverage-baseline\` 收录。`);
    failed = true;
  }
}

// ── 5. 幻影 prop：文档写了、组件不认 ──
//
//    与第 4 项方向相反，同样是软门禁：存量记基线（`--update-phantom-baseline`），
//    **新增即阻断**。每一条都必须人工复核过——基线不是垃圾场。
const PHANTOM_BASELINE_FILE = join(import.meta.dirname, "docs-phantom-baseline.json");
const currentPhantom = new Map();
for (const r of coverageRows) {
  for (const p of r.phantom) {
    const key = `${r.name}::${p}`;
    if (!currentPhantom.has(key)) currentPhantom.set(key, r.name);
  }
}

if (process.argv.includes("--update-phantom-baseline")) {
  const next = [...currentPhantom.keys()].sort();
  writeFileSync(PHANTOM_BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入幻影 prop 基线 ${relative(ROOT, PHANTOM_BASELINE_FILE)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：修掉一处文档就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

const phantomBaseline = existsSync(PHANTOM_BASELINE_FILE)
  ? new Set(JSON.parse(readFileSync(PHANTOM_BASELINE_FILE, "utf-8")))
  : new Set();

const newPhantoms = [...currentPhantom.keys()].filter((k) => !phantomBaseline.has(k)).sort();
const stalePhantoms = [...phantomBaseline].filter((k) => !currentPhantom.has(k)).sort();

if (newPhantoms.length) {
  console.error(
    `\n❌ [docs] ${newPhantoms.length} 处**文档写了但组件不认**的属性（幻影 prop）：\n` +
      newPhantoms.map((k) => `   • ${k}`).join("\n") +
      `\n→ 三选一：① 改文档（本就是这个组件的别名/笔误）② 给组件补上该 prop ③ 确为留档则` +
      ` \`node scripts/check-docs.js --update-phantom-baseline\`。`,
  );
  failed = true;
}
if (stalePhantoms.length) {
  console.error(
    `\n❌ [docs] 幻影 prop 基线里有 ${stalePhantoms.length} 处已经不再存在（文档已修或 prop 已补）：\n` +
      stalePhantoms.map((k) => `   • ${k}`).join("\n") +
      `\n→ 基线只允许收缩。请运行 \`node scripts/check-docs.js --update-phantom-baseline\` 同步。`,
  );
  failed = true;
}

// 5. 事件 / 插槽节软门禁（T2.4，见 docs/reviews/OPTIMIZATION_PLAN_2026-10-24.md）
//
//    动机：130 页中事件节仅 74 页、插槽节仅 36 页——多是模板不统一而非语义上没有。
//    「错误文档」的危害方向已由幻影事件（audit-emits）与幻影插槽/方法（check-doc-slots-methods）
//    堵死；本项管「该写没写」的方向，与第 4 项同构：存量入基线只许收缩
//    （基线列表项 = 债务），**新增缺陷即阻断**（新页面必须带事件节 / 插槽节）。
//
//    口径：
//      - 组件目录内任一 .vue 声明了 defineEmits ⇒ 该页应有事件节；目录内有 <slot> ⇒ 应有插槽节；
//      - 标题判定沿用 audit-emits 的降噪规则（标题必须以「事件/插槽」结尾，
//        避免把「事件类型样式」这类小节整页误收）；
//      - METHOD_ONLY 与无主文档页 / 无主 .vue 的目录型组件跳过。
const SECTIONS_BASELINE_FILE = join(import.meta.dirname, "docs-sections-baseline.json");
const EVENTS_HEADING_RE = /^#{2,4}\s*(?:[\w一-龥]+\s+)?事件\s*$/m;
const SLOTS_HEADING_RE = /^#{2,4}\s*(?:[\w一-龥]+\s+)?插槽\s*$/m;

function dirHasMarker(name, matcher) {
  const dir = join(COMP_ROOT, categoryOf(name), name);
  if (!existsSync(dir)) return false;
  for (const f of readdirSync(dir)) {
    if (f.endsWith(".vue") && matcher(readFileSync(join(dir, f), "utf-8"))) return true;
  }
  return false;
}

const missingSections = { noEvents: [], noSlots: [] };
for (const { name } of components) {
  if (METHOD_ONLY.has(name)) continue;
  const primaryNames = PAGE_OVERRIDES[name] ?? [name];
  if (!primaryNames.every((p) => pages.has(p))) continue;
  const cat = categoryOf(name);
  if (!existsSync(join(COMP_ROOT, cat, name, `${name}.vue`))) continue; // 目录型组件

  const hasEmits = dirHasMarker(name, (s) => /defineEmits/.test(s));
  const hasSlots = dirHasMarker(name, (s) => /<slot\b/.test(s));

  const content = primaryNames.map((p) => pages.get(p)).join("\n");
  if (hasEmits && !EVENTS_HEADING_RE.test(content)) missingSections.noEvents.push(name);
  if (hasSlots && !SLOTS_HEADING_RE.test(content)) missingSections.noSlots.push(name);
}

if (process.argv.includes("--update-sections-baseline")) {
  writeFileSync(SECTIONS_BASELINE_FILE, `${JSON.stringify(missingSections, null, 2)}\n`, "utf8");
  console.log(
    `✅ 已写入事件/插槽节基线（缺事件节 ${missingSections.noEvents.length} 页、缺插槽节 ${missingSections.noSlots.length} 页）。`,
  );
} else {
  const sectionsBaseline = JSON.parse(readFileSync(SECTIONS_BASELINE_FILE, "utf-8"));
  const newDebts = [];
  for (const kind of ["noEvents", "noSlots"]) {
    for (const name of missingSections[kind]) {
      if (!sectionsBaseline[kind].includes(name)) {
        newDebts.push(`${kind === "noEvents" ? "事件" : "插槽"}节：${name}`);
      }
    }
  }
  if (newDebts.length > 0) {
    console.error(
      `\n❌ [docs] ${newDebts.length} 个组件页新增「该写没写」的文档节（组件有对应能力但页面缺节）：\n` +
        newDebts.map((k) => `   • ${k}`).join("\n") +
        `\n→ 补一节「## 事件」/「## 插槽」表格后即可通过。`,
    );
    failed = true;
  } else {
    const gainedE = Math.max(0, sectionsBaseline.noEvents.length - missingSections.noEvents.length);
    const gainedS = Math.max(0, sectionsBaseline.noSlots.length - missingSections.noSlots.length);
    console.log(
      `✅ 事件/插槽节软门禁通过（缺事件节 ${missingSections.noEvents.length}/${sectionsBaseline.noEvents.length}` +
        `、缺插槽节 ${missingSections.noSlots.length}/${sectionsBaseline.noSlots.length}` +
        (gainedE + gainedS > 0
          ? `；较基线已补 ${gainedE} + ${gainedS} 页，可 --update-sections-baseline 收缩基线`
          : "") +
        `）`,
    );
  }
}

console.log(`Docs guard: ${components.length} components, ${pageNames.length} pages`);
if (failed) {
  console.error(`\n❌ 文档覆盖或结构不完整。`);
  process.exit(1);
}
console.log("✅ Docs guard passed");
