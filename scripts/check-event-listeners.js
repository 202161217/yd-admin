/**
 * 事件监听漂移守卫 — CI 阻断脚本（`check-prop-drift.js` 的姊妹）
 *
 * 背景（2026-10-09 实证）：
 *   给组件挂一个**它没声明的事件**，不会报错、不会警告、不会有任何可见异常 ——
 *   未声明的事件名会落进 `$attrs`，被当作**原生 DOM 监听器**挂到组件根元素上，
 *   于是「监听器永远不触发」：
 *
 *     - `vue-tsc` 不查：模板里的 `@x` 是属性写法，未开 `strictTemplates` 时
 *       `@size-change` 与 `@foo-bar-baz` 一样合法；
 *     - `check-prop-drift.js` 不查：它**明确跳过** `@` / `#`（见其 `parseAttrs` 注释）；
 *     - 运行时无警告：Vue 只对「emit 了未声明的事件」发 dev 警告，
 *       对「监听了永不发射的事件」完全沉默。
 *
 *   本项目已实证的同类缺陷（修复于 v0.4.5）：
 *     `crud-page.vue` 给 `<YdPagination @size-change>` 挂了监听，
 *     但当时的 `YdPagination` **没有** `size-change` 这个语义事件
 *     → 改每页条数时业务查询**从未被触发**（页面停在旧数据）。
 *
 * 与 `audit-emits.mjs` 的关系（**必须成对，不可互相替代**）：
 *   - `audit-emits`：声明 → 调用（找「声明了但从未 emit」）
 *   - 本脚本：     监听 → 声明（找「监听了但组件没声明」）
 *   两者共用 `lib/emits-analysis.mjs` 的「声明集」，避免出现
 *   「一边说它是死事件、另一边说它已声明」的自相矛盾。
 *
 * 判定规则（**宁可漏报，不可误报**）：
 *   ✅ 放过：原生 DOM 事件（`@click` / `@keydown` / …）—— 组件不声明时
 *            fallthrough 到根元素是**设计意图**，会正常触发（实测 564 处 `@click`）。
 *   ✅ 放过：`vue:*` 前缀（vnode 钩子）、`@[dynamic]`、`v-on="obj"`（无法静态判定）。
 *   ✅ 放过：解析不出声明集的组件（**计数上报**，不假装覆盖）。
 *   ❌ 拦截：非原生事件名，且目标组件的 `defineEmits` 里没有它。
 *   ❌ 拦截：`@xxx.native`（Vue 2 语法，在 Vue 3 里是**确定的死监听器**）。
 *
 * ⚠️ 归一化必须与 Vue 编译器**逐字符一致**：`camelize` = `/-(\w)/g` 大写。
 *   已用 `vue/compiler-sfc` 实测：`@size-change` → `onSizeChange`、
 *   `@update:current-page` → `onUpdate:currentPage`（**冒号后也 camelize**，
 *   故 `update:*` 通道的 kebab/camel 差异是安全的）。若用 `/-([a-z])/g`，
 *   `@price-per-1k` 这类合法写法会被误报 —— prop-drift 踩过同一个坑。
 *
 * ⚠️ 已知覆盖不到（会**计数上报**，不静默跳过）：
 *   - 动态事件名 `@[evt]`、`v-on="handlers"`
 *   - 目标组件用 `defineEmits(["a"])` 运行时数组式声明（本项目 119 处全为类型式）
 */
import { readFileSync, readdirSync, existsSync, writeFileSync } from "fs";
import { join, resolve, relative, sep } from "path";
import { createEmitsAnalysis } from "./lib/emits-analysis.mjs";

const ROOT = resolve(import.meta.dirname, "..");
const COMP_ROOT = join(ROOT, "src", "components");

