/**
 * 文档类型引用守卫 — 阻断「文档教你 import，但导出面里没有」的漂移
 *
 * 背景（审计 #2，2026-11-02）：本库有三类历史事故——
 *   ① `types.ts` 里定义的类型没从分类 `index.ts` 导出（table 的 49 个类型全中招，
 *      文档通篇以 `Column` 为核心，消费者却 `import type` 失败）；
 *   ② 定义在 `.vue` 的 `<script>` 块里、必须手工 re-export（`SuggestionItem`、
 *      `UploadFile`、`ModelMeta`/`ModelOption` —— 后两个在 docs 里明确教用户导入）；
 *   ③ 两个分类 `export *` 导出同名类型 → 根 barrel 上**静默不可用**（TS 不报错）。
 * 已有的 20 项守卫都只查 props/事件/文档结构，**没有任何一项校验「文档宣称可导入的
 * 类型确实在导出面里」** —— 这正是上述盲区。
 *
 * 检查内容：
 *   A. `docs/**` 里 `import type { X } from "yd-admin"` 引用的每个 X，
 *      必须能在 `src/index.ts` 的导出闭包里解析到。
 *   B. 反向保护：报告根入口上**同名冲突**的类型（两个来源导出同一名字），
 *      这类冲突会让类型静默消失，是 AGENTS.md 明确记录的失败模式。
 *   C. docs 里反引号标注的 PascalCase 类型名必须可解析。
 *   D. `import { X } from "yd-admin"`（运行时值导入）的每个 X 必须是真实的
 *      值导出。2026-11-22 补：`YdMessage` / `YdNotification`（真实名
 *      `Message` / `Notification`）、`createCryptoJsAdapter` / `useTabFullscreen`
 *      （源码有、barrel 没导出）在文档里被教了 4 处，而 A 只查 `import type`。
 *
 * 只读、无基线：它比对的是「源码事实」而非历史欠债，任何新增漂移都该失败。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { join, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const SRC = join(ROOT, "src");
const DOCS = join(ROOT, "docs");

/** 解析模块说明符到真实文件（兼容 TS 的 `.js` 说明符） */
function resolveSpec(fromFile, spec) {
  const base = resolve(fromFile, "..", spec);
  const stripped = base.replace(/\.(mjs|js)$/, "");
  const cands = [base, `${base}.ts`, `${base}.vue`, join(base, "index.ts")];
  if (stripped !== base) cands.push(`${stripped}.ts`, join(stripped, "index.ts"));
  for (const c of cands) {
    try {
      if (existsSync(c) && statSync(c).isFile()) return c;
    } catch {
      /* ignore */
    }
  }
  return null;
}

/**
 * 从入口出发收集导出的类型名 → 来源文件列表（用于发现同名冲突）。
 * 覆盖四种写法（均支持跨行 + 行注释）：
 *   export type { A, B as C } from "..."   /   无 from 的同文件 re-export
 *   export { type A, B } from "..."
 *   export * from "..."                     （穿透）
 *   export interface/type/enum X            （就地声明）
 */
