/**
 * 组合式函数文档「返回值 / 选项」守卫 — CI 阻断脚本
 *
 * 与 `check-doc-slots-methods.js`（组件的插槽/方法）同构，补上**组合式函数**这一面：
 *
 *   - **幻影返回值**：文档「## 返回值」表里列了 `pagination`，而 `useCrudPage()`
 *     返回的对象里根本没有这个键 ⇒ 消费者 `const { pagination } = useCrudPage(...)`
 *     拿到 `undefined`，后续 `.value` 直接 `TypeError`。
 *   - **幻影选项**：文档「## 选项」表里列了 `trigger`，而 `UseDropdownOptions` 里
 *     没有 ⇒ 传了静默无效果（多余键不报错）。
 *
 * 为什么其余门禁都看不见：
 *   - `vue-tsc` 不编译 `docs/**`（尤其 `<script setup>` 之外的纯 markdown 代码块）；
 *   - `check-doc-types` 只比对**类型名字**能否从根入口解析，`pagination` 是字段名不是类型；
 *   - `check-doc-slots-methods` 只扫 `.vue` 的 `defineExpose`，组合式函数不在其面内。
 *
 * 实测（2026-11-24 第一百二十五轮）：`use-overlay.md` 整页的 5 个返回值与 6 个选项
 * 全部不存在（真实签名是 4 个位置参数 + `maskClosable`/`escapeClosable`）；
 * `use-crud-page.md` 的 `pagination`/`create`/`update`/`remove` 与 `defaultQuery`/
 * `pagination` 选项不存在；`use-dropdown.md` 的 `triggerRef`/`overlayRef` 与
 * 4 个选项不存在且 `targetRef` 实为必填；`use-form-validate.md` 的无参调用示例
 * 在真实签名（要求 `rules` + `model`）下直接报错。
 *
 * 判定口径（宁可漏报不可误报）：
 *   - 目标页：`docs/components/use-*.md`，且页面里有 `## 返回值` 或 `## 选项` 表；
 *   - 组件侧：`src/composables/<kebab>.ts` 里 `export function <camel>(...)` 的
 *     `return { ... }` 字面量键；`export interface <Camel>Return { ... }` 的字段；
 *     `export interface <Camel>Options { ... }` 的字段；
 *   - 解析不出（返回变量、`Object.assign`、接口来自 import）⇒ **整页跳过并计数上报**，
 *     绝不静默当成通过；
 *   - 表头必须匹配（`返回`/`属性`/`字段`/`name` 等），否则该表不参与比对。
 *
 * 用法：
 *   node scripts/check-composable-docs.js              # 阻断检查
 *   node scripts/check-composable-docs.js --report     # 打印明细
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { join, resolve, basename } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const DOCS = join(ROOT, "docs", "components");
const COMPOSABLES = join(ROOT, "src", "composables");
const REPORT_ONLY = process.argv.includes("--report");

/** `useFoo` → `use-foo`；`useCrudPage` → `use-crud-page` */
function toKebab(name) {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}

/** 剥掉 TS 注释，避免 JSDoc 里的示例干扰解析。 */
function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

/**
 * 取某标题下第一张连续表格的首列标识符（与 `check-doc-slots-methods` 同一套规则）。
 * @param {string} text
 * @param {RegExp} headingRe
 * @param {RegExp} headerRe 判定首行是不是我们要的表头
 */