/** 原生 DOM 事件：组件不声明也会 fallthrough 到根元素并**正常触发**，不算漂移 */
const NATIVE_EVENTS = new Set([
  // 鼠标
  "auxclick",
  "click",
  "contextmenu",
  "dblclick",
  "mousedown",
  "mouseenter",
  "mouseleave",
  "mousemove",
  "mouseout",
  "mouseover",
  "mouseup",
  // 指针
  "gotpointercapture",
  "lostpointercapture",
  "pointercancel",
  "pointerdown",
  "pointerenter",
  "pointerleave",
  "pointermove",
  "pointerout",
  "pointerover",
  "pointerrawupdate",
  "pointerup",
  // 键盘 / 焦点
  "blur",
  "focus",
  "focusin",
  "focusout",
  "keydown",
  "keypress",
  "keyup",
  // 输入 / 表单
  "beforeinput",
  "change",
  "formdata",
  "input",
  "invalid",
  "reset",
  "select",
  "submit",
  // 剪贴板
  "copy",
  "cut",
  "paste",
  // 拖拽
  "drag",
  "dragend",
  "dragenter",
  "dragleave",
  "dragover",
  "dragstart",
  "drop",
  // 触摸
  "touchcancel",
  "touchend",
  "touchmove",
  "touchstart",
  // 滚动 / 尺寸
  "resize",
  "scroll",
  "scrollend",
  "selectionchange",
  "selectstart",
  // 媒体
  "canplay",
  "canplaythrough",
  "durationchange",
  "emptied",
  "ended",
  "loadeddata",
  "loadedmetadata",
  "loadstart",
  "pause",
  "play",
  "playing",
  "progress",
  "ratechange",
  "seeked",
  "seeking",
  "stalled",
  "suspend",
  "timeupdate",
  "volumechange",
  "waiting",
  "load",
  "error",
  "abort",
  // 动画 / 过渡
  "animationcancel",
  "animationend",
  "animationiteration",
  "animationstart",
  "transitioncancel",
  "transitionend",
  "transitionrun",
  "transitionstart",
  "webkitanimationend",
  "webkitanimationiteration",
  "webkitanimationstart",
  "webkittransitionend",
  // 其它元素级
  "beforetoggle",
  "cancel",
  "close",
  "close",
  "cuechange",
  "slotchange",
  "toggle",
  "beforematch",
  "contentvisibilityautostatechange",
  // Window / Document 级（组件上挂这些同样是原生 fallthrough）
  "afterprint",
  "beforeprint",
  "beforeunload",
  "hashchange",
  "languagechange",
  "message",
  "messageerror",
  "offline",
  "online",
  "pagehide",
  "pagereveal",
  "pageshow",
  "pageswap",
  "popstate",
  "rejectionhandled",
  "storage",
  "unhandledrejection",
  "unload",
]);

/** 显式豁免：确认为「有意为之」的用法。每项都要带原因。 */
const EXEMPT = new Map([
  // 例：["YdUpload:custom", "第三方集成约定，见审计 #12"],
]);

/** 递归收集文件（跳过 node_modules 与点目录） */
function walkFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walkFiles(full, out);
    else out.push(full);
  }
  return out;
}

/** 与 Vue 编译器 `camelize` 逐字符一致（`/-(\w)/g`，含数字） */
const camelize = (name) => name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
const kebabToPascal = (name) =>
  name
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

// ── 1) 组件解析：Pascal 名 → 源文件 ─────────────────────────────────
const emits = createEmitsAnalysis(ROOT);

const metaCache = new Map();
function metaOf(f) {
  if (!metaCache.has(f)) metaCache.set(f, emits.componentMeta(f));
  return metaCache.get(f);
}

/**
 * 组件 Pascal 名 → 源文件。
 *
 * ⚠️ 必须**双路注册**，缺一路就会静默漏检：
 *   - 文件名派生名（`layout-sidebar.vue` → `YdLayoutSidebar`）：163 个 `.vue` 的主路径；
 *   - 源码规范名（`defineOptions/defineComponent({ name })`）：**选项式 `.ts` 组件**
 *     没有 `.vue` 文件名可派生（`tree-node.ts` → `YdTreeNode`，承载 27 处监听）。
 *
 * ⚠️ `.ts` 只收录**真的声明了 `name:`** 的文件 —— 否则 `index.ts` / `types.ts`
 *   会派生出一堆 `YdIndex` / `YdTypes` 假组件名，撞上真名时把真组件挤成「歧义」而漏检。
 */