function collectTypeExports(entry, seen = new Set(), out = new Map()) {
  if (!entry || seen.has(entry)) return out;
  seen.add(entry);
  if (entry.endsWith(".vue")) return out;
  let src;
  try {
    src = readFileSync(entry, "utf-8");
  } catch {
    return out;
  }

  const add = (name, from) => {
    const arr = out.get(name) ?? [];
    if (!arr.includes(from)) arr.push(from);
    out.set(name, arr);
  };

  /** 把 `A, B as C` 形式的说明符列表解析成导出名数组（去注释、跳过空项） */
  const parseSpecifiers = (body) =>
    body
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
      .split(",")
      .map((s) => s.replace(/\/\/.*$/, "").trim())
      .filter(Boolean)
      .map((s) => {
        const t = s.replace(/^type\s+/, "");
        const parts = t.split(/\s+as\s+/).map((x) => x.trim());
        return parts[1] ?? parts[0];
      })
      .filter((n) => n && /^[A-Za-z_$][\w$]*$/.test(n));

  // export type { ... } [from "..."]  —— from 可选
  for (const m of src.matchAll(/export\s+type\s*\{([\s\S]*?)\}\s*(?:from\s*["']([^"']+)["'])?/g)) {
    for (const n of parseSpecifiers(m[1])) add(n, entry);
  }
  // export { type A, B } from "..."
  for (const m of src.matchAll(/export\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["']/g)) {
    const body = m[1];
    if (!/\btype\s+/.test(body)) continue;
    for (const spec of body.split(",")) {
      const t = spec.replace(/\/\/.*$/, "").trim();
      if (!/^type\s+/.test(t)) continue;
      const n = t
        .replace(/^type\s+/, "")
        .split(/\s+as\s+/)
        .map((s) => s.trim())
        .pop();
      if (n && /^[A-Za-z_$][\w$]*$/.test(n)) add(n, entry);
    }
  }
  // export * from "..."
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    collectTypeExports(resolveSpec(entry, m[1]), seen, out);
  }
  // 就地声明
  for (const m of src.matchAll(/^export\s+(?:interface|type|enum)\s+([A-Za-z0-9_]+)/gm)) {
    add(m[1], entry);
  }
  return out;
}

/** 收集 docs/** 里的 `import type { X } from "yd-admin"` 引用 */
function collectDocTypeRefs(dir, out = new Map()) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === ".vitepress" || e.name === "public") continue;
      collectDocTypeRefs(p, out);
      continue;
    }
    if (!e.name.endsWith(".md")) continue;
    // CHANGELOG 归档分卷：历史段落描述的是**当时**的 API 面，不是当前承诺，排除
    if (p.replace(ROOT, "").replace(/\\/g, "/") === "/docs/changelog-archive.md") continue;
    const src = readFileSync(p, "utf-8");
    for (const m of src.matchAll(/import\s+type\s*\{([^}]+)\}\s*from\s*["']yd-admin["']/g)) {
      for (const s of m[1].split(",")) {
        const n = s.trim();
        if (!n) continue;
        const rel = p.replace(ROOT, "").replace(/\\/g, "/");
        const arr = out.get(n) ?? [];
        if (!arr.includes(rel)) arr.push(rel);
        out.set(n, arr);
      }
    }
  }
  return out;
}

// ── D 通道：运行时值导入 ─────────────────────────────────────────────
//
// 值导出面与类型导出面是两套：`collectTypeExports` 只看 `export type` /
// `interface` / `type` / `enum`，而 `export { Message }` 这种纯值导出完全不在
// 它的视野里。于是「文档教 `import { YdMessage }`、导出面只有 `Message`」这类
// 漂移能一路绿灯 —— `Yd*` 在 C 通道还被显式跳过（那里当组件名看待）。
// 本通道独立收集**可运行时导入的名字**：具名导出（去掉 `type ` 前缀项与
// `as` 别名取右侧）、`export *` 穿透；`export type {...}` 里的项不计入。