function firstTableFirstColumn(text, headingRe, headerRe) {
  const lines = text.split("\n");
  const names = [];
  for (let h = 0; h < lines.length; h++) {
    if (!headingRe.test(lines[h].trim())) continue;
    let sawHeader = false;
    let sawTable = false;
    for (let i = h + 1; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      if (/^#{2,4}\s/.test(trimmed)) break;
      if (!trimmed.startsWith("|")) {
        if (trimmed === "") continue;
        if (sawTable) break;
        continue;
      }
      const cells = trimmed.split("|").map((s) => s.trim());
      const cell = (cells[1] ?? "").replace(/`/g, "");
      if (!cell || /^:+?-+:?$/.test(cell)) continue;
      if (!sawHeader) {
        if (!headerRe.test(cell)) break;
        sawHeader = true;
        sawTable = true;
        continue;
      }
      if (!/^[A-Za-z_$][\w$]*$/.test(cell)) continue;
      names.push(cell);
    }
  }
  return names;
}

const RETURN_HEADING = /^#{2,4}\s*(?:返回值|返回值说明|暴露|返回值与类型)$/;
const OPTIONS_HEADING = /^#{2,4}\s*(?:选项|配置项|参数|Options)$/;
const RETURN_HEADER = /^(?:返回|属性|字段|名称|name|返回值|property)$/i;
const OPTIONS_HEADER = /^(?:选项|参数|配置项|名称|name|option|property)$/i;

/**
 * 解析 `export function <camel>(...)` 的 `return { ... }` 字面量键。
 *
 * ⚠️ 只认**同一函数体内的直接 return 字面量**。以下形态一律返回 null（跳过比对）：
 *   - `return result` / `return { ...base, x }`（展开键静态不可知）；
 *   - 多分支 return（`if (...) return a`）—— 需要类型系统才能求并集。
 * 宁可漏报，不可误报：把真实存在的键判成幻影会让人去改对的代码。
 */
function returnedKeys(src, fnName) {
  const clean = stripComments(src);
  const at = clean.indexOf(`export function ${fnName}`);
  if (at === -1) return null;
  // 函数体起点：参数列表后的第一个 `{`
  let i = clean.indexOf("(", at);
  if (i === -1) return null;
  let depth = 0;
  for (; i < clean.length; i++) {
    if (clean[i] === "(") depth++;
    else if (clean[i] === ")") {
      depth--;
      if (depth === 0) break;
    }
  }
  let j = clean.indexOf("{", i);
  if (j === -1) return null;
  // 找到函数体终点
  let braceDepth = 0;
  let end = -1;
  for (let k = j; k < clean.length; k++) {
    if (clean[k] === "{") braceDepth++;
    else if (clean[k] === "}") {
      braceDepth--;
      if (braceDepth === 0) {
        end = k;
        break;
      }
    }
  }
  if (end === -1) return null;
  const body = clean.slice(j + 1, end);

  // 收集所有 `return {` 出现位置；超过一处 ⇒ 多分支，跳过
  const returnOffsets = [];
  const re = /\breturn\s*\{/g;
  let m;
  while ((m = re.exec(body))) returnOffsets.push(m.index);
  if (returnOffsets.length !== 1) return null;

  const start = body.indexOf("{", returnOffsets[0]);
  let d = 0;
  let closePos = -1;
  for (let k = start; k < body.length; k++) {
    if (body[k] === "{") d++;
    else if (body[k] === "}") {
      d--;
      if (d === 0) {
        closePos = k;
        break;
      }
    }
  }
  if (closePos === -1) return null;
  const literal = body.slice(start + 1, closePos);

  // 顶层按逗号切（括号/花括号/方括号/尖括号内不切）
  const entries = [];
  let cur = "";
  let nest = 0;
  for (const ch of literal) {
    if (ch === "{" || ch === "(" || ch === "[" || ch === "<") nest++;
    else if (ch === "}" || ch === ")" || ch === "]" || ch === ">") nest--;
    if (ch === "," && nest === 0) {
      entries.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) entries.push(cur);

  const keys = new Set();
  for (const raw of entries.map((s) => s.trim()).filter(Boolean)) {
    if (raw.startsWith("...")) return null; // 展开 ⇒ 静态不可知
    const named = raw.match(/^([A-Za-z_$][\w$]*)\s*:/);
    if (named) {
      keys.add(named[1]);
      continue;
    }
    const shorthand = raw.match(/^([A-Za-z_$][\w$]*)$/);
    if (shorthand) keys.add(shorthand[1]);
  }
  return keys.size ? keys : null;
}

/** 解析 `export interface <Name> { ... }` 的字段名（顶层）。 */
function interfaceFields(src, ifaceName) {
  const clean = stripComments(src);
  const at = clean.indexOf(`export interface ${ifaceName}`);
  if (at === -1) return null;
  const start = clean.indexOf("{", at);
  if (start === -1) return null;
  let d = 0;
  let end = -1;
  for (let k = start; k < clean.length; k++) {
    if (clean[k] === "{") d++;
    else if (clean[k] === "}") {
      d--;
      if (d === 0) {
        end = k;
        break;
      }
    }
  }
  if (end === -1) return null;
  const body = clean.slice(start + 1, end);
  const fields = new Set();
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("[") || line.startsWith("readonly [")) continue;
    const fm = line.match(/^(?:readonly\s+)?([A-Za-z_$][\w$]*)\s*\??\s*:/);
    if (fm) fields.add(fm[1]);
  }
  return fields.size ? fields : null;
}

/**
 * 解析返回类型用**内联字面量**声明的函数：
 * `export function useFoo(...): { a: T; b: U } {` —— `useFormValidate` 就是这种写法。
 * 取内联对象类型的字段名；解析不出返回 null。
 */
function inlineReturnFields(src, fnName) {
  const clean = stripComments(src);
  const at = clean.indexOf(`export function ${fnName}`);
  if (at === -1) return null;
  // 参数列表结束处
  let i = clean.indexOf("(", at);
  if (i === -1) return null;
  let depth = 0;
  for (; i < clean.length; i++) {
    if (clean[i] === "(") depth++;
    else if (clean[i] === ")") {
      depth--;
      if (depth === 0) break;
    }
  }
  // 冒号后紧跟 `{`（跳过空白）
  let k = i + 1;
  while (k < clean.length && /\s/.test(clean[k])) k++;
  if (clean[k] !== ":") return null;
  k++;
  while (k < clean.length && /\s/.test(clean[k])) k++;
  if (clean[k] !== "{") return null;

  let d = 0;
  let end = -1;
  for (let p = k; p < clean.length; p++) {
    if (clean[p] === "{") d++;
    else if (clean[p] === "}") {
      d--;
      if (d === 0) {
        end = p;
        break;
      }
    }
  }
  if (end === -1) return null;
  const body = clean.slice(k + 1, end);
  const fields = new Set();
  for (const raw of body.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const fm = line.match(/^(?:readonly\s+)?([A-Za-z_$][\w$]*)\s*\??\s*:/);
    if (fm) fields.add(fm[1]);
  }
  return fields.size ? fields : null;
}

/**
 * 取 `export function <camel>(...)` 的**位置参数名**（顶层逗号切分，去掉默认值与类型标注）。
 *
 * 有些组合式函数不用 Options 对象，直接收位置参数（`useFormValidate(rules, model)`）——
 * 这类页面的「## 选项」表列的就是参数名，只认 `Use<Camel>Options` 接口会把整页跳过，
 * 于是表里写错参数名也永远没人发现（「跳过与查过没问题长得一模一样」）。
 * 解析不出（无该函数 / 参数为空）返回 null。
 */
function positionalParamNames(src, fnName) {
  const clean = stripComments(src);
  const at = clean.indexOf(`export function ${fnName}`);
  if (at === -1) return null;
  const open = clean.indexOf("(", at);
  if (open === -1) return null;
  let depth = 0;
  let close = -1;
  for (let i = open; i < clean.length; i++) {
    if (clean[i] === "(") depth++;
    else if (clean[i] === ")") {
      depth--;
      if (depth === 0) {
        close = i;
        break;
      }
    }
  }
  if (close === -1) return null;
  const raw = clean.slice(open + 1, close).trim();
  if (!raw) return null;

  // 顶层按逗号切；`{ a, b }` 这类解构参数整体算一个，其字段名单独收集
  const parts = [];
  let cur = "";
  let nest = 0;
  for (const ch of raw) {
    if ("({[<".includes(ch)) nest++;
    else if (")}]>".includes(ch)) nest--;
    if (ch === "," && nest === 0) {
      parts.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  if (cur.trim()) parts.push(cur);

  const names = new Set();
  for (const part of parts) {
    const seg = part.trim();
    if (!seg) continue;
    // 解构参数：`{ maskClosable, escapeClosable }: Opts`
    if (seg.startsWith("{")) {
      const body = seg.slice(1, seg.indexOf("}"));
      for (const piece of body.split(",")) {
        const n = piece
          .split(/[:=]/)[0]
          .trim()
          .replace(/^\.\.\./, "");
        if (/^[A-Za-z_$][\w$]*$/.test(n)) names.add(n);
      }
      continue;
    }
    // 普通参数：`rules: Ref<FormRules> | FormRules = default` → 取 `:`
    // 之前的标识符。⚠️ 不能先按 `=` 切：默认值里可能有 `=>`。
    const m = seg.match(/^([A-Za-z_$][\w$]*)\s*[?:]/) || seg.match(/^([A-Za-z_$][\w$]*)$/);
    if (m) names.add(m[1]);
  }
  return names.size ? names : null;
}

const report = [];
const skipped = [];
let checked = 0;
let violations = 0;

for (const file of readdirSync(DOCS)) {
  if (!file.startsWith("use-") || !file.endsWith(".md")) continue;
  const page = basename(file, ".md"); // use-crud-page
  const camel = page.replace(/-([a-z])/g, (_, c) => c.toUpperCase()); // useCrudPage
  const srcPath = join(COMPOSABLES, `${page}.ts`);
  if (!existsSync(srcPath)) {
    skipped.push(`${page}（源文件缺失）`);
    continue;
  }
  const src = readFileSync(srcPath, "utf8");
  const text = readFileSync(join(DOCS, file), "utf8");

  // ---- 返回值 ----
  const docReturns = firstTableFirstColumn(text, RETURN_HEADING, RETURN_HEADER);
  if (docReturns.length) {
    const real = returnedKeys(src, camel);
    const iface = interfaceFields(src, `${camel[0].toUpperCase()}${camel.slice(1)}Return`);
    const inline = inlineReturnFields(src, camel);
    const universe = real ?? iface ?? inline;
    if (!universe) {
      skipped.push(`${page} 返回值（解析不出返回对象）`);
    } else {
      checked++;
      const phantom = docReturns.filter((k) => !universe.has(k));
      if (phantom.length) {
        violations += phantom.length;
        report.push({
          file,
          kind: "幻影返回值",
          names: phantom,
          real: [...universe].join(", "),
        });
      }
    }
  }

  // ---- 选项 ----
  const docOptions = firstTableFirstColumn(text, OPTIONS_HEADING, OPTIONS_HEADER);
  if (docOptions.length) {
    // 优先 Options 接口；没有则回落位置参数名（文档的「## 选项」表在位置参数式
    // 组合式函数里记的就是参数名）。两路都解析不出才跳过并计数上报。
    const iface =
      interfaceFields(src, `${camel[0].toUpperCase()}${camel.slice(1)}Options`) ??
      positionalParamNames(src, camel);
    if (!iface) {
      skipped.push(`${page} 选项（解析不出 Options 接口与位置参数）`);
    } else {
      checked++;
      const phantom = docOptions.filter((k) => !iface.has(k));
      if (phantom.length) {
        violations += phantom.length;
        report.push({
          file,
          kind: "幻影选项",
          names: phantom,
          real: [...iface].join(", "),
        });
      }
    }
  }
}

if (report.length) {
  console.error(
    "❌ [composable-docs] 文档列出的名字在实现里不存在（消费者照抄会拿到 undefined）：\n",
  );
  for (const r of report) {
    console.error(`   • docs/components/${r.file}  ${r.kind}: ${r.names.join(", ")}`);
    console.error(`     实现侧实际有: ${r.real}`);
  }
  console.error(`\n   修法：改文档以匹配实现，或补实现（补实现前先确认它确实是设计的一部分）。`);
  if (!REPORT_ONLY) process.exit(1);
}

console.log(
  `${violations ? "❌" : "✅"} Composable-docs guard ${violations ? "FAILED" : "passed"}（${checked} 张表比对，${violations} 处幻影，跳过 ${skipped.length} 页）`,
);
if (skipped.length) {
  console.log(`   跳过明细（解析不出实现侧，未参与比对）：${skipped.join(" · ")}`);
}
