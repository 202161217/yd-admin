/**
 * Prop 漂移守卫 — CI 阻断脚本
 *
 * 背景（2026-09-28 全量审计实证）：
 *   插槽 / prop 名写错时**不会报错** —— vue-tsc 过、vp test 过、guard 过、运行时无警告，
 *   只是组件上少了一块。已实证的静默失效：
 *     - `YdModelSelector` 写 `<template #prefix>` 但 `YdSelect` 无该 slot（图标从未显示）
 *     - `apps/demo` 写 `:models="modelItems"` 但组件只认 `options`（demo 一直是空壳）
 *     - `docs/**` 大面积 `:model` / `:percentage` / `:menus` / `:active` 漂移（误导使用者）
 *   根因：`apps/demo/**` 与 `docs/**` **不在 `pnpm check` / `vp test` 覆盖内**，
 *   prop 漂移只能靠 grep 或真机截图发现 —— 本脚本把这条路径自动化。
 *
 * 检查内容：
 *   扫描 `docs/**\/*.md` 与 `apps/demo/**\/*.vue` 中所有 `<YdXxx ... />` 用法，
 *   提取传入的 prop 名，与该组件源码的 Props 成员比对，
 *   报出「传了但组件不认」的 prop（这才是静默空壳的成因）。
 *
 *   ② **裸属性漂移**（2026-09-29 新增）：`:prop` 之外的**静态属性**同样会静默失效，
 *      而且更隐蔽 —— 不匹配任何 prop 时会作为 fallthrough attr 落到根元素上。
 *      实证：`chat-page.vue` 写 `<YdButton type="danger">`（真名 `variant`）→
 *      删除按钮**丢危险色样式**、还渲染出非法的 `<button type="danger">`；
 *      `YdResult` 写 `description`（真名 `subTitle`）→ 描述文案完全不渲染；
 *      `YdColorPicker` 写 `alpha`（真名 `showAlpha`）→ 透明度滑条整块不出现。
 *      ⚠️ 这类缺陷 `vue-tsc` 默认（未开 `strictTemplates`）**不报错**，① 也查不到
 *      —— 只有本项能发现。为此本项的范围额外包含 `src/**`（库内自身也在踩）。
 *
 * Props 解析覆盖（实测 111/163 组件，其余 2 个跳过并计数）：
 *   ① `interface Props { ... }`（多数组件）
 *   ② `interface Props extends Base { ... }`（基接口同源时递归展开成员）
 *   ③ `defineProps<XxxProps>()` 且接口写在**同目录 `types.ts`**（AI 族组件约定）
 *
 * 设计取舍（宁可漏报，不可误报）：
 *   - 解析不出成员表的组件整体跳过，并在末尾汇总数量（不假装覆盖）。
 *   - 白名单：Vue 内置 prop（class/style/key/ref...）与显式豁免表不计。
 *   - 仅在源码里**确实存在该组件文件**时才比对；找不到源码的跳过（避免虚拟组件误报）。
 *   - ⚠️ kebab→camel 的规范化必须与 Vue 的 `camelize` 逐字符一致（`/-(\w)/g`），
 *     否则 `:pricePer-1kTokens` 这类合法写法会被误报 —— 实测踩过该假阳性。
 *   - `docs/analysis/**` 排除：审计报告会**引用**错误用法当反例。
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { resolve, join, relative, sep } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const COMP_ROOT = join(ROOT, "src", "components");

/** Vue / 透传类内置 prop：任何组件都可能收到，不算漂移 */
const BUILTIN_PROPS = new Set([
  "class",
  "style",
  "key",
  "ref",
  "is",
  "slot",
  "id",
  "title",
  "role",
  "name",
  "type",
  "value",
  "modelValue",
  "onClick",
  "onChange",
  "onInput",
  "onFocus",
  "onBlur",
  "onKeydown",
  "onKeyup",
]);

/**
 * 显式豁免：确认为「有意为之」的用法。
 * 每项都要带原因，避免变成随手加白名单的垃圾场。
 */
