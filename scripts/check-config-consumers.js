/**
 * 配置字段消费者守卫 — CI 阻断脚本
 *
 * 背景（2026-10-09 全量审计实证）：
 *   `types.ts` 里声明的**接口字段**（配置项）可能整条链路没有任何读取点 ——
 *   用户按文档写了配置，组件行为毫无变化，**且没有任何警告**。
 *   已实证的静默失效（全部在 YdTable）：
 *     - `Column._rowSpan`            —— 注释声称「由组件内部计算」，实际从未写回（多级表头用局部对象算）
 *     - `Column.defaultSortOrder`    —— 零读取（功能其实由**表级** `defaultSort` prop 提供，属重复入口）
 *     - `Column.checkboxConfig`      —— 零读取（`table.vue` 给 useTableSelection 传的是字面 `undefined`）
 *     - `Column.radioConfig`         —— 同上
 *     - `CheckboxConfig.showAll`     —— 零读取（全选复选框恒渲染，缺的是「关掉」的开关）
 *     - `CheckboxConfig.disabled`    —— 有消费代码，但输入恒为 `undefined` → 「禁用行选择」文档功能不存在
 *     - `CheckboxConfig.beforeCheck` —— 同上
 *     - `RadioConfig.disabled`       —— 同上
 *     - `EditConfig.showInsertStatus`—— 零读取（`td--inserted` 恒渲染，缺的是「关掉」的开关）
 *     - `EditConfig.editLock`        —— 零读取（单 `editingCell` 已保证不并发，语义与现状重叠）
 *     - `KeyboardConfig.editOnNavigate` —— 零读取（功能完全不存在）
 *   根因：`table.vue:1000` 给 `useTableSelection` 传 `checkboxConfig: undefined`，
 *   注释写着「Will be passed via column config」——**这个 TODO 从未被实现**，
 *   而类型声明 + 文档都已经把它当成可用功能对外承诺了。
 *
 *   为什么现有门禁全拦不住：
 *     - `vue-tsc`：字段**声明了**就没问题，有没有人读它管不着；
 *     - `check-prop-drift`：只管「传了组件不认的 prop」，不管「组件认了但没人用」；
 *     - `check-registration`：只管导出/注册，不管字段可达性；
 *     - 运行时：读了 `undefined` 就是 `false`/跳过，**静默走默认分支**。
 *
 * 检查内容：
 *   扫描 `src/**` 里所有 `interface X { ... }` 的**顶层字段**（2 空格缩进），
 *   对每个字段统计「声明处之外」在 `src/**` 中的出现次数。
 *   出现次数为 0 → 该字段是死的，报错并点名。
 *
 * 设计取舍（宁可漏报，不可误报）：
 *   - **只查 `src/**`**：只统计组件库自身的读取点。`docs/**`、`apps/**`、`tests/**` 里的
 *     出现**不算消费者**（那正是「文档在撒谎、测试在自证」的现场）。
 *   - **先剥注释再统计**：注释里提到字段名不是消费（`_rowSpan` 的注释就在撒谎）。
 *   - **只取 2 空格缩进的顶层字段**：嵌套对象字面量里的字段（如 `editorOptions.disabled`）
 *     大多由子组件读取，规则难统一 → 整体跳过（漏报，不误报）。
 *   - **声明处自身的出现要扣掉**：否则 `interface Props` 写在 `table.vue` 里时，
 *     接口体那一行就是 1 次出现，永远查不出死 prop。
 *   - 豁免表逐项写原因，不许当垃圾场。
 *
 * ⚠️⚠️ **本守卫的两类已知漏报（必须知道，否则会误以为它「全覆盖」）**：
 *
 *   1. **常见词字段名**：判定靠 `\b<字段名>\b` 计数，字段名越通用越容易撞上无关命中。
 *      实证：`Column.type` **是活的**（`use-table-summary.ts` / `table-body.vue` /
 *      `use-table-keyboard.ts` / `use-table-custom.ts` 共 4 处读它），但 `type` 在库里
 *      出现上千次，本守卫看不出「这 4 处才是真消费者」。同理不可靠的名字还有
 *      `order` / `key` / `label` / `title` / `value` / `name` / `index` / `size` /
 *      `disabled` / `showAll`（撞 `TableInstance.cols.showAll` 这个无关成员）。
 *
 *   2. **「有读者、但输入恒为 `undefined`」**：本守卫只证明「有人读」，不证明
 *      「读到的不是常量空值」。实证：`CheckboxConfig.disabled` / `beforeCheck` /
 *      `showAll` 与 `Column.checkboxConfig` / `radioConfig` —— `use-table-selection.ts`
 *      **确实**在读它们，但 `table.vue` 传进去的是**字面 `undefined`**
 *      （`checkboxConfig: undefined, // Will be passed via column config`）。
 *      这类要靠**行为测试**（见 `tests/table-config-consumers.test.ts`），静态守卫做不到
 *      —— 那需要数据流分析。
 *
 *   3. **「数据形状字段 / 透传字段」被误判**：本守卫假定「声明了就该有人读」，但有两类
 *      字段**本来就不需要读取点**，属于**有意留在基线里**的例外（0.4.10 复核后仅剩 2 项）：
 *        - **透传字段**：整个对象被原样交给第三方（`FormRule.whitespace` 交给
 *          `async-validator`），没有任何属性读取 —— 它是**生效的**，守卫看不到而已。
 *          ⚠️ 2026-10-20 实测修正：此前记的是 `FormRuleExtra.whitespace`，但
 *          `FormRuleExtra` 是**库内零消费的历史类型**，真正被路由到 `async-validator`
 *          的是 `FormRule`，而它当时**并没有** `whitespace` 字段 ⇒ TS 用户根本用不了。
 *          现已迁到 `FormRule`，行为由 `tests/form-rule-passthrough.test.ts` 兜底；
 *        - **外部协议载荷**：`McpTool.inputSchema` 由 MCP 服务端下发，内置 UI 不消费，
 *          但删掉会让类型与真实载荷不符。
 *      **判据**：这个字段是「我们承诺的行为」还是「我们搬运的数据」？行为 → 不生效就删；
 *      数据 → 外部给的保留，自己造的删（既没写也没读）。
 *
 *   结论：本守卫负责「零读者」这一类（便宜、可静态判定）；语义类的接线正确性由行为
 *   测试兜底。**「守卫过了」不等于「配置都生效了」。**
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from "fs";
import { resolve, join, relative, sep } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src");

/**
 * 显式豁免：**确认为「有意为之」**的字段。每项必须写清原因。
 * 键格式：`<接口名>.<字段名>`
 */