/** 从入口出发收集可运行时导入的名字（值导出） */
function collectValueExports(entry, seen = new Set(), out = new Set()) {
  if (!entry || seen.has(entry)) return out;
  seen.add(entry);
  if (entry.endsWith(".vue")) {
    // SFC 的默认导出名即组件名，由 `export { default as YdXxx }` 处登记
    return out;
  }
  let src;
  try {
    src = readFileSync(entry, "utf-8");
  } catch {
    return out;
  }

  const add = (name) => {
    if (name && /^[A-Za-z_$][\w$]*$/.test(name)) out.add(name);
  };

  /** `A, B as C` → C（跳过 `type A` 这类纯类型项） */
  const specifiers = (body) =>
    body
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/\/\/.*$/gm, "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .filter((s) => !/^type\s+/.test(s))
      .map((s) =>
        s
          .split(/\s+as\s+/)
          .map((x) => x.trim())
          .pop(),
      )
      .filter(Boolean);

  // export type { ... } —— 纯类型，整体跳过（其 from 目标仍要穿透吗？不必：
  // 那里的名字消费者只能 `import type`，A 通道已覆盖）
  // export { ... } [from "..."] —— 含 `export { default as YdXxx }`
  for (const m of src.matchAll(/export\s*\{([\s\S]*?)\}\s*(?:from\s*["']([^"']+)["'])?/g)) {
    // 排除 `export type { ... }`（matchAll 的 `export\s*\{` 不会匹配 `export type {`，
    // 但 `export { type A, B }` 会进来，specifiers 已过滤 type 前缀项）
    for (const n of specifiers(m[1])) add(n);
  }
  // export * from "..."
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    collectValueExports(resolveSpec(entry, m[1]), seen, out);
  }
  // 就地声明的值：function / const / class / enum
  for (const m of src.matchAll(
    /^export\s+(?:async\s+)?(?:function|const|let|var|class|enum)\s+([A-Za-z0-9_$]+)/gm,
  )) {
    add(m[1]);
  }
  return out;
}

/** 收集 docs/** 里的运行时（非 type）`import { X } from "yd-admin"` 引用 */
function collectDocValueRefs(dir, out = new Map()) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === ".vitepress" || e.name === "public") continue;
      collectDocValueRefs(p, out);
      continue;
    }
    if (!e.name.endsWith(".md")) continue;
    if (p.replace(ROOT, "").replace(/\\/g, "/") === "/docs/changelog-archive.md") continue;
    const src = readFileSync(p, "utf-8");
    for (const m of src.matchAll(/import\s+(?!type\s)\{([^}]+)\}\s*from\s*["']yd-admin["']/g)) {
      for (const s of m[1].split(",")) {
        const raw = s
          .trim()
          .replace(/^type\s+/, "")
          .replace(/\/\/.*$/, "")
          .trim();
        if (!raw) continue;
        const n = raw
          .split(/\s+as\s+/)
          .map((x) => x.trim())
          .pop();
        if (!n) continue;
        const rel = p.replace(ROOT, "").replace(/\\/g, "/");
        const arr = out.get(n) ?? [];
        if (!arr.includes(rel)) arr.push(rel);
        out.set(n, arr);
      }
    }
  }
  return out;
}

/**
 * 沿 re-export 链追到类型的**最终定义文件**。
 *
 * `composables/index.ts` 转发 `types/index.ts` 的 `AiChatMessage` 时，两者的
 * origin 相同 → 判定为同符号转发（合法）。只有追到不同文件才视为真冲突。
 * 追不到（如 `export type { X }` 无 from 且本文件未定义）时退回当前文件。
 */
