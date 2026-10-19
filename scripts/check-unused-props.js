/**
 * 声明未用 prop 守卫 — CI 阻断脚本（E2）
 *
 * 背景：
 *   `check-prop-drift` 查的是**反方向**——「使用者传了组件不认的 prop」。
 *   同源的「组件认了但自己从不读」没有任何门禁看得见：
 *     - `vue-tsc`：prop 声明了就没问题，有没有人读它管不着；
 *     - `check-config-consumers`：只查 `interface X { ... }` 的字段，而
 *       **组件 props 接口**（`defineProps`）不在它的扫描面内；
 *     - 运行时：`props.foo` 恒为默认值，用户按文档传了毫无变化，**静默**。
 *   已实证的同类缺陷（2026-10-18 全库扫描，共 32 处 / 14 组件）：
 *     - `YdTable.hover` / `formatter` / `rowStyle` / `rowClassName` … —— docs/components/table.md
 *       属性表里逐行写着，table.vue 里**零读取**（用户传了不生效）；
 *     - `YdCascader.clearable`、`YdTransfer.searchable`、`YdSpin.duration`、
 *       `YdChartBar.showLabel` / `labelPosition`、`YdKnowledgeGraph.expandDepth` ——
 *       同样是「文档里承诺了、组件里没实现」；
 *     - `YdTabs`（tab-bar.vue）的 `maxHeight` / `ariaLabel`、`YdMenu`
 *       （menu-item-content.vue）的 `reserveIconSpace`、`YdLayout` 的
 *       `popupFixedTop` / `popupHeightOffset` —— 文档属性表有行、组件不读；
 *     - `TableBodyProps` 的 `footerData` / `editRules` / `keyboardConfig` /
 *       `customConfig` / `validationErrors` / `onRowDragEnd` —— 父级装配段
 *       一直在传，子组件一个都不读（**死接线**，与 `row-drag-end` 事件通道重复）。
 *   这些全部进了初始基线；本守卫的价值是**从此堵住新增**。
 *
 * 检查内容：
 *   对 `src/components/**\/*.vue` 的每个组件，解析它的 props 成员表
 *   （形态与基接口展开见 `lib/props-analysis.mjs`，与 `check-docs` 共用），
 *   再判定每个 prop 在**同一 .vue 文件**内是否有读取点。零读取 ⇒ 死 prop。
 *
 * 读取点判定（必须严格，宁少不多）：
 *   ① script / style 区：`props.<name>`、`$props.<name>`、
 *      `toRef(props, "<name>")`、`v-bind(<name>)`（style 里的 CSS 变量绑定）；
 *   ② 模板区：裸出现的 `\b<name>\b`（`<script setup>` 下 props 直接暴露给模板）。
 *   ⚠️ **先剥注释再统计**——注释里承诺功能不是实现（`YdSpin.duration` 的
 *      JSDoc 就写着「动画周期时长」，而组件从来没读过它，这句话本身就是谎言）。
 *
 * 设计取舍（宁可漏报，不可误报）：
 *   - **props 整包转发的组件不再整体跳过**，而是把读取点**跟进到 composable**：
 *     ① 直接实参 `useCrudPagePagination(props, emit)`；② 对象成员
 *     `useTableSubComponentProps({ props, … })`。转发目标按 import 相对路径
 *     解析到库内文件，其中的 `props.<name>`（含 `sources.props.<name>`）计为读取点。
 *     跟进是**迭代的**：跳数不限于一跳（`collectForwardTargets`），避免链路中间层被误判。
 *     ⚠️ 这条 2026-10-19 补上——首版漏认形态 ②，把 `YdTable` 经
 *     `use-table-sub-component-props.ts` 的 `sources.props.x` 下发的 9 个 prop
 *     （`formatter` / `rowStyle` / `hover` / `cellHeight` …）误报成死 prop
 *     （占首版「债务」的 30%）。已实测端到端链条：
 *     `table.vue → 装配器 → v-bind="bodyProps" → table-body 读 props.rowStyle`。
 *     ⚠️ 形态 ② 又极易**误认**：`defineComponent({ props: {...} })` 是**声明**
 *     不是透传（table-body 的 CellRenderer / EditRenderer 实测踩中，会白跳 2 个组件）
 *     ⇒ 只认**简写属性** `props`（后随 `,` / `}`），带冒号的 `props:` 一律不算。
 *     ⚠️ `toRef(props, "x")` 是**字段级**读取，不能当整包转发（实测误跳 3 个组件）。
 *   - **接口成员只取顶层**（花括号深度 0）：`config?: { enabled: boolean }`
 *     内联对象里的 `enabled` 不是 prop，取进来会制造「enabled 死 prop」假阳性。
 *   - 同名模板词会**漏报**（prop 叫 `label` 而模板里有 `<label>` 元素、
 *     prop 叫 `type` 而属性值里出现 "type" 字样）—— 方向上只少报，不误报。
 *   - 解析不出成员表的组件计入 skipped 并打印（不假装覆盖）。
 *   - EXEMPT 逐项写原因，不许当垃圾场；基线只允许收缩（修掉一项要同步删行）。
 *
 * ⚠️⚠️ 本守卫的已知盲区（必须知道，否则会误以为它「全覆盖」）：
 *   1. **「有读者但输入恒为字面 undefined」**抓不到 —— 那是父级装配的问题，
 *      由 `check-config-consumers` 与行为测试兜底；
 *   2. **props 被父组件传入但组件内部只用 `$attrs`** 的场景不存在：声明过的
 *      prop 会被 Vue 从 `$attrs` 摘走，不会有隐式 fallthrough；
 *   3. **转发目标解析不到**（第三方包导入 / 动态导入）⇒ 该组件整体跳过并进
 *      skipped 名单；本文件内定义的 helper 不跳过（读取点本就在同文件）。
 *   4. **composable 形参解构**（`function f({ foo })`）时 `props.foo` 匹配不到 ⇒
 *      可能误报（本库 composable 全部整包接收 + `props.x` 读取，实测无此形态）。
 *   5. **子组件侧的冗余声明**：父级装配器填了、子组件从不读（`TableBodyProps` 的
 *      `footerData` / `editRules` 等 6 项实证）—— 对子组件而言确实是死 prop，
 *      但「用户传值不生效」的根因可能在父侧，修复时顺着装配链往上查。
 *
 * 📌 2026-10-20 复核（盲区现状，不是「修好了」而是「当前不构成漏报」）：
 *   - 第 3 条：本轮实跑 **skipped = 0**（没有任何组件的转发目标是第三方包）；
 *   - 第 4 条：对 `src/composables/**` 扫形参解构 `function f({ … })`，
 *     **命中 0 处** —— 目前确实无此形态，故不构成漏报；
 *   - 第 1 条的实例（`YdChartBar.showAxis` 曾「有读取点但终点不消费」）已在
 *     2026-10-20 修掉并配了行为用例；**但只要这个形态存在，静态守卫就看不见**，
 *     仍靠 `tests/dead-prop-wiring-2026-10-20.test.ts` 这类探针兜底。
 */
