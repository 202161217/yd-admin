#!/usr/bin/env node
/**
 * check-form-disabled.js —— 表单控件的 `disabled` 继承守卫。
 *
 * `docs/components/form.md` 承诺 `<YdForm disabled>` 会「全局禁用所有子输入组件」。
 * 实现方式是 `form.vue` 通过 `provide(YD_FORM_KEY, ...)` 下发，控件自己注入后合并。
 *
 * 这个契约只能靠控件**主动**接入，编译器不会提醒 —— 第五十四轮就发现 5 个控件
 * 声明了 `disabled` prop 却直接读 `props.disabled`，在表单内完全不响应全局禁用
 * （date-range-picker / input-tag / segmented / upload / voice-input）。
 *
 * 判定规则：
 *   1. 组件声明了 `disabled` prop（`disabled?: boolean` 或 withDefaults 默认值）
 *   2. 且它是**表单控件**（有 `modelValue` prop，或注入 `YD_FORM_ITEM_KEY`，
 *      或读取 `formContext` / `YD_FORM_KEY`）
 *   3. 那么它必须出现 `formContext?.disabled` 或 `formContext.disabled` 或
 *      `YD_FORM_KEY` 的注入 —— 否则失败
 *
 * 豁免（写在 ALLOWLIST 并给理由）：确实不该继承全局禁用的组件。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const COMPONENTS_DIR = path.join(ROOT, "src", "components");

const ALLOWLIST = new Map([
  // 表单容器自身：它**提供** disabled，不消费
  ["src/components/form/form/form.vue", "表单容器，provide 而非 consume"],
  ["src/components/form/schema-form/schema-form.vue", "表单容器，透传给内层 YdForm"],
  // 非表单值控件：modelValue 是展开态 / 布局比例，不是字段值
  ["src/components/data-display/collapse/collapse.vue", "折叠面板：modelValue 是展开的 key 列表"],
  ["src/components/layout/split/split.vue", "分割布局：modelValue 是面板尺寸"],
  // 只借 formContext 取 size，不承载表单值
  ["src/components/base/button/button.vue", "按钮：不承载值，size 继承即可"],
  ["src/components/base/suggestion/suggestion.vue", "建议列表：不承载表单值，size 继承即可"],
  // 间接继承：disabled 透传给内层 YdInput，由其注入 formContext
  [
    "src/components/base/auto-complete/auto-complete.vue",
    "渲染内层 YdInput，由它读取表单 disabled",
  ],
]);

function walk(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else if (entry.name.endsWith(".vue")) out.push(full);
  }
  return out;
}

/** 剥离注释，避免注释里的 `disabled?: boolean` 造成误判 */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/[^\n]*/g, "$1");
}

function analyse(file) {
  const raw = fs.readFileSync(file, "utf8");
  const src = stripComments(raw);
  const scriptMatch = src.match(/<script[^>]*>([\s\S]*?)<\/script>/);
  const script = scriptMatch ? scriptMatch[1] : "";

  const declaresDisabled =
    /\bdisabled\?\s*:\s*boolean\b/.test(script) ||
    /\bdisabled\s*:\s*(false|undefined)\s*,/.test(script);
  if (!declaresDisabled) return null;

  const isFormControl =
    /\bmodelValue\?\s*:/.test(script) ||
    /YD_FORM_ITEM_KEY/.test(script) ||
    /formContext\?\./.test(script) ||
    /inject<FormContext/.test(script);
  if (!isFormControl) return null;

  const inherits =
    /formContext\?\.\s*disabled/.test(script) || /formContext\.disabled/.test(script);
  return { inherits };
}

function main() {
  const files = walk(COMPONENTS_DIR);
  const failures = [];
  let checked = 0;

  for (const file of files) {
    const rel = path.relative(ROOT, file).replace(/\\/g, "/");
    const result = analyse(file);
    if (!result) continue;
    if (ALLOWLIST.has(rel)) continue;
    checked++;
    if (!result.inherits) failures.push(rel);
  }

  console.log(
    `Form-disabled guard: ${checked} 个表单控件（声明 disabled + modelValue/FormItem 关联）`,
  );

  if (failures.length > 0) {
    console.error(`\n❌ ${failures.length} 个表单控件不继承 <YdForm disabled>：`);
    for (const f of failures) console.error(`   • ${f}`);
    console.error(
      "\n修复：注入 YD_FORM_KEY 并改为 isDisabled = props.disabled || formContext?.disabled?.value。",
    );
    console.error("若确属不继承的例外，在 ALLOWLIST 中登记并写明理由。\n");
    process.exit(1);
  }

  console.log("✅ Form-disabled guard passed（全部表单控件均继承全局禁用）");
}

main();
