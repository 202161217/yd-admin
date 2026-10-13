/**
 * 一次性探针：文档配置键 vs 类型声明（第五类静默缺陷：文档承诺了但类型里没有）。
 *
 * ⚠️ 先自证（含已知正确样本），再出结论 —— 假阳性比漏报更危险。
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DOC = readFileSync(resolve(ROOT, "docs/components/table.md"), "utf8");
const TYPE_FILES = [
  "src/components/data-display/table/types.ts",
  "src/components/types.ts",
  // ⚠️ 表级 prop 声明在 table.vue 的 `interface Props` 里，不在 types.ts —— 必须一起扫，
  //    否则 dataSource / sortConfig 这类会被误报成「文档承诺但类型没有」。
  "src/components/data-display/table/table.vue",
];
const TYPE_TEXT = TYPE_FILES.map((f) => readFileSync(resolve(ROOT, f), "utf8")).join("\n");

/** 剥注释，避免「注释里提到的键」污染 */
function stripComments(src) {
  let out = "";
  let i = 0;
  const s = src;
  while (i < s.length) {
    if (s[i] === "/" && s[i + 1] === "*") {
      const end = s.indexOf("*/", i + 2);
      i = end < 0 ? s.length : end + 2;
    } else if (s[i] === "/" && s[i + 1] === "/") {
      const end = s.indexOf("\n", i);
      i = end < 0 ? s.length : end;
    } else if (s[i] === '"' || s[i] === "'" || s[i] === "`") {
      const q = s[i];
      let j = i + 1;
      while (j < s.length && s[j] !== q) {
        if (s[j] === "\\") j++;
        j++;
      }
      out += s.slice(i, j + 1);
      i = j + 1;
    } else {
      out += s[i];
      i++;
    }
  }
  return out;
}

const TYPE_STRIPPED = stripComments(TYPE_TEXT);

/** 提取所有第一列标识符（表格行：| key | ... |） */
function extractTableKeys(md) {
  const keys = [];
  for (const line of md.split("\n")) {
    if (!line.trim().startsWith("|")) continue;
    const cells = line.split("|").map((c) => c.trim());
    if (cells.length < 3) continue;
    const first = cells[1];
    if (!/^`?[A-Za-z_][\w]*`?$/.test(first)) continue;
    keys.push(first.replace(/`/g, ""));
  }
  return keys;
}

const keys = [...new Set(extractTableKeys(DOC))];

/** 类型里有没有这个名字（作为字段或类型成员） */
function inTypes(name) {
  return new RegExp(`\\b${name}\\b`).test(TYPE_STRIPPED);
}

const missing = keys.filter((k) => !inTypes(k));
const present = keys.filter((k) => inTypes(k));

// ── 自证 1：已知正确样本必须被判为「存在」 ──
const MUST_BE_PRESENT = ["multiple", "orders", "remote", "chronological", "sortMethod", "reserve"];
const selfCheck1 = MUST_BE_PRESENT.filter((k) => !inTypes(k));
// ── 自证 2：人造不存在样本必须被判为「不存在」 ──
const MUST_BE_ABSENT = ["__definitelyNotAKey__", "zzzNoSuchConfigKey"];
const selfCheck2 = MUST_BE_ABSENT.filter((k) => inTypes(k));

console.log("=== 自证 ===");
console.log(
  `自证1 已知正确样本全命中: ${selfCheck1.length === 0 ? "✅" : "❌ " + selfCheck1.join(",")}`,
);
console.log(
  `自证2 人造样本全未命中: ${selfCheck2.length === 0 ? "✅" : "❌ " + selfCheck2.join(",")}`,
);
if (selfCheck1.length || selfCheck2.length) {
  console.log("→ 探针不可信，终止");
  process.exit(1);
}

console.log(
  `\n=== 结果 ===\n文档表格首列共 ${keys.length} 个标识符；类型里找不到的 ${missing.length} 个：\n`,
);
console.log(missing.join("\n"));
console.log(`\n（类型里能找到的 ${present.length} 个已省略）`);