function originOf(name, fromFile, depth = 0) {
  if (depth > 8 || !fromFile || fromFile.endsWith(".vue")) return fromFile;
  let src;
  try {
    src = readFileSync(fromFile, "utf-8");
  } catch {
    return fromFile;
  }
  // 本文件就地定义？
  if (new RegExp(`^export\\s+(?:interface|type|enum)\\s+${name}\\b`, "m").test(src)) {
    return fromFile;
  }
  // export type { ... } from "..." —— 找到导出该名字的 from 目标
  for (const m of src.matchAll(/export\s+type\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["']/g)) {
    const body = m[1]
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^\s*\/\/.*$/gm, "")
      .replace(/\/\/.*$/gm, "");
    const hit = body
      .split(",")
      .map((s) => s.trim().replace(/^type\s+/, ""))
      .map((s) => {
        const parts = s.split(/\s+as\s+/).map((x) => x.trim());
        return { local: parts[0], exported: parts[1] ?? parts[0] };
      })
      .some((p) => p.exported === name);
    if (hit) {
      const target = resolveSpec(fromFile, m[2]);
      if (target) return originOf(name, target, depth + 1);
    }
  }
  // export { type X } from "..."
  for (const m of src.matchAll(/export\s*\{([\s\S]*?)\}\s*from\s*["']([^"']+)["']/g)) {
    const hit = m[1]
      .split(",")
      .map((s) => s.trim())
      .some((s) => {
        const t = s
          .replace(/^type\s+/, "")
          .split(/\s+as\s+/)
          .map((x) => x.trim());
        return (t[1] ?? t[0]) === name;
      });
    if (hit) {
      const target = resolveSpec(fromFile, m[2]);
      if (target) return originOf(name, target, depth + 1);
    }
  }
  // export * from "..." —— 逐个尝试（可能有多处）
  for (const m of src.matchAll(/export\s*\*\s*from\s*["']([^"']+)["']/g)) {
    const target = resolveSpec(fromFile, m[1]);
    if (!target) continue;
    const o = originOf(name, target, depth + 1);
    if (
      o !== target ||
      new RegExp(`^export\\s+(?:interface|type|enum)\\s+${name}\\b`, "m").test(
        readFileSync(target, "utf-8"),
      )
    ) {
      return o;
    }
  }
  return fromFile;
}

// ── 执行 ─────────────────────────────────────────────────────────────
const rootExports = collectTypeExports(join(SRC, "index.ts"));
const rootValueExports = collectValueExports(join(SRC, "index.ts"));
const docRefs = collectDocTypeRefs(DOCS);
const docValueRefs = collectDocValueRefs(DOCS);
const valueMissing = [];
for (const [name, files] of [...docValueRefs].sort((a, b) => a[0].localeCompare(b[0]))) {
  if (!rootValueExports.has(name)) valueMissing.push({ name, files });
}

// C. 标注扫描：docs 消费面里反引号内的 PascalCase 标识符必须可解析
//
// 只扫 `import type` 会漏掉第二类宣称：文档表格的类型列、`### X 类型` 小节
// 直接把类型名写成标注（`TransferOption[]`、`AnchorItem`）。消费者照着抄
// `import type { AnchorItem } from "yd-admin"` 照样 TS2614。2026-11-22 首跑
// 抓出 15 个这类类型（anchor/stepper/timeline/breadcrumb/tree 的配置接口等）。
//
// 范围限定为**消费侧教学文档**（docs/components + docs/guide）；docs/ai、
// docs/reviews、docs/analysis 是内部机制讨论，出现在那里的标识符不承诺可导入。
// 键盘键 / Web API / TS 内建 / 错误码等非类型词走 ALLOWLIST。
const ANNOTATION_SCAN_DIRS = ["components", "guide"].map((d) => join(DOCS, d));
// `Name` 与 `Name[]` 两种标注形式（数组元素类型同样承诺可导入）
const ANNOTATION_RE = /`([A-Z][A-Za-z0-9_]{2,})(?:\[\])?`/g;
const ANNOTATION_ALLOWLIST = new Set([
  // 键盘键
  "Escape",
  "Esc",
  "Enter",
  "Tab",
  "Space",
  "Shift",
  "Ctrl",
  "Alt",
  "Meta",
  "Cmd",
  "Backspace",
  "Delete",
  "Home",
  "End",
  "PageUp",
  "PageDown",
  "Insert",
  "ArrowUp",
  "ArrowDown",
  "ArrowLeft",
  "ArrowRight",
  "Arrow", // flow-chart.md 快捷键表的裸「方向键」（不是单个键名）
  // Web / DOM / WebAudio / 媒体 API
  "AbortController",
  "AbortSignal",
  "ArrayBuffer",
  "AsyncIterable",
  "Audio",
  "AudioContext",
  "AnalyserNode",
  "Blob",
  "CSSProperties",
  "ComputedRef",
  "Date",
  "Document",
  "Element",
  "Event",
  "Fetch",
  "File",
  "HTMLElement",
  "IntersectionObserver",
  "Intl",
  "Iterable",
  "JSON",
  "Math",
  "MediaRecorder",
  "Node",
  "Number",
  "Promise",
  "ReadableStream",
  "Record",
  "Ref",
  "RegExp",
  "ResizeObserver",
  "SpeechRecognition",
  "String",
  "Symbol",
  "SVGElement",
  "Teleport",
  "URL",
  "WebSocket",
  "Window",
  "Worker",
  "NaN",
  "Infinity",
  "MaybeRefOrGetter",
  "RouteRecordRaw",
  // TS 内建工具类型 / 容器类型
  "Partial",
  "Required",
  "Readonly",
  "Pick",
  "Omit",
  "Exclude",
  "Extract",
  "NonNullable",
  "ReturnType",
  "Parameters",
  "Awaited",
  "Map",
  "Set",
  // 厂商名 / 错误码 / 其它非类型专名
  "OpenAI",
  "Anthropic",
  "Cohere",
  "Mistral",
  "Google",
  "Azure",
  "Ollama",
  "TS2345",
  "TS2353",
  "TS2551",
  "TS2741",
  "TS2769",
  "TS2614",
  "YYYY",
  "YYYYMMDD",
  "HEAD",
  // schema-form 的 `component` 字段取值（组件名字符串，不是类型）
  "Input",
  "InputNumber",
  "Textarea",
  "Select",
  "RadioGroup",
  "CheckboxGroup",
  "Switch",
  "DatePicker",
  "DateRangePicker",
  "TimePicker",
  "Cascader",
  "AutoComplete",
  "Rate",
  "Slider",
  "Upload",
  "TreeSelect",
  "ColorPicker",
  "Icon",
  "Tag",
  "Badge",
  "Avatar",
  "Card",
  "Divider",
  "Spin",
  "Progress",
  "Tooltip",
  "Popover",
  "Modal",
  "Drawer",
  "Form",
  "FormItem",
  "Table",
  "Pagination",
  "Alert",
  "Result",
  "Empty",
  "Skeleton",
  "Watermark",
  // 运行时常量（全大写蛇形，导出面里是值不是类型，`import { X }` 合法）
  "AI_CHAT_SESSION_FORMAT",
  "AI_CHAT_SESSION_TITLE_MAX",
  "AI_CHAT_SESSION_VERSION",
  "ALLOWED_ATTR",
  "ALLOWED_TAGS",
  "CHAT_STORE_SAVE_DEBOUNCE",
  "CHAT_STORE_STORAGE_KEY",
  "DIRECTION_ALLOWLIST",
  "TOKEN_LATIN_CHARS_PER_TOKEN",
  "TOKEN_OTHER_PER_CHAR",
  "SIZE_GEOMETRY",
  "COMPONENT_PREFIX",
  "CSS_PREFIX",
  "Z_INDEX",
  "METHOD_ONLY",
]);

/** 收集指定目录下 .md 文件里反引号标注的 PascalCase 标识符 */
function collectAnnotationRefs(dirs, out = new Map()) {
  for (const dir of dirs) {
    if (!existsSync(dir)) continue;
    walkAnnotations(dir, out);
  }
  return out;
}

function walkAnnotations(dir, out) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name.startsWith(".")) continue;
      walkAnnotations(p, out);
      continue;
    }
    if (!e.name.endsWith(".md")) continue;
    const src = readFileSync(p, "utf-8");
    for (const m of src.matchAll(ANNOTATION_RE)) {
      const name = m[1];
      // Yd* 是组件名（值导出），不是类型；不以 `Yd` 开头的大写词才按类型对待
      if (name.startsWith("Yd")) continue;
      if (ANNOTATION_ALLOWLIST.has(name)) continue;
      const rel = p.replace(ROOT, "").replace(/\\/g, "/");
      const arr = out.get(name) ?? [];
      if (!arr.includes(rel)) arr.push(rel);
      out.set(name, arr);
    }
  }
}

