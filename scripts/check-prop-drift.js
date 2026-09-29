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
 * 从一段模板文本里提取 `<YdXxx ...>` 的 attribute 名。
 * 只抓「静态/绑定」两种写法：`foo` / `foo="..."` / `:foo="..."` / `v-bind:foo="..."`。
 * `v-on` / `v-if` / `v-for` 等指令不算 prop。
 */
function extractUsages(text) {
  const usages = [];
  const tagRe = /<(Yd[A-Za-z0-9]+)\b([^>]*)>/g;
  let m;
  while ((m = tagRe.exec(text))) {
    const tag = m[1];
    const attrText = m[2];
    const attrRe = /(?:^|\s)(:)?([A-Za-z_$][\w$-]*)(?==|\s|\/?$)/g;
    let a;
    while ((a = attrRe.exec(attrText))) {
      const bind = a[1] === ":";
      let name = a[2];
      if (name === "v-bind" || name.startsWith("v-")) continue;
      // kebab-case → camelCase，必须与 **Vue 自身的 `camelize` 规则完全一致**：
      //   `/-(\w)/g` 把连字符后的**任意字符**（含数字）大写。
      // ⚠️ 不能用 `/-([a-z])/g`：那样 `pricePer-1kTokens`（Vue 实际接受，
      // camelize → `pricePer1kTokens`）会被误判成漂移 —— 实测踩过这个假阳性。
      if (bind) {
        name = name.replace(/-(\w)/g, (_, c) => c.toUpperCase());
      }
      usages.push({ tag, name, bind });
    }
  }
  return usages;
}

const TARGETS = [
  ...walkFiles(join(ROOT, "docs")).filter((f) => f.endsWith(".md")),
  ...walkFiles(join(ROOT, "apps")).filter((f) => f.endsWith(".vue")),
].filter((f) => {
  // 审计/分析类报告会**引用**错误用法作为反例（如本守卫的成因说明），
  // 它们不是真实调用点，必须排除，否则守卫自己会制造假阳性。
  const rel = relative(ROOT, f).split(sep).join("/");
  return !rel.startsWith("docs/analysis/") && !rel.startsWith("docs/guide/audit");
});

let failed = false;
let checkedUsages = 0;

for (const file of TARGETS) {
  const rel = relative(ROOT, file).split(sep).join("/");
  const text = readFileSync(file, "utf8");
  for (const { tag, name, bind } of extractUsages(text)) {
    const entry = componentProps.get(tag);
    if (!entry) continue; // 未收录（解析不出或非 Yd 组件）→ 跳过
    if (BUILTIN_PROPS.has(name)) continue;
    if (!bind) continue; // 静态 attribute（如 `disabled`）常是透传，不算漂移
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

console.log(
  `Prop-drift guard: ${componentProps.size} components parsed, ` +
    `${checkedUsages} bound props checked, ${skipped.length} components skipped (no parsable Props)`,
);
if (failed) {
  console.error(`\n❌ 存在 prop 漂移：传入的 prop 组件不认，会静默渲染成空壳。`);
  process.exit(1);
}
console.log("✅ Prop-drift guard passed");