const compFile = new Map();
const ambiguous = new Set();
function register(name, file) {
  if (!name) return;
  const prev = compFile.get(name);
  if (prev && prev !== file) {
    ambiguous.add(name);
    return;
  }
  compFile.set(name, file);
}
for (const f of emits.allFiles) {
  if (!f.startsWith(COMP_ROOT + sep)) continue;
  if (f.endsWith(".vue")) {
    const base = f.slice(f.lastIndexOf(sep) + 1).replace(/\.vue$/, "");
    register(`Yd${kebabToPascal(base)}`, f);
    register(metaOf(f).name, f);
  } else if (f.endsWith(".ts")) {
    register(metaOf(f).name, f);
  }
}
for (const a of ambiguous) compFile.delete(a);

/** 组件声明集缓存（含「文件里根本没 defineEmits」这一情形） */
const declaredCache = new Map();
function declaredEvents(pascal) {
  if (declaredCache.has(pascal)) return declaredCache.get(pascal);
  const file = compFile.get(pascal);
  const res = file ? metaOf(file) : null;
  declaredCache.set(pascal, res);
  return res;
}

// ── 2) 模板扫描 ─────────────────────────────────────────────────────
/** 吃掉 `= value`，引号用 indexOf 找**同字符**收尾（值里含另一种引号也不会提前收尾） */
function consumeValue(src, i) {
  const n = src.length;
  let j = i;
  while (j < n && /\s/.test(src[j])) j++;
  if (src[j] !== "=") return [null, i];
  j++;
  while (j < n && /\s/.test(src[j])) j++;
  const q = src[j];
  if (q === '"' || q === "'" || q === "`") {
    const end = src.indexOf(q, j + 1);
    if (end === -1) return [src.slice(j + 1), n];
    return [src.slice(j + 1, end), end + 1];
  }
  const vs = j;
  while (j < n && !/\s/.test(src[j])) j++;
  return [src.slice(vs, j), j];
}

/**
 * 把一段 attribute 文本切成 `[{ kind, name, modifiers }]`。
 * `kind` ∈ `event`（`@x` / `v-on:x`）| `model`（`v-model:x`）| `dynamic`（无法静态判定）。
 *
 * ⚠️ 必须**手写扫描器**：`@` 会出现在**属性值内部**（`:title="a@b.com"`、
 *   `@click="if (a > b) f()"`），单条正则会把值里的内容当成事件名。
 */
function scanAttrs(src) {
  const out = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    while (i < n && /\s/.test(src[i])) i++;
    if (i >= n) break;
    const ch = src[i];

    // `@event` / `#slot`
    if (ch === "@" || ch === "#") {
      i++;
      const start = i;
      while (i < n && /[\w$.:[\]-]/.test(src[i])) i++;
      const rawName = src.slice(start, i);
      let value;
      [value, i] = consumeValue(src, i);
      if (ch === "@") out.push({ kind: "event", name: rawName, modifiers: [] });
      continue;
    }

    // `v-on:x` / `v-model:x` / 其它 `v-*`
    if (ch === "v" && src.startsWith("v-", i)) {
      const start = i;
      while (i < n && /[\w$.:[\]-]/.test(src[i])) i++;
      const rawName = src.slice(start, i);
      let value;
      [value, i] = consumeValue(src, i);
      if (rawName === "v-on") out.push({ kind: "dynamic", name: rawName, modifiers: [] });
      else if (rawName.startsWith("v-on:"))
        out.push({ kind: "event", name: rawName.slice(5), modifiers: [] });
      else if (rawName === "v-model")
        out.push({ kind: "model", name: "modelValue", modifiers: [], implicit: true });
      else if (rawName.startsWith("v-model:"))
        out.push({ kind: "model", name: rawName.slice(8), modifiers: [] });
      continue;
    }

    // 普通属性 / `:bind`（本脚本不关心，但必须**整段吃掉**以免值被误读）
    const bind = ch === ":";
    if (bind) i++;
    const start = i;
    while (i < n && /[\w$.-]/.test(src[i])) i++;
    if (i === start) {
      i++;
      continue;
    }
    [, i] = consumeValue(src, i);
  }
  return out;
}

