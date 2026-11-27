#!/usr/bin/env node
/**
 * doc-defaults guard —— 文档属性表「默认值」列是否与源码 `withDefaults` 一致
 *
 * 背景（第一百零五轮审计，2026-11-23）：`check-prop-drift` 只比对 prop **名字**，
 * `check-prop-values` 只认字符串字面量 union 的**取值**，`check-doc-tables` 只比对
 * **列数**。整条链上没有任何一处读过「默认值」这一列。
 *
 * 实测两处同类错写，都是「源码默认空串 + 回落 i18n，文档写死中文回退值」：
 * - `table.md` 的 `loadingText` 写 `'加载中...'`，源码是 `""`，模板
 *   `loadingText || t('table.loading')` —— 英文环境实际显示 "Loading..."；
 * - `watermark.md` 的 `content` 写 `"水印"`，源码是 `""`，`props.content || t("watermark.content")`
 *   —— 英文环境实际显示 "Watermark"。
 *
 * 消费者照文档判断「英文环境也是中文默认值」会直接做错 i18n 决策。
 *
 * 规则：只比对**双方都是字面量**的项（boolean / number / 引号字符串），
 * 函数工厂 `() => X` 按其返回字面量比较。任何一侧不是字面量就跳过 ——
 * 「内置 4 色」「i18n『暂无数据』」「config.size」这类描述是合法的，
 * 宁可漏报不误报。纯事实检查，无基线。
 *
 * 用法：`node scripts/check-doc-defaults.js` / `--src-dir=<dir>` / `--docs-dir=<dir>`
 */
import { readFileSync, readdirSync } from "node:fs";
import { basename, join, relative, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
// 目录覆盖供写入型用例在隔离目录里跑：本守卫扫描整个 `src/components` 与
// `docs/components`，探针若写进真实目录，会与同时枚举同一批目录的其余守卫
// （check-registration / check-prop-drift / check-doc-tables …）读到半成品；
// 中断时探针还会**永久留在被跟踪文件里**（2026-11-25 实测同类事故）。
const srcArg = process.argv.find((a) => a.startsWith("--src-dir="));
const docsArg = process.argv.find((a) => a.startsWith("--docs-dir="));
const SRC_COMPONENTS = srcArg
  ? resolve(srcArg.slice("--src-dir=".length))
  : join(root, "src", "components");
const DOCS_COMPONENTS = docsArg
  ? resolve(docsArg.slice("--docs-dir=".length))
  : join(root, "docs", "components");

function walk(dir, filter, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      if (e.name === "node_modules" || e.name === "dist" || e.name.startsWith(".")) continue;
      walk(p, filter, out);
    } else if (filter(e.name)) {
      out.push(p);
    }
  }
  return out;
}

/** 从 open 位置的括号出发，返回匹配的闭合位置；-1 表示不匹配 */
function matchBracket(s, open) {
  const pairs = { "(": ")", "[": "]", "{": "}" };
  const stack = [];
  let inStr = null;
  for (let i = open; i < s.length; i++) {
    const c = s[i];
    const prev = s[i - 1];
    if (inStr) {
      if (c === inStr && prev !== "\\") inStr = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      inStr = c;
      continue;
    }
    if (pairs[c]) stack.push(pairs[c]);
    else if (c === ")" || c === "]" || c === "}") {
      if (stack.pop() !== c) return -1;
      if (stack.length === 0) return i;
    }
  }
  return -1;
}

/** 按顶层分隔符切分（尊重括号与字符串） */
function splitTopLevel(s, sep = ",") {
  const out = [];
  let buf = "";
  let depth = 0;
  let inStr = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const prev = s[i - 1];
    if (inStr) {
      buf += c;
      if (c === inStr && prev !== "\\") inStr = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      inStr = c;
      buf += c;
      continue;
    }
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    if (c === sep && depth === 0) {
      out.push(buf);
      buf = "";
    } else {
      buf += c;
    }
  }
  if (buf.trim()) out.push(buf);
  return out;
}

