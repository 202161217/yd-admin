/**
 * 语言包守卫 — CI 阻断脚本
 *
 * CODING_STANDARDS.md §8.1：用户可见字符串必须同时维护在
 * zh-CN.json 与 en-US.json，且两文件 key 完全一致。
 * 本脚本做扁平化后的双向 key 集合比对，任何一侧缺失即阻断。
 *
 * 另拦截**同一对象内的重复键**：`JSON.parse` 对重复键静默取最后一个，
 * 前一条值永远不会生效、也不会有任何报错——与「幽灵 token」同类，
 * 都是配置写错了却完全无声。翻译或合并冲突时极易写出重复键，故显式拦截。
 */
import { readFileSync } from "fs";
import { resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const FILES = {
  "zh-CN": resolve(ROOT, "src/locales/langs/zh-CN.json"),
  "en-US": resolve(ROOT, "src/locales/langs/en-US.json"),
};

/** 扁平化嵌套 JSON 为 dot-path key 集合 */
function flatKeys(obj, prefix = "") {
  const keys = new Set();
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      for (const sub of flatKeys(v, path)) keys.add(sub);
    } else {
      keys.add(path);
    }
  }
  return keys;
}

/**
 * 扫描 JSON 原文，找出**同一对象内重复出现的键**（返回 dot-path 列表）。
 *
 * 不能复用 `JSON.parse`：它在解析阶段就把重复键折叠掉了，事后无从察觉。
 * 这里用一个只关心结构、不构造值的极简递归下降扫描器——语言包是机器生成的
 * 规整 JSON，不需要处理注释、尾逗号等超集语法。
 */
function findDuplicateKeys(text) {
  const dups = [];
  let i = 0;
  const n = text.length;

  const skipWs = () => {
    while (i < n && (text[i] === " " || text[i] === "\t" || text[i] === "\n" || text[i] === "\r")) {
      i++;
    }
  };

  /** 读取一个字符串字面量并返回其内容（不处理 \uXXXX 转义，仅用于比较键名） */
  const readString = () => {
    let out = "";
    i++; // 开引号
    while (i < n) {
      const c = text[i];
      if (c === "\\") {
        out += text[i + 1];
        i += 2;
        continue;
      }
      if (c === '"') {
        i++;
        return out;
      }
      out += c;
      i++;
    }
    throw new Error("未闭合的字符串字面量");
  };

  const readValue = (path) => {
    skipWs();
    const c = text[i];
    if (c === "{") return readObject(path);
    if (c === "[") return readArray(path);
    if (c === '"') return void readString();
    // 数字 / true / false / null：一路吃到结构分隔符
    while (i < n && !",}]".includes(text[i])) i++;
  };

  const readObject = (path) => {
    i++; // {
    const seen = new Set();
    skipWs();
    if (text[i] === "}") {
      i++;
      return;
    }
    for (;;) {
      skipWs();
      const key = readString();
      const keyPath = path ? `${path}.${key}` : key;
      if (seen.has(key)) dups.push(keyPath);
      seen.add(key);
      skipWs();
      i++; // :
      readValue(keyPath);
      skipWs();
      if (text[i] === ",") {
        i++;
        continue;
      }
      i++; // }
      return;
    }
  };

  const readArray = (path) => {
    i++; // [
    skipWs();
    if (text[i] === "]") {
      i++;
      return;
    }
    for (;;) {
      readValue(path);
      skipWs();
      if (text[i] === ",") {
        i++;
        continue;
      }
      i++; // ]
      return;
    }
  };

  readValue("");
  return dups;
}

const keysByLang = {};
const dupsByLang = {};
for (const [lang, file] of Object.entries(FILES)) {
  const text = readFileSync(file, "utf-8");
  keysByLang[lang] = flatKeys(JSON.parse(text));
  dupsByLang[lang] = findDuplicateKeys(text);
}

const [zh, en] = [keysByLang["zh-CN"], keysByLang["en-US"]];
const onlyZh = [...zh].filter((k) => !en.has(k));
const onlyEn = [...en].filter((k) => !zh.has(k));

for (const k of onlyZh) console.error(`❌ [locales] key 仅存在于 zh-CN: ${k}`);
for (const k of onlyEn) console.error(`❌ [locales] key 仅存在于 en-US: ${k}`);

let dupCount = 0;
for (const [lang, dups] of Object.entries(dupsByLang)) {
  for (const p of dups) {
    dupCount++;
    console.error(
      `❌ [locales] ${lang}.json 存在重复键: ${p}（JSON.parse 会静默取最后一个，前一条永不生效）`,
    );
  }
}

console.log(
  `Locales guard: zh-CN ${zh.size} keys, en-US ${en.size} keys, ${dupCount} duplicate keys`,
);

if (onlyZh.length > 0 || onlyEn.length > 0) {
  console.error(`\n❌ 语言包 key 不同步（CODING_STANDARDS.md §8.1）。`);
  process.exit(1);
}
if (dupCount > 0) {
  console.error(`\n❌ 语言包存在重复键，请删除重复定义。`);
  process.exit(1);
}
console.log("✅ Locales guard passed");