import { readFileSync, readdirSync, existsSync, statSync, writeFileSync } from "fs";
import { resolve, join, relative, sep } from "path";
import { createPropsAnalysis } from "./lib/props-analysis.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const COMP_ROOT = join(ROOT, "src", "components");

const { parseComponentProps, declLine, stripComments } = createPropsAnalysis(ROOT);

/**
 * 显式豁免：**确认为「有意为之」**的死 prop。每项必须写清原因。
 * 键格式：`<相对路径>::<prop名>`
 */
const EXEMPT = new Map([
  // 例：["src/components/base/xxx/xxx.vue::legacyFlag", "对外保留的兼容字段，由应用侧读取"],
]);

const BASELINE_FILE = join(import.meta.dirname, "unused-props-baseline.json");

/** 切出 script / style / 模板三个区（模板区 = 其余部分） */
function regions(src) {
  const scriptBlocks = src.match(/<script[^>]*>[\s\S]*?<\/script>/g) || [];
  const styleBlocks = src.match(/<style[^>]*>[\s\S]*?<\/style>/g) || [];
  let rest = src;
  for (const b of scriptBlocks) rest = rest.replace(b, "");
  for (const b of styleBlocks) rest = rest.replace(b, "");
  const inner = (blocks) =>
    blocks.map((b) => b.replace(/^<[a-z]+[^>]*>/, "").replace(/<\/[a-z]+>$/, "")).join("\n");
  return {
    script: inner(scriptBlocks),
    style: inner(styleBlocks),
    template: rest,
  };
}