/** 提取 `withDefaults(defineProps<...>(), { ... })` 第二个参数的键值；无 withDefaults 返回 null */
function extractDefaults(src) {
  const idx = src.indexOf("withDefaults(");
  if (idx < 0) return null;
  const callOpen = idx + "withDefaults".length;
  const callClose = matchBracket(src, callOpen);
  if (callClose < 0) return null;
  const args = splitTopLevel(src.slice(callOpen + 1, callClose));
  if (args.length < 2) return {};
  const objArg = args[1].trim();
  if (!objArg.startsWith("{")) return {};
  const objEnd = matchBracket(objArg, 0);
  if (objEnd < 0) return {};
  const out = {};
  for (const raw of splitTopLevel(objArg.slice(1, objEnd))) {
    const m = raw.match(/^\s*([\w$]+)\s*:\s*([\s\S]+)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

/** 把 md 切成表格（跳过代码围栏），返回 [{ header, rows }] */
function parseTables(md) {
  const lines = md.split("\n");
  const tables = [];
  let fence = false;
  let cur = null;
  for (let i = 0; i < lines.length; i++) {
    if (/^\s*```/.test(lines[i])) {
      fence = !fence;
      continue;
    }
    if (fence) {
      cur = null;
      continue;
    }
    if (!/^\s*\|/.test(lines[i])) {
      if (cur) {
        tables.push(cur);
        cur = null;
      }
      continue;
    }
    const cells = lines[i]
      .replace(/\\\|/g, "\u0000")
      .split("|")
      .slice(1, -1)
      .map((s) => s.trim().replace(/\u0000/g, "|"));
    const isSep = cells.every((c) => /^:?-{2,}:?$/.test(c) || c === "");
    if (!cur) {
      cur = { header: cells, rows: [] };
      continue;
    }
    if (isSep) continue;
    cur.rows.push({ line: i + 1, cells });
  }
  if (cur) tables.push(cur);
  return tables;
}

const DASHES = new Set(["-", "—", "–", "－", ""]);

/** 解析字面量；非字面量返回 null（跳过） */
function asLiteral(raw) {
  if (raw == null) return null;
  let t = raw.trim();
  if (DASHES.has(t)) return null;
  t = t.replace(/^`|`$/g, "").trim();
  if (DASHES.has(t)) return null;
  if (/^(true|false)$/i.test(t)) return t.toLowerCase();
  if (/^-?\d+(\.\d+)?$/.test(t)) return String(Number(t));
  const m = t.match(/^(['"])([\s\S]*)\1$/);
  if (m) return m[2];
  return null;
}

// 组件名 → .vue 路径（首个别名优先，避免同名覆盖）
const COMPONENT_MAP = new Map();
for (const f of walk(SRC_COMPONENTS, (n) => n.endsWith(".vue"))) {
  const base = basename(f, ".vue");
  const name =
    "Yd" +
    base
      .split("-")
      .map((s) => s.charAt(0).toUpperCase() + s.slice(1))
      .join("");
  if (!COMPONENT_MAP.has(name)) COMPONENT_MAP.set(name, f);
}

const pages = walk(DOCS_COMPONENTS, (n) => n.endsWith(".md"));
const mismatches = [];
let compared = 0;
let propsTables = 0;

for (const mdPath of pages) {
  const base = basename(mdPath, ".md");
  let compFile = null;
  for (const [, f] of COMPONENT_MAP) {
    if (basename(f, ".vue") === base) {
      compFile = f;
      break;
    }
  }
  if (!compFile) continue;

  // 组件清单与文档清单都来自目录枚举，读取时文件可能已被并发的探针测试清理
  //（`maxWorkers: 3`，本守卫自己的测试也往这两个目录写临时文件）。消失即跳过。
  let compSrc;
  let mdSrc;
  try {
    compSrc = readFileSync(compFile, "utf8");
    mdSrc = readFileSync(mdPath, "utf8");
  } catch {
    continue;
  }

  const defaults = extractDefaults(compSrc);
  if (!defaults || Object.keys(defaults).length === 0) continue;

  for (const table of parseTables(mdSrc)) {
    if (table.header.length < 3) continue;
    if (!/^(属性名|属性|Prop|Props|参数|名称)$/i.test(table.header[0])) continue;
    const defCol = table.header.findIndex((c) => /^(默认值|默认|Default)$/i.test(c));
    if (defCol < 0) continue;
    propsTables++;

    for (const row of table.rows) {
      if (row.cells.length <= defCol) continue;
      const propName = row.cells[0].replace(/^`|`$/g, "").trim();
      if (!/^[A-Za-z_$][\w$]*$/.test(propName)) continue;
      if (!Object.prototype.hasOwnProperty.call(defaults, propName)) continue;

      const docLiteral = asLiteral(row.cells[defCol]);
      if (docLiteral === null) continue;

      // 函数工厂 `() => X` 按返回字面量比较
      let srcRaw = defaults[propName];
      const factory = srcRaw.match(/^\(\s*\)\s*=>\s*([\s\S]+)$/);
      if (factory) srcRaw = factory[1];
      const srcLiteral = asLiteral(srcRaw);
      if (srcLiteral === null) continue;

      compared++;
      if (docLiteral !== srcLiteral) {
        mismatches.push({
          file: relative(root, mdPath).replace(/\\/g, "/"),
          line: row.line,
          prop: propName,
          doc: row.cells[defCol],
          src: defaults[propName],
        });
      }
    }
  }
}

if (mismatches.length > 0) {
  console.error(
    `\n❌ [doc-defaults] ${mismatches.length} 处文档默认值与源码 withDefaults 不一致：\n`,
  );
  for (const m of mismatches) {
    console.error(`   ${m.file}:${m.line}  ${m.prop}`);
    console.error(`      文档写的: ${m.doc}`);
    console.error(`      源码实际: ${m.src}\n`);
  }
  console.error(
    "默认值列只比**字面量**（boolean / number / 引号字符串）。若源码是有意留空再回落 i18n，" +
      "文档应写 `''`（回落 i18n）并把实际文案写进说明列 —— 写死中文回退值会让英文环境消费者判断错。",
  );
  process.exit(1);
}

console.log(
  `✅ Doc-defaults guard passed（${pages.length} 页 / ${propsTables} 张属性表 / ${compared} 个字面量默认值全部一致）`,
);