/** 抓 `<YdXxx ...>` / `<yd-xxx ...>`，属性区**按引号配对**扫到匹配的 `>` */
function extractTagUsages(text) {
  const out = [];
  const re = /<(Yd[A-Za-z0-9]+|yd-[a-z0-9-]+)/g;
  let m;
  while ((m = re.exec(text))) {
    const rawTag = m[1];
    const tag = rawTag.startsWith("Yd") ? rawTag : `Yd${kebabToPascal(rawTag.slice(3))}`;
    const n = text.length;
    let end = -1;
    let quote = null;
    for (let j = re.lastIndex; j < n; j++) {
      const c = text[j];
      if (quote) {
        if (c === quote) quote = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") {
        quote = c;
        continue;
      }
      if (c === ">") {
        end = j;
        break;
      }
      if (c === "<") break; // 未闭合标签，防御
    }
    if (end === -1) continue;
    out.push({ tag, attrsSrc: text.slice(re.lastIndex, end) });
    re.lastIndex = end + 1;
  }
  return out;
}

/** 审计/分析类报告会**引用**错误用法当反例，必须排除 */
function isReport(file) {
  const rel = relative(ROOT, file).split(sep).join("/");
  return (
    rel.startsWith("docs/analysis/") ||
    rel.startsWith("docs/guide/audit") ||
    // CHANGELOG 归档分卷同理：历史段落记录的是**当时**的事件面（含已删除的事件），
    // 不是当前调用点。原文保留不做改写。
    rel === "docs/changelog-archive.md"
  );
}

const TARGETS = [
  ...walkFiles(join(ROOT, "docs")).filter((f) => f.endsWith(".md")),
  ...walkFiles(join(ROOT, "apps")).filter((f) => f.endsWith(".vue")),
  ...walkFiles(join(ROOT, "src")).filter((f) => f.endsWith(".vue")),
].filter((f) => !isReport(f));

// ── 3) 比对 ─────────────────────────────────────────────────────────
const violations = [];
const notices = [];
let checked = 0;
let skippedUnknownComp = 0;
let skippedNoDeclares = 0;
const unknownTags = new Set();

for (const file of TARGETS) {
  const rel = relative(ROOT, file).split(sep).join("/");
  const text = readFileSync(file, "utf8");
  for (const { tag, attrsSrc } of extractTagUsages(text)) {
    for (const { kind, name, modifiers, implicit } of scanAttrs(attrsSrc)) {
      if (kind === "dynamic") {
        notices.push(`${rel}: <${tag}> 使用了动态事件名（${name}），无法静态判定`);
        continue;
      }
      if (!name) continue;
      if (name.startsWith("[")) {
        notices.push(`${rel}: <${tag}> 使用了动态事件名 @${name}，无法静态判定`);
        continue;
      }

      // `@foo.stop.prevent` / `@keydown.enter` → 取首段为事件名
      const parts = name.split(".");
      const eventName = parts[0];
      const mods = parts.slice(1);

      // ⚠️ Vue 2 语法，在 Vue 3 里**确定是死监听器**（不会再 fallthrough 到子组件根元素）
      if (mods.includes("native")) {
        violations.push({
          rel,
          tag,
          label: `@${eventName}.native`,
          key: `${rel}::${tag}::@${eventName}.native`,
          reason: "`.native` 是 Vue 2 语法，Vue 3 已移除 —— 该监听器永不触发",
        });
        continue;
      }

      // `v-model:x` 走的是 `update:x` 模型通道（**不是** `@x`）——
      // 实测 `<YdInput v-model="v">` 若不换算会被误报成「@modelValue 未声明」。
      const listenName = kind === "model" ? `update:${name}` : eventName;
      const label = kind === "model" ? (implicit ? "v-model" : `v-model:${name}`) : `@${eventName}`;

      const entry = declaredEvents(tag);
      if (!entry) {
        if (compFile.has(tag)) skippedNoDeclares++;
        else {
          skippedUnknownComp++;
          unknownTags.add(tag);
        }
        continue;
      }

      const norm = camelize(listenName);
      // `vue:*` 是 vnode 钩子，原生事件会 fallthrough，二者都不算漂移
      if (NATIVE_EVENTS.has(norm) || norm.startsWith("vue:")) continue;
      if (EXEMPT.has(`${tag}:${norm}`)) continue;

      checked++;
      const declared = new Set([...entry.declared].map(camelize));
      if (!declared.has(norm)) {
        violations.push({
          rel,
          tag,
          label,
          key: `${rel}::${tag}::${label}`,
          reason:
            `未声明（合法事件：${[...entry.declared].sort().join(", ") || "无"}）` +
            ` —— 未声明的事件名会落进 $attrs 被当成**原生监听器**，永不触发`,
        });
      }
    }
  }
}