/**
 * props 整包转发的调用点（两种形态都要认）：
 *   ① 直接实参  `useCrudPagePagination(props, emit)` —— `\w+(props,`
 *   ② 对象成员  `useTableSubComponentProps({ props, … })` —— `\w+({ … props , …}`
 * ⚠️ 形态 ② 极易漏：`YdTable` 的 9 个 prop（`formatter` / `rowStyle` / `hover` …）
 *    就是经 `sources.props.x` 在 composable 里读的，漏认它一次产出 9 个假阳性。
 * ⚠️ 形态 ② 又极易**误认**：`defineComponent({ props: { renderFn, … } })` 是
 *    **声明**而不是透传（table-body / table-header 的 CellRenderer / EditRenderer
 *    实测踩中）⇒ 只认**简写属性** `props`（后随 `,` 或 `}`），`props:` 带冒号的一律不算。
 * ⚠️ `toRef(props, "x")` 是**字段级**读取，必须剔除（实测因此误跳过 3 个组件）。
 */
function propsForwardingCalls(scriptText) {
  const out = [];
  for (const m of scriptText.matchAll(/\b([a-zA-Z_$][\w$]*)\(\s*props\s*[,)]/g)) {
    if (m[1] === "toRef" || m[1] === "toRefs") continue;
    out.push(m[1]);
  }
  for (const m of scriptText.matchAll(/\b([a-zA-Z_$][\w$]*)\(\s*\{[^{}]*?\bprops\b\s*[,}]/g)) {
    out.push(m[1]);
  }
  return [...new Set(out)];
}

/**
 * 解析转发目标文件：从 .vue 的 import 里找 callee，按相对路径落到磁盘。
 * 只解析**库内相对路径**（裸包名的第三方导入无从判定，交给调用方按「跳过」处理）。
 */
function resolveCalleeFile(vueFile, callee) {
  const src = stripComments(readFileSync(vueFile, "utf8"));
  const importRe = /import\s+([^'"]*?)\s+from\s+["']([^"']+)["']/g;
  let m;
  while ((m = importRe.exec(src))) {
    const clause = m[1].trim();
    const path = m[2];
    const names = [];
    if (clause.startsWith("{")) {
      for (const part of clause.replace(/[{}]/g, "").split(",")) {
        const t = part.trim();
        if (!t) continue;
        const as = t.split(/\s+as\s+/);
        names.push((as[1] ?? as[0]).trim());
      }
    } else if (clause && !clause.startsWith("*")) {
      names.push(clause);
    }
    if (!names.includes(callee)) continue;
    if (!path.startsWith(".")) return { external: true };
    const base = resolve(join(vueFile, ".."), path);
    for (const cand of [base, `${base}.ts`, `${base}.js`, `${base}.mjs`, join(base, "index.ts")]) {
      if (existsSync(cand)) {
        try {
          if (statSync(cand).isFile()) return { file: cand };
        } catch {
          /* 竞态或权限问题：当作没找到，交由调用方决策 */
        }
      }
    }
    return null; // 相对路径但落不了地（极少数动态导入）
  }
  return null; // 本文件内定义的函数（读取点本就在同文件，交由同文件扫描兜住）
}

/**
 * 转发链闭包：一跳接一跳往下追，直到没有新的库内目标或到达深度上限。
 *
 * ⚠️ 为什么必须迭代（2026-10-20 实测）：`menu.vue` 里只有一个转发调用
 *    `useMenuInteractive(props, …)`，而 `dropdownPadding` / `dropdownMaxWidth` /
 *    `popupOffsetY` … 这 10 个 prop 是在**第二跳** `useMenuPopover` 里才被读的。
 *    只跟进一跳会把一个feature族的整包几何配置全部误报成死 prop（首版 C 类 10 项）。
 *
 * @param {string} entryFile 起始 .vue 文件
 * @returns {{files: string[], external: string[]}}
 */
function collectForwardTargets(entryFile) {
  const MAX_DEPTH = 4;
  const files = [];
  const external = [];
  const seen = new Set([entryFile]);
  let frontier = [entryFile];

  for (let depth = 0; depth < MAX_DEPTH && frontier.length > 0; depth++) {
    const next = [];
    for (const cur of frontier) {
      const text = stripComments(readFileSync(cur, "utf8"));
      for (const callee of propsForwardingCalls(text)) {
        const resolved = resolveCalleeFile(cur, callee);
        if (resolved && resolved.file) {
          // 环保护：A → B → A 不会把已经登记过的文件重复入队
          if (seen.has(resolved.file)) continue;
          seen.add(resolved.file);
          files.push(resolved.file);
          next.push(resolved.file);
        } else if (resolved && resolved.external) {
          external.push(callee);
        }
      }
    }
    frontier = next;
  }
  return { files, external };
}

// ── 主扫描 ────────────────────────────────────────────────────────────
const componentFiles = [];
(function walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith(".vue")) componentFiles.push(full);
  }
})(COMP_ROOT);

const dead = [];
const skipped = [];
let totalProps = 0;

for (const file of componentFiles) {
  const rel = relative(ROOT, file).split(sep).join("/");
  const parsed = parseComponentProps(file);
  if (!parsed) {
    skipped.push({ rel, reason: "解析不出 props 成员表" });
    continue;
  }
  totalProps += parsed.props.size;

  const raw = readFileSync(file, "utf8");
  const { script, style, template } = regions(raw);
  const scriptText = stripComments(script);
  const styleText = stripComments(style);
  const tplText = stripComments(template);

  const fwdCallees = propsForwardingCalls(scriptText);
  // 转发目标可解析 ⇒ 把 composable 里的 `props.x` 计为读取点（同文件之外的第二来源）；
  // 目标全是第三方导入 ⇒ 无从判定，整体跳过（不假装覆盖）；本文件内的 helper 不处理
  // （其读取点本就在同文件，由同文件扫描兜住）。
  const { files: fwdFiles, external: fwdExternal } = collectForwardTargets(file);
  if (fwdCallees.length && fwdExternal.length && fwdFiles.length === 0) {
    skipped.push({
      rel,
      reason: `props 整包转发给外部导入（${fwdExternal.join(" / ")}），读取点无从判定`,
    });
    continue;
  }
  const fwdText = fwdFiles.map((f) => stripComments(readFileSync(f, "utf8"))).join("\n");

  const code = scriptText + "\n" + styleText;
  const deadNames = [];
  for (const name of [...parsed.props].sort()) {
    const readRe = new RegExp(
      `\\b\\$?props\\.${name}\\b|toRef\\(\\s*props\\s*,\\s*["'\`]${name}["'\`]|v-bind\\(\\s*${name}\\b`,
      "g",
    );
    let codeHits = (code.match(readRe) || []).length;
    if (fwdText) {
      // 转发目标里的读取：只认 `props.<name>` 形态（也能命中 `sources.props.<name>`）。
      // ⚠️ 不能在这里数裸名字——composable 的接口体（如 TableSubPropsSources）会把
      //    每个字段都声明一遍，裸匹配让所有 prop 都「看起来被读过」。
      codeHits += (fwdText.match(new RegExp(`\\bprops\\.${name}\\b`, "g")) || []).length;
    }
    const tplHits = (tplText.match(new RegExp(`\\b${name}\\b`, "g")) || []).length;
    if (codeHits === 0 && tplHits === 0) {
      deadNames.push({
        name,
        line: declLine(parsed.declFile, name),
        declRel: relative(ROOT, parsed.declFile).split(sep).join("/"),
      });
    }
  }
  for (const d of deadNames) {
    if (EXEMPT.has(`${rel}::${d.name}`)) continue;
    dead.push({ key: `${rel}::${d.name}`, rel, ...d });
  }
}

// ── 基线比对 ──────────────────────────────────────────────────────────
if (process.argv.includes("--dump-dead")) {
  // 审计用：打印**全部**零读取项（含基线内的），不比对、不阻断
  for (const d of [...dead].sort((a, b) => a.key.localeCompare(b.key))) {
    console.log(`${d.key}  @ ${d.declRel}:${d.line}`);
  }
  process.exit(0);
}

const BASELINE_FILE_PATH = BASELINE_FILE;
if (process.argv.includes("--update-baseline")) {
  const next = [...new Set(dead.map((d) => d.key))].sort((a, b) => a.localeCompare(b));
  writeFileSync(BASELINE_FILE_PATH, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入基线 ${relative(ROOT, BASELINE_FILE_PATH)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：修掉一项就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

const baseline = existsSync(BASELINE_FILE_PATH)
  ? new Set(JSON.parse(readFileSync(BASELINE_FILE_PATH, "utf8")))
  : new Set();

const found = new Set(dead.map((d) => d.key));
const newlyDead = [...found].filter((k) => !baseline.has(k)).sort((a, b) => a.localeCompare(b));
const staleBaseline = [...baseline].filter((k) => !found.has(k)).sort((a, b) => a.localeCompare(b));

if (newlyDead.length) {
  console.error(
    `❌ [unused-props] 新增 ${newlyDead.length} 个**组件自身零读取**的 prop` +
      `（声明了却在同一 .vue 的 script/template/style 里没有任何读取点 →` +
      `用户按文档传了也毫无变化）：\n`,
  );
  for (const key of newlyDead) {
    const d = dead.find((x) => x.key === key);
    console.error(
      `   • ${key}  @ ${d.declRel}:${d.line}\n` +
        `     → 三选一：① 接线（在组件里真正读取它）② 删除该 prop ③ 确为对外保留则加 EXEMPT 并写原因`,
    );
  }
  console.error(
    `\n共检查 ${componentFiles.length - skipped.length} 个组件 / ${totalProps} 个 prop；` +
      `${found.size} 个零读取（基线 ${baseline.size} 项 + 新增 ${newlyDead.length} 项）。`,
  );
  process.exit(1);
}

if (staleBaseline.length) {
  console.error(
    `❌ [unused-props] 基线里有 ${staleBaseline.length} 项**已经不再是死 prop**：\n` +
      staleBaseline.map((k) => `   • ${k}`).join("\n") +
      `\n→ 基线只允许收缩。请运行 \`node scripts/check-unused-props.js --update-baseline\` 同步。`,
  );
  process.exit(1);
}

console.log(
  `✅ Unused-props guard passed（${componentFiles.length - skipped.length} 个组件 / ${totalProps} 个 prop，` +
    `${found.size} 个零读取 = 基线债务，0 个新增；跳过 ${skipped.length} 个）`,
);
if (skipped.length) {
  for (const s of skipped) console.log(`   skipped: ${s.rel}（${s.reason}）`);
}