const annotationRefs = collectAnnotationRefs(ANNOTATION_SCAN_DIRS);
const annotationMissing = [];
for (const [name, files] of [...annotationRefs].sort((a, b) => a[0].localeCompare(b[0]))) {
  if (!rootExports.has(name)) annotationMissing.push({ name, files });
}

let failed = false;

// A. 文档引用必须在根导出面里
const missing = [];
for (const [name, files] of [...docRefs].sort((a, b) => a[0].localeCompare(b[0]))) {
  if (!rootExports.has(name)) missing.push({ name, files });
}
for (const { name, files } of missing) {
  console.error(
    `❌ [doc-types] 文档引用了 "yd-admin" 未导出的类型 \`${name}\` —— ${files.join(", ")}`,
  );
  console.error(
    `   修法：在定义该类型的分类 index.ts 里 \`export type { ${name} }\`（若定义在 .vue 的 <script> 块内，需从 .vue 文件 re-export）。`,
  );
  failed = true;
}

// C. 标注扫描结果 —— 与 A 同一处置：导出类型，或改掉文档里的虚构名
for (const { name, files } of annotationMissing) {
  console.error(
    `❌ [doc-types] 文档标注的类型 \`${name}\`（\`import type { ${name} } from "yd-admin"\` 会失败）—— ${files.join(", ")}`,
  );
  console.error(
    `   修法：从分类 index.ts 导出该类型；若是文档虚构的名字（源码根本没定义），改文档标注为真实类型。`,
  );
  failed = true;
}