const EXEMPT = new Map([
  // 例：["YdUpload:autoUpload", "旧 demo 遗留，见审计 #5"],
]);

/**
 * ② 裸属性检查：**有意透传**到根元素的原生 attribute（fallthrough 是设计意图，不算漂移）。
 *
 * ⚠️ 这是本检查唯一的「宽进」口子，必须逐项有理由。新增项请写清「为什么它是透传」。
 * ⚠️⚠️ **带枚举值的原生属性不能整名放行**：`type="submit"` 是透传，但
 *     `type="danger"` / `type="primary"` 几乎一定是把 `variant` 写成了 `type`
 *     （实测在 `chat-page.vue` 与 `apps/demo` 各命中 1 处）。故 `type` 走值白名单。
 */
const PASSTHROUGH_ATTRS = new Set([
  // 表单/原生布尔与文本属性：透传到根 <input>/<button> 是常见且合理的用法
  "disabled",
  "readonly",
  "required",
  "autofocus",
  "autocomplete",
  "placeholder",
  "maxlength",
  "minlength",
  "min",
  "max",
  "step",
  "pattern",
  "multiple",
  "accept",
  "capture",
  "form",
  "formaction",
  "formmethod",
  "formnovalidate",
  "formtarget",
  "checked",
  "selected",
  "open",
  "novalidate",
  "for",
  "list",
  "cols",
  "rows",
  "wrap",
  "start",
  "reversed",
  "datetime",
  // 链接 / 媒体
  "href",
  "target",
  "rel",
  "download",
  "src",
  "srcset",
  "alt",
  "width",
  "height",
  "loading",
  "decoding",
  "crossorigin",
  "referrerpolicy",
  "poster",
  "preload",
  "loop",
  "muted",
  "autoplay",
  "controls",
  "playsinline",
  "sandbox",
  "allow",
  "allowfullscreen",
  // 全局 HTML 属性
  "tabindex",
  "accesskey",
  "contenteditable",
  "dir",
  "lang",
  "translate",
  "spellcheck",
  "draggable",
  "hidden",
  "inert",
  "popover",
  "autocapitalize",
  "inputmode",
  "enterkeyhint",
  // SVG 属性（YdIcon 等会把它们透传给内部 <svg>）
  "focusable",
  "viewBox",
  "preserveAspectRatio",
  "fill",
  "stroke",
  "strokeWidth",
  "d",
  "cx",
  "cy",
  "r",
  "x",
  "y",
  "transform",
  "xmlns",
]);