// ── 4) 基线（只允许收缩） ───────────────────────────────────────────
const BASELINE_FILE = join(import.meta.dirname, "event-listener-baseline.json");
const found = new Set(violations.map((v) => v.key));

if (process.argv.includes("--update-baseline")) {
  const next = [...found].sort((a, b) => a.localeCompare(b));
  writeFileSync(BASELINE_FILE, JSON.stringify(next, null, 2) + "\n", "utf8");
  console.log(
    `✅ 已写入基线 ${relative(ROOT, BASELINE_FILE)}（${next.length} 项）。` +
      `⚠️ 基线只允许收缩：修掉一项就要重跑本命令删掉对应行。`,
  );
  process.exit(0);
}

if (process.argv.includes("--check")) {
  const baseline = existsSync(BASELINE_FILE)
    ? new Set(JSON.parse(readFileSync(BASELINE_FILE, "utf8")))
    : new Set();
  const newly = [...found].filter((k) => !baseline.has(k)).sort((a, b) => a.localeCompare(b));
  const stale = [...baseline].filter((k) => !found.has(k)).sort((a, b) => a.localeCompare(b));

  if (newly.length) {
    console.error(
      `❌ [event-listener] 新增 ${newly.length} 处**事件监听漂移**` +
        `（挂了组件未声明的事件 → 监听器永不触发，静默失效）：\n`,
    );
    for (const key of newly) console.error(`   • ${key.replaceAll("::", "  ")}`);
    console.error(
      `\n共检查 ${checked} 处非原生事件监听（基线 ${baseline.size} + 新增 ${newly.length}）。` +
        `\n→ 三选一：① 改用组件真实事件名 ② 给组件补声明并发射 ③ 确为对外保留则记入基线。`,
    );
    process.exit(1);
  }
  if (stale.length) {
    console.error(
      `❌ [event-listener] 基线里有 ${stale.length} 项**已不再是漂移**：\n` +
        stale.map((k) => `   • ${k.replaceAll("::", "  ")}`).join("\n") +
        `\n→ 基线只允许收缩。请运行 \`node scripts/check-event-listeners.js --update-baseline\` 同步。`,
    );
    process.exit(1);
  }
  console.log(
    `✅ Event-listener guard passed（${compFile.size} 个组件可解析，` +
      `${checked} 处非原生监听已校验，${found.size} 处漂移 = 基线，0 个新增）`,
  );
  process.exit(0);
}

// ── 5) 报告模式 ─────────────────────────────────────────────────────
console.log(`扫描文件: ${TARGETS.length} | 可解析组件: ${compFile.size}`);
console.log(
  `已校验非原生事件监听: ${checked} 处 | 跳过: 组件无声明集 ${skippedNoDeclares} 处 / ` +
    `组件解析不到 ${skippedUnknownComp} 处`,
);
if (ambiguous.size) {
  console.log(
    `⚠️ 名称冲突而整体跳过的组件（${ambiguous.size}）: ${[...ambiguous].sort().join(", ")}` +
      ` —— 这些组件上的事件监听**未被校验**，需人工确认命名`,
  );
}
if (unknownTags.size) {
  console.log(`未能解析的组件标签（${unknownTags.size}）: ${[...unknownTags].sort().join(", ")}`);
}
if (notices.length) {
  console.log(`\n无法静态判定（${notices.length}）:`);
  for (const s of notices) console.log(`  ⚠️ ${s}`);
}
if (violations.length) {
  console.log(`\n############ 事件监听漂移（${violations.length}）############`);
  for (const v of violations) {
    console.log(`- ${v.rel}: <${v.tag} ${v.label}>`);
    console.log(`    ❌ ${v.reason}`);
  }
  process.exit(1);
}
console.log("\n✅ 未发现事件监听漂移");
