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
const DOCS = join(ROOT, "docs", "components");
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
function typeFamily(raw) {
  let text = raw.replace(/`/g, "").trim();
  // `(item: DropdownItem)` / `(value: number)` → 取冒号后的类型体
  text = text.replace(/^\(\s*[A-Za-z_$][\w$]*\s*\??\s*:\s*/, "(").replace(/\)\s*$/, "");
  text = text
    .replace(/^\(\s*/, "")
    .replace(/\s*\)$/, "")
    .trim();
  if (/^\{/.test(text)) return "object";
  if (/\b[A-Z][A-Za-z]*(?:Item|Event|Options?|Config|Payload)\b|\bRecord<|\bMap<|\bSet</.test(text))
    return "object";
  if (/^\[/.test(text) || /\[\]\s*$/.test(text)) return "array";
  if (/^(?:string|number|boolean)\b/.test(text)) return "primitive";
  if (/\bundefined\b|\bnull\b/.test(text)) return "unknown";
  return "unknown";
}

/** Map<事件名, 类型原文> —— 只认 `(e: "name", arg: Type): void` 重载写法 */
function srcEventTypes(source) {
  const map = new Map();
  for (const m of source.matchAll(
    /\(\s*e\s*:\s*["']([^"']+)["']\s*,\s*[A-Za-z_$][\w$]*\s*\??\s*:\s*([^)]+?)\)\s*:\s*void/g,
  )) {
    if (!map.has(m[1])) map.set(m[1], m[2].trim());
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
  const text = readFileSync(join(DOCS, docFile), "utf-8");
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
    for (const [event, type] of srcEventTypes(readFileSync(target, "utf-8"))) {
      if (!srcMap.has(event)) srcMap.set(event, type);
    }
  }

  for (const [event, cell] of docMap) {
    const srcType = srcMap.get(event);
    if (!srcType) continue; // 事件名本身由 audit-emits 负责
    const docFamily = typeFamily(cell);
    const srcFamily = typeFamily(srcType);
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