/** `type=` 只在取这些**原生**值时才视为透传（`type="primary"` 会被拦下） */
const NATIVE_TYPE_VALUES = new Set([
  "button",
  "submit",
  "reset",
  "text",
  "password",
  "number",
  "email",
  "tel",
  "url",
  "search",
  "checkbox",
  "radio",
  "file",
  "date",
  "datetime-local",
  "month",
  "week",
  "time",
  "color",
  "range",
  "hidden",
  "image",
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

const kebabToPascal = (name) =>
  name
    .split("-")
    .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
    .join("");

/**
 * 建立 组件 Pascal 名 → { file, props:Set } 映射。
 * 只收录能用 `interface Props { ... }` 解析出成员表的组件。
 */
const componentProps = new Map();
const skipped = [];

for (const category of readdirSync(COMP_ROOT, { withFileTypes: true })) {
  if (!category.isDirectory()) continue;
  const catDir = join(COMP_ROOT, category.name);
  for (const entry of readdirSync(catDir, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = join(catDir, entry.name);
    // 主文件优先 <name>.vue，其次目录内唯一的 .vue
    let vue = join(dir, `${entry.name}.vue`);
    if (!existsSync(vue)) {
      const vues = readdirSync(dir).filter((f) => f.endsWith(".vue"));
      if (vues.length !== 1) continue;
      vue = join(dir, vues[0]);
    }
    const src = readFileSync(vue, "utf8");
    const pascal = `Yd${kebabToPascal(entry.name)}`;

    // Props 接口可能定义在**同目录的 `types.ts`**（项目约定：<name>.vue + types.ts + index.ts）。
    // 把它一并纳入搜索源，否则 chat-message / chat-welcome / copilot 等高流量 AI 组件
    // 会因"接口不在 .vue 里"被整体跳过 —— 那正是最需要守卫的地方。
    const typesFile = join(dir, "types.ts");
    const srcAll = existsSync(typesFile) ? src + "\n" + readFileSync(typesFile, "utf8") : src;

    // 解析 Props 接口。支持两种约定：
    //   ① `interface Props { ... }`（多数组件）
    //   ② `interface <ComponentName>Props { ... }`（如 `ChatMessageProps`）
    // 约定 ② 靠 `defineProps<X>()` 的实参名反查，避免误抓无关接口。
    const propsIfaceName = (() => {
      const gp = src.match(/defineProps<\s*([A-Za-z_$][\w$]*)\s*>/);
      const declared = gp ? gp[1] : "Props";
      // 优先用 defineProps 实参名；没写实参时退回 "Props"
      if (new RegExp(`interface\\s+${declared}\\b`).test(srcAll)) return declared;
      if (/interface\s+Props\b/.test(srcAll)) return "Props";
      return null;
    })();

    if (propsIfaceName === null) {
      skipped.push(pascal);
      continue;
    }

    const m = srcAll.match(
      new RegExp(
        `interface\\s+${propsIfaceName}(?:\\s+extends\\s+([\\w,\\s]+?))?\\s*\\{([\\s\\S]*?)\\n\\}`,
      ),
    );
    if (!m) {
      skipped.push(pascal);
      continue;
    }

    const props = new Set();
    const re = /^\s{2}([A-Za-z_$][\w$]*)\??\s*:/gm;
    let x;
    while ((x = re.exec(m[2]))) props.add(x[1]);

    // 继承形式（`interface Props extends BaseComponentProps`）：把基接口的成员并进来。
    // 仅在基接口**定义在同一搜索源内**时才展开（跨文件继承的成员无法廉价求得，
    // 宁可漏报：漏了只会少查几个 prop，不会误报）。
    if (m[1]) {
      for (const base of m[1].split(",").map((s) => s.trim())) {
        if (!base) continue;
        const baseMatch = srcAll.match(
          new RegExp(`interface\\s+${base}\\s*(?:extends[^{]+)?\\{([\\s\\S]*?)\\n\\}`),
        );
        if (!baseMatch) continue;
        const baseRe = /^\s{2}([A-Za-z_$][\w$]*)\??\s*:/gm;
        let y;
        while ((y = baseRe.exec(baseMatch[1]))) props.add(y[1]);
      }
    }

    if (props.size === 0) {
      skipped.push(pascal);
      continue;
    }
    componentProps.set(pascal, { file: relative(ROOT, vue).split(sep).join("/"), props });
  }
}

/**
 * 把一段 attribute 文本切成 [{ bind, name, value }]。
 *
 * ⚠️⚠️ 必须用**手写扫描器**而不是单条正则，原因（2026-09-29 实测踩坑）：
 *   1. **属性值必须整段吃掉**，否则值里的对象字面量 / 模板字符串内容会被逐词当成属性名。
 *      实测：`<YdMermaid :code="`graph TD\nA-->B`">` 用 `` ` `` 引号，
 *      只认 `"..."` / `'...'` 的正则匹配不上 → 值里的 `graph` / `TD` / `A--` 全变成
 *      「裸属性」→ 报 `<YdMermaid TD>` 这种荒谬结果。**这是误报的最大单一来源。**
 *   2. 值里含 `"`（如 `title="a "b" c"`）会让 `"([^"]*)"` 提前收尾，同样退化成 1。
 *   → 正解 = 遇到 `=` 后**取紧跟的引号字符**，用 `indexOf` 找**同字符**的下一个出现处收尾。
 *
 * `v-*` 指令 / `@event` / `#slot` 不算 prop（`@` `#` 不是名字字符，天然被跳过）。
 */
/**
 * 从位置 `i` 起尝试吃掉 `= value`，返回 `[value, nextIndex]`。
 * 引号用 `indexOf` 找**同字符**的下一个出现处收尾 —— 这样值里出现另一种引号
 * （`:code="`graph TD`"`、`:title='a "b" c'`）也不会提前收尾。
 */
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

function parseAttrs(src) {
  const out = [];
  const n = src.length;
  let i = 0;
  while (i < n) {
    while (i < n && /\s/.test(src[i])) i++;
    if (i >= n) break;

    // `@click` / `#default` 这类**事件与插槽缩写**不是 prop。
    // ⚠️ 只跳过 `@` 字符本身是不够的 —— 后面的 `click` / `update:modelValue`
    //   会被下一轮当成属性名（实测报出 `<YdButton click>` / `<YdSwitch update>` 等
    //   一整屏假阳性）。必须把「名字 + 参数 + 修饰符 + 值」整段吃掉。
    const ch = src[i];
    if (ch === "@" || ch === "#") {
      i++;
      while (i < n && /[\w$.:[\]-]/.test(src[i])) i++;
      [i] = consumeValue(src, i);
      continue;
    }

    const bind = src[i] === ":";
    if (bind) i++;
    const start = i;
    while (i < n && /[\w$.-]/.test(src[i])) i++;
    const raw = src.slice(start, i);
    if (!raw) {
      i++; // 无法起头的字符，跳过避免死循环
      continue;
    }
    // 吃掉 `= value`（引号成对匹配；找不到收尾引号则吃到末尾）
    let value;
    [value, i] = consumeValue(src, i);
    if (raw.startsWith("v-")) continue; // 指令不是 prop
    // kebab-case → camelCase，必须与 **Vue 自身的 `camelize` 规则完全一致**：
    //   `/-(\w)/g` 把连字符后的**任意字符**（含数字）大写。
    // ⚠️ 不能用 `/-([a-z])/g`：那样 `pricePer-1kTokens`（Vue 实际接受，
    // camelize → `pricePer1kTokens`）会被误判成漂移 —— 实测踩过这个假阳性。
    // ⚠️⚠️ **静态属性同样要 camelize**（Vue 对不带 `:` 的属性也做 camelize）：
    //   只在 `bind` 时归一化 → `<YdCalendar full-page>` / `<YdSelect aria-label>`
    //    被当成「Props 里没有 full-page」的假阳性（真名 fullPage / ariaLabel）。
    const name = raw.replace(/-(\w)/g, (_, c) => c.toUpperCase());
    out.push({ bind, name, value, raw });
  }
  return out;
}

/**
 * 从一段模板文本里提取 `<YdXxx ...>` 的 attribute。
 * 抓「静态」与「绑定」两种写法：`foo` / `foo="..."` / `:foo="..."`。
 */
function extractUsages(text) {
  const usages = [];
  const tagRe = /<(Yd[A-Za-z0-9]+)\b([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(text))) {
    const tag = m[1];
    for (const a of parseAttrs(m[2])) {
      usages.push({ tag, ...a });
    }
  }
  return usages;
}

/** 审计/分析类报告会**引用**错误用法作为反例，它们不是真实调用点，必须排除 */
function isReport(file) {
  const rel = relative(ROOT, file).split(sep).join("/");
  return rel.startsWith("docs/analysis/") || rel.startsWith("docs/guide/audit");
}

const DOC_AND_DEMO = [
  ...walkFiles(join(ROOT, "docs")).filter((f) => f.endsWith(".md")),
  ...walkFiles(join(ROOT, "apps")).filter((f) => f.endsWith(".vue")),
].filter((f) => !isReport(f));

// ② 裸属性的范围额外含库内自身 —— 库内也在踩同类缺陷（chat-page.vue 实证）
const BARE_TARGETS = [
  ...DOC_AND_DEMO,
  ...walkFiles(join(ROOT, "src")).filter((f) => f.endsWith(".vue")),
];

let failed = false;
let checkedUsages = 0;
let checkedBareAttrs = 0;

// ── ① 绑定 prop 漂移 ────────────────────────────────────────────────
for (const file of DOC_AND_DEMO) {
  const rel = relative(ROOT, file).split(sep).join("/");
  const text = readFileSync(file, "utf8");
  for (const { tag, name, bind } of extractUsages(text)) {
    const entry = componentProps.get(tag);
    if (!entry) continue; // 未收录（解析不出或非 Yd 组件）→ 跳过
    if (BUILTIN_PROPS.has(name)) continue;
    if (!bind) continue; // 静态 attribute 交给下面的 ②
    if (EXEMPT.has(`${tag}:${name}`)) continue;
    checkedUsages++;
    if (!entry.props.has(name)) {
      console.error(
        `❌ [prop-drift] ${rel}: <${tag} :${name}> 但 ${entry.file} 的 Props 里没有 \`${name}\`` +
          `（合法项：${[...entry.props].sort().join(", ")}）`,
      );
      failed = true;
    }
  }
}

// ── ② 裸属性漂移（静态 attribute 不匹配任何 prop → 静默 fallthrough） ──
for (const file of BARE_TARGETS) {
  const rel = relative(ROOT, file).split(sep).join("/");
  const text = readFileSync(file, "utf8");
  for (const { tag, name, bind, value, raw } of extractUsages(text)) {
    if (bind) continue; // ① 已覆盖
    const entry = componentProps.get(tag);
    if (!entry) continue;
    // ⚠️ `type` 不能走 BUILTIN_PROPS 的整名放行 —— BUILTIN 放行会让
    //    `type="danger"` / `type="primary"`（把 `variant` 写错）永远查不出来
    //    （实测 `chat-page.vue` 与 `apps/demo` 各命中 1 处）。
    //    正解 = `type` 只在取**原生枚举值**时算透传，否则交给下面的 `props.has` 判定
    //    （YdInput 自己声明了 `type`，那条路径仍然合法）。
    if (name === "type") {
      if (value !== null && NATIVE_TYPE_VALUES.has(value)) continue;
    } else if (BUILTIN_PROPS.has(name)) {
      continue;
    }
    if (PASSTHROUGH_ATTRS.has(name)) continue;
    // `aria-*` 恒为原生无障碍属性：组件声明了同名 prop 就走 prop，没声明就 fallthrough
    // 到根元素 —— **两条路径都按预期生效**，不算漂移。实测不跳过会淹没结果
    // （`<YdIcon aria-hidden>` 在库内出现 20+ 次）。
    if (name.startsWith("aria")) continue;
    // `data-*` 同理。⚠️ 只能判原始写法里的 `data-` 前缀 —— camelize 后
    // `dataSource`（YdList 的真实 prop）也以 `data` 开头，整名放行会漏报真漂移。
    if (raw.startsWith("data-")) continue;
    if (EXEMPT.has(`${tag}:${name}`)) continue;
    checkedBareAttrs++;
    if (!entry.props.has(name)) {
      console.error(
        `❌ [prop-drift] ${rel}: <${tag} ${name}> 但 ${entry.file} 的 Props 里没有 \`${name}\`` +
          `（合法项：${[...entry.props].sort().join(", ")}）` +
          ` —— 静态属性不会报错，会静默 fallthrough 到根元素`,
      );
      failed = true;
    }
  }
}

console.log(
  `Prop-drift guard: ${componentProps.size} components parsed, ` +
    `${checkedUsages} bound props checked, ${checkedBareAttrs} bare attrs checked, ` +
    `${skipped.length} components skipped (no parsable Props)`,
);
if (failed) {
  console.error(`\n❌ 存在 prop 漂移：传入的 prop 组件不认，会静默渲染成空壳。`);
  process.exit(1);
}
console.log("✅ Prop-drift guard passed");