// D. 运行时值导入必须在值导出面里
for (const { name, files } of valueMissing) {
  console.error(
    `❌ [doc-types] 文档运行时导入了 "yd-admin" 未导出的值 \`${name}\` —— ${files.join(", ")}`,
  );
  console.error(
    `   修法：从分类 index.ts 导出该名字（值导出，不是 \`export type\`）；若文档写的是虚构名，改成真实导出名。`,
  );
  failed = true;
}

// B. 反向：根入口同名冲突（多来源导出同一类型名 → 静默不可用）
//
// ⚠️ 关键区分：`composables/index.ts` 转发 `types/index.ts` 的定义是**同一符号**，
// 合法；只有「两个不同定义撞名」才是真问题。因此先追到最终定义文件再比对。
// （AGENTS.md 记录过：`TabItem` / `Breakpoint` 曾疑似冲突，实为同符号转发。）
const conflicts = [];
for (const [name, sources] of rootExports) {
  if (sources.length <= 1) continue;
  const origins = new Set(sources.map((s) => originOf(name, s)));
  if (origins.size > 1) conflicts.push({ name, origins: [...origins] });
}
for (const { name, origins } of conflicts) {
  console.error(
    `❌ [doc-types] 根入口类型名冲突：\`${name}\` 有 ${origins.length} 处**不同定义** —— ` +
      origins.map((s) => s.replace(ROOT, "").replace(/\\/g, "/")).join(" / "),
  );
  console.error(
    `   同名会让该类型在根 barrel 上静默不可用（TS 不报错）。` +
      `给较新的一方起不同名字，或改用显式列举导出。`,
  );
  failed = true;
}

console.log(
  `Doc-types guard: ${docRefs.size} doc-referenced types, ${rootExports.size} root exports, ` +
    `${missing.length} missing, ${annotationRefs.size} annotated names (${annotationMissing.length} unresolvable), ` +
    `${docValueRefs.size} value imports (${valueMissing.length} unresolvable), ` +
    `${conflicts.filter((c) => new Set(c.sources).size > 1).length} conflict(s)`,
);

if (failed) {
  console.error(`\n❌ 类型导出面与文档不一致：消费者照文档写代码会得到 TS2614 / 类型静默不可用。`);
  process.exit(1);
}
console.log("✅ Doc-types guard passed");
