/**
 * 事件载荷形状守卫 — CI 阻断脚本
 *
 * 背景（2026-11-23 第二十轮审计实证）：
 *   `audit-emits.mjs` 只比对**事件名**（文档有 / 组件声明 / 真的 emit），
 *   从来不比对事件表「参数」列的**类型**。实测 `dropdown.md` 把 `select` 写成
 *   `(key: string)`，而源码是 `(e: "select", item: DropdownItem)` ——
 *   消费者照文档写 `@select="(key) => loadByKey(key)"` 会拿到对象，
 *   `loadByKey` 静默收到 `[object Object]`。运行时无报错，类型检查也看不见
 *   （文档不是代码）。同页的 playground 用法反而是对的，说明缺陷只在文档侧。
 *
 * ⚠️ 只比对**类型族**（object / array / primitive），不比对参数名，也不比对完整类型：
 *   - 参数名对消费者无影响（回调形参名由调用方自己定），`collapse.md` 写 `keys`、
 *     源码写 `value`，两者都是 `string[]`，不是缺陷 —— 24 处「参数名不一致」里
 *     23 处属此类，只有 dropdown 的形状是真错。
 *   - 完整类型比对会被 `unknown` / 类型别名差异淹没，噪声远大于收益。
 *   实测（2026-11-23）135 个可判定的事件**全部**形状一致，0 误报，可零基线落地。
 *
 * 解析口径与 `audit-emits.mjs` 同源：
 *   - 事件表标题正则、只扫章节内表格、跳过表头/分隔行、事件名必须是标识符
 *     （含 `update:xxx` 形式）；`update:modelValue` 参与比对（`v-model` 的类型同样是契约）。
 *   - 目标组件：优先按页内 import 解析；无效则回落到同名源文件
 *     （`loading-bar.md` 只 import 了触发按钮，真正被描述的组件没 import）。
 *   - 源码侧只认**函数重载签名** `(e: "name", arg: Type): void`
 *     —— 本库统一直用该写法（对象字面量写法实测 0 处，出现时需扩写）。
 *   - 任一侧判定为 unknown 时**跳过**（不猜、不误报）。
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { join, resolve, basename, relative } from "path";

const ROOT = resolve(import.meta.dirname, "..");
// `--docs-dir=<dir>`：守卫测试要往被扫描的文档里写探针，直接改真实 `docs/` 会与
// 并发工作的其余守卫（`check-doc-slots-methods` / `check-doc-defaults` …）互相踩，
// 且中断时探针会**永久留在被跟踪文件里**（2026-11-25 实测：`upload.md` 的
// `progress` 参数列残留成 `(file: string, percent: number)`，全量测试因此单红）。
const docsArg = process.argv.find((a) => a.startsWith("--docs-dir="));
const DOCS = docsArg
  ? resolve(docsArg.slice("--docs-dir=".length))
  : join(ROOT, "docs", "components");
const COMP = join(ROOT, "src", "components");

function walk(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

const EVENT_HEADING_RE = /^#{2,4}\s*(?:[\w一-龥]+\s+)?事件$/;

/** Map<事件名, 参数列原文> —— 同一页可有多张事件表（checkbox / radio） */
function docEventParams(text) {
  const lines = text.split("\n");
  const map = new Map();
  for (let h = 0; h < lines.length; h++) {
    if (!EVENT_HEADING_RE.test(lines[h].trim())) continue;
    const level = (lines[h].trim().match(/^#+/) ?? ["##"])[0].length;
    let sawTable = false;
    let paramCol = -1;
    for (let i = h + 1; i < lines.length; i++) {
      const trimmed = lines[i].trim();
      const heading = trimmed.match(/^(#+)\s/);
      if (heading && heading[1].length <= level) break;
      if (!trimmed.startsWith("|")) {
        if (trimmed === "") continue;
        if (sawTable) break;
        continue;
      }
      if (/^\|[\s:|-]+$/.test(trimmed)) continue;
      const cells = trimmed.split("|").map((s) => s.trim());
      const name = (cells[1] ?? "").replace(/`/g, "");
      if (name === "事件名" || /^-+$/.test(name)) {
        paramCol = cells.findIndex((c) => /参数|payload|回调/.test(c));
        continue;
      }
      if (!/^[A-Za-z_$][\w$:-]*$/.test(name)) continue;
      sawTable = true;
      if (paramCol > 0 && cells[paramCol]) map.set(name, cells[paramCol]);
    }
  }
  return map;
}

/**
 * 类型族判定。三种族足够覆盖「说 string 实际给对象」这类真缺陷；
 * 判不出的一律 unknown ⇒ 调用方跳过，宁可漏报不误报。
 */
/** 文档「参数」列是否显式声明「无参数」 */
function docDeclaresNoParam(raw) {
  return /^(-|—|无|（空）|\(\)|\(\s*\))$/.test(raw.replace(/`/g, "").trim());
}

/**
 * 顶层逗号切分。多参数签名（`file: UploadFile, percent: number`）必须先拆开再判定 ——
 * 整个串喂给 `typeFamily` 时，前缀不是 `{`/`[`/小写标量，后缀正则也要求类型名紧贴
 * `Item|Event|…`，于是 25 个**最复杂的核心事件**（`table.edit` / `tree.node-drop` /
 * `upload.progress`）长期被判 unknown 而从不比对。实测拆分后可比对事件 139 → 147，
 * 且仓库现状 0 处不一致。
 */
function splitParams(text) {
  const out = [];
  let depth = 0;
  let cur = "";
  for (const ch of text) {
    if ("{[<(".includes(ch)) depth++;
    else if ("}])>".includes(ch)) depth--;
    if (ch === "," && depth === 0) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((p) => p.trim()).filter(Boolean);
}

/** 从单个参数取类型体：`file: UploadFile` → `UploadFile`；无冒号则原样 */
function paramType(param) {
  const m = param.match(/^[A-Za-z_$][\w$]*\s*\??\s*:\s*([\s\S]+)$/);
  return (m ? m[1] : param).trim();
}

function typeFamily(raw) {
  let text = raw.replace(/`/g, "").trim();
  // 取首个参数的类型（多参数时其余参数不参与首族判定）
  text = text
    .replace(/^\(\s*/, "")
    .replace(/\s*\)$/, "")
    .trim();
  const first = splitParams(text)[0];
  if (first !== undefined) text = paramType(first);
  text = text
    .replace(/^\(\s*/, "")
    .replace(/\s*\)$/, "")
    .trim();
  if (/^\{/.test(text)) return "object";
  // ⚠️ `Event` 本身必须单列：后缀式 `[A-Z][A-Za-z]*(?:Item|Event|…)` 要求 `Event` 前
  // 至少还有一个字母，裸 `Event` 因此被判 unknown —— `image.load` / `image.error`
  // 的文档写「-」、源码传 `Event` 这条真实缺陷曾因此被完全跳过。
  if (/^(?:Event|Element|HTMLElement|FocusEvent|KeyboardEvent|TouchEvent)$/.test(text))
    return "object";
  if (/\b[A-Z][A-Za-z]*(?:Item|Event|Options?|Config|Payload)\b|\bRecord<|\bMap<|\bSet</.test(text))
    return "object";
  // 自定义类型名（`UploadFile` / `TableRow` / `TreeNodeType`）没有可穷举的后缀表，
  // 首字母大写即按 object 族处理；字符串字面量 union（`"first" | "second"`）是 primitive
  if (/^[A-Z][A-Za-z0-9_$]*$/.test(text)) return "object";
  if (/^["']/.test(text)) return "primitive";
  if (/^\[/.test(text) || /\[\]\s*$/.test(text)) return "array";
  if (/^(?:string|number|boolean)\b/.test(text)) return "primitive";
  if (/\bundefined\b|\bnull\b/.test(text)) return "unknown";
  return "unknown";
}

/** Map<事件名, 类型原文 | null> —— 认 `(e: "name", arg: Type): void` 与零参 `(e: "name"): void`
 *
 * ⚠️ 零参签名必须入表（值记 `null`）。此前完全跳过，导致「文档写有参、源码零参」
 * 这条反向通道**没有任何检查**：`srcEventTypes` 返回空 ⇒ `if (!srcType) continue`
 * 把事件当作「源码没声明」，而事件名的存在性由 `audit-emits` 负责，于是静默放过。
 */
function srcEventTypes(source) {
  const map = new Map();
  for (const m of source.matchAll(
    /\(\s*e\s*:\s*["']([^"']+)["']\s*(?:,\s*[A-Za-z_$][\w$]*\s*\??\s*:\s*([^)]+?))?\)\s*:\s*void/g,
  )) {
    if (!map.has(m[1])) map.set(m[1], m[2] === undefined ? null : m[2].trim());
  }
  return map;
}

const compFiles = walk(COMP).filter(
  (f) => f.endsWith(".vue") || (f.endsWith(".ts") && !f.endsWith(".d.ts")),
);
const byBase = new Map();
for (const file of compFiles) {
  const base = basename(file).replace(/\.(vue|ts)$/, "");
  if (!byBase.has(base)) byBase.set(base, []);
  byBase.get(base).push(file);
}

const mismatches = [];
let compared = 0;

for (const docFile of readdirSync(DOCS).filter((f) => f.endsWith(".md"))) {
  const page = basename(docFile, ".md");
  // 目录枚举与读取之间存在窗口：守卫测试会往 docs/ 写临时探针文档再删掉，
  // 并发运行时（`maxWorkers: 3`）可能正好在这个窗口里被清走。
  let text;
  try {
    text = readFileSync(join(DOCS, docFile), "utf-8");
  } catch {
    continue;
  }
  const docMap = docEventParams(text);
  if (!docMap.size) continue;

  const imported = [];
  for (const ref of [...text.matchAll(/(?:\.\.\/)+src\/components\/[^\s'"`)]+\.(?:vue|ts)/g)].map(
    (m) => m[0],
  )) {
    const abs = resolve(DOCS, ref);
    if (existsSync(abs)) imported.push(abs);
  }
  const importedSameName = imported.filter((f) => basename(f).replace(/\.(vue|ts)$/, "") === page);
  const targets = importedSameName.length ? importedSameName : (byBase.get(page) ?? []);
  if (!targets.length) continue;

  const srcMap = new Map();
  for (const target of targets) {
    let srcText;
    try {
      srcText = readFileSync(target, "utf-8");
    } catch {
      continue;
    }
    for (const [event, type] of srcEventTypes(srcText)) {
      if (!srcMap.has(event)) srcMap.set(event, type);
    }
  }

  for (const [event, cell] of docMap) {
    const srcType = srcMap.get(event);
    if (srcType === undefined) continue; // 事件名本身由 audit-emits 负责
    const docNoParam = docDeclaresNoParam(cell);

    // 源码零参：文档只要声明了具体载荷形状就是错的
    if (srcType === null) {
      if (!docNoParam && typeFamily(cell) !== "unknown") {
        compared++;
        mismatches.push({
          page: docFile,
          event,
          docFamily: typeFamily(cell),
          srcFamily: "none",
          doc: cell.slice(0, 80),
          src: "（零参签名）",
          target: relative(ROOT, targets[0]).split("\\").join("/"),
        });
      }
      continue;
    }

    const docFamily = typeFamily(cell);
    const srcFamily = typeFamily(srcType);
    // 文档写「无参数」而源码确实带载荷：消费者照文档写回调拿不到载荷
    if (docNoParam && srcFamily !== "unknown") {
      compared++;
      mismatches.push({
        page: docFile,
        event,
        docFamily: "none",
        srcFamily,
        doc: cell.slice(0, 80),
        src: srcType.slice(0, 80),
        target: relative(ROOT, targets[0]).split("\\").join("/"),
      });
      continue;
    }
    if (docFamily === "unknown" || srcFamily === "unknown") continue;
    compared++;
    if (docFamily !== srcFamily) {
      mismatches.push({
        page: docFile,
        event,
        docFamily,
        srcFamily,
        doc: cell.slice(0, 80),
        src: srcType.slice(0, 80),
        target: relative(ROOT, targets[0]).split("\\").join("/"),
      });
    }
  }
}

if (mismatches.length) {
  console.error(
    `\n❌ [doc-event-payload] ${mismatches.length} 个事件的文档载荷类型与源码不符` +
      `（消费者照文档写回调会拿到错误类型）：`,
  );
  for (const m of mismatches) {
    console.error(
      `   • ${m.page}  ${m.event}：文档=${m.docFamily} / 源码=${m.srcFamily}  （${m.target}）`,
    );
    console.error(`     文档「参数」列：${m.doc}`);
    console.error(`     源码签名类型：${m.src}`);
  }
  console.error(`→ 修正文档的事件表「参数」列，使其与源码 emit 签名一致。`);
  process.exit(1);
}

console.log(
  `Doc event payload guard: ${compared} 个事件载荷类型族比对，0 处不一致（unknown 类型已跳过）`,
);
console.log("✅ Doc event payload guard passed");