const EXEMPT = new Map([
  // 例：["SomeConfig.legacyFlag", "对外保留的兼容字段，消费者在应用侧读取"],
]);

/** 递归收集文件（跳过 node_modules 与点目录） */
function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else if (/\.(ts|vue)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(full);
  }
  return out;
}

/**
 * 剥掉注释。
 *
 * ⚠️⚠️ 必须剥 —— 本守卫要抓的正是「注释在撒谎」的字段（`_rowSpan` 的注释声称
 * 「由组件内部计算」，实际从未写回）。不剥注释的话，那句谎言本身就成了「1 次消费」，
 * 守卫会放过它。同理 `// 需配合 markInserted` 这类说明也会污染统计。
 *
 * 用状态机而不是正则：正则会误伤字符串里的 `//`（如 `"https://..."`）。
 * 同时处理 `.vue` 的 `<!-- -->`。
 */
function stripComments(src) {
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    // 字符串 / 模板字符串：整段保留（`//` 在里面不算注释）
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      out += c;
      i++;
      while (i < n) {
        if (src[i] === "\\") {
          out += src[i] + (src[i + 1] ?? "");
          i += 2;
          continue;
        }
        out += src[i];
        if (src[i] === q) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    // HTML 注释（.vue 模板）
    if (c === "<" && src.startsWith("<!--", i)) {
      const end = src.indexOf("-->", i + 4);
      i = end === -1 ? n : end + 3;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

/**
 * 已剥注释的全库文本：file → { rel, text }。
 *
 * ⚠️ `raw` 必须保留：剥注释会**删掉整行**，于是剥后文本的行号与真实文件不一致。
 * 报告里要给的是**真实行号**（能点开跳转），所以行号一律从 `raw` 求。
 */
const sources = walkFiles(SRC).map((file) => {
  const raw = readFileSync(file, "utf8");
  return {
    file,
    rel: relative(ROOT, file).split(sep).join("/"),
    raw,
    text: stripComments(raw),
  };
});

/**
 * 收集所有 `interface X { ... }` 的**顶层字段**。
 * 返回 [{ iface, file, rel, field, index }]
 */
const declarations = [];
for (const { file, rel, text } of sources) {
  const ifaceRe = /interface\s+([A-Za-z_$][\w$]*)[^{]*\{/g;
  let m;
  while ((m = ifaceRe.exec(text))) {
    const iface = m[1];
    // 找配对的 `}`：从 `{` 起按花括号深度配平（接口体里可能有对象字面量字段类型）
    let depth = 0;
    let j = m.index + m[0].length - 1;
    const start = j;
    for (; j < text.length; j++) {
      if (text[j] === "{") depth++;
      else if (text[j] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    const body = text.slice(start, j + 1);
    // 顶层字段 = 恰好 2 空格缩进
    const fieldRe = /^ {2}([A-Za-z_$][\w$]*)\??\s*[:;]/gm;
    let f;
    while ((f = fieldRe.exec(body))) {
      declarations.push({ iface, file, rel, field: f[1], index: start + f.index });
    }
  }
}

/** 字段名 → 该名字的**全部**声明处（同名可能出现在多个接口里） */
const byField = new Map();
for (const d of declarations) {
  if (!byField.has(d.field)) byField.set(d.field, []);
  byField.get(d.field).push(d);
}

const dead = [];
let checked = 0;

for (const [field, decls] of byField) {
  // 同一字段名若全部声明处都被豁免，则整体跳过
  if (decls.every((d) => EXEMPT.has(`${d.iface}.${field}`))) continue;
  checked++;

  const re = new RegExp(`\\b${field}\\b`, "g");
  let hits = 0;
  for (const { text } of sources) {
    const found = text.match(re);
    if (found) hits += found.length;
  }
  // 扣掉「声明处自身」的出现：同一个名字被声明了几次，就至少扣几次
  // （声明行形如 `  field?: Type;`，每个声明占 1 次出现）
  const effective = hits - decls.length;

  if (effective <= 0) {
    dead.push({
      field,
      ifaces: [...new Set(decls.map((d) => d.iface))],
      sites: decls.map((d) => `${d.rel}:${lineOf(d)}`),
    });
  }
}

/**
 * 求声明处行号（用于报告可跳转）。
 * ⚠️ 必须用 `raw` —— `text` 是剥过注释的，行号已经错位。
 * `index` 是**剥后文本**里的偏移，与 `raw` 的偏移不可通用，故这里按
 * 「剥后前缀的行数」近似映射：注释被整段删除时行数会变，但声明行本身
 * 位于接口体内、其**前**的注释已在 `raw` 里占行 —— 因此这里改为在
 * `raw` 里直接搜声明行文本，命中的第一处即真实行号。
 */
function lineOf(d) {
  const entry = sources.find((s) => s.file === d.file);
  if (!entry) return 0;
  // 声明行的唯一形态：`  field?:` / `  field:`
  const re = new RegExp(`^\\s{2}${d.field}\\??\\s*[:;]`, "m");
  const m = entry.raw.match(re);
  if (!m) return 0;
  return entry.raw.slice(0, m.index).split("\n").length;
}

/**
 * 基线 —— 与 `check-naming` 的 `naming-baseline.json` 同构。
 *
 * 为什么需要基线：本守卫是**全库**扫描，而 2026-10-09 首次接入时库里已有 29 处
 * 历史遗留（tree / router / form / overlay / chart / tabs 等，**不在本次改动范围**）。
 * 把这些一次性全修掉会把「清理 YdTable 死配置」变成一次全库重构 —— 风险与收益不匹配。
 * 基线的作用是：**把已知债务显式记账，并且只允许收缩**。
 *
 *   - 新出现的死字段 → 报错（这才是本守卫的价值）；
 *   - 基线里有、但现在已被修掉 → 也报错，要求同步删掉该行（防止基线变成免死金牌）。
 */
const BASELINE_FILE = join(import.meta.dirname, "config-consumers-baseline.json");
const found = new Set(dead.map((d) => `${d.ifaces[0]}.${d.field}`));

if (process.argv.includes("--update-baseline")) {
  const next = [...found].sort((a, b) => a.localeCompare(b));
  writeFileSync(BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入基线 ${relative(ROOT, BASELINE_FILE)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：修掉一项就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

const baseline = existsSync(BASELINE_FILE)
  ? new Set(JSON.parse(readFileSync(BASELINE_FILE, "utf8")))
  : new Set();

const newlyDead = [...found].filter((k) => !baseline.has(k)).sort((a, b) => a.localeCompare(b));
const staleBaseline = [...baseline].filter((k) => !found.has(k)).sort((a, b) => a.localeCompare(b));

if (newlyDead.length) {
  console.error(
    `❌ [config-consumers] 新增 ${newlyDead.length} 个**无消费者**的配置字段` +
      `（声明了却在 \`src/**\` 里没有任何读取点 → 用户按文档写配置会静默失效）：\n`,
  );
  for (const key of newlyDead) {
    const d = dead.find((x) => `${x.ifaces[0]}.${x.field}` === key);
    console.error(
      `   • ${key}  @ ${d ? d.sites.join(", ") : "?"}\n` +
        `     → 三选一：① 接线（在组件里真正读取它）② 删除字段 ③ 确为对外保留则加 EXEMPT 并写原因`,
    );
  }
  console.error(
    `\n共检查 ${checked} 个字段名 / ${declarations.length} 处声明，其中 ${found.size} 个无消费者` +
      `（基线 ${baseline.size} 项 + 新增 ${newlyDead.length} 项）。`,
  );
  process.exit(1);
}

if (staleBaseline.length) {
  console.error(
    `❌ [config-consumers] 基线里有 ${staleBaseline.length} 项**已经不再是死字段**：\n` +
      staleBaseline.map((k) => `   • ${k}`).join("\n") +
      `\n→ 基线只允许收缩。请运行 \`node scripts/check-config-consumers.js --update-baseline\` 同步。`,
  );
  process.exit(1);
}

console.log(
  `✅ Config-consumers guard passed（${declarations.length} 处字段声明，${checked} 个字段名，` +
    `${found.size} 个已知无消费者 = 基线，0 个新增）`,
);
