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
 *
 * 第三项（反向检查）——**组件引用的 key 是否真的存在**：
 * 前两项都只看「两份语言包彼此是否一致」⇒ **两边都不加就「一致通过」**。
 * 于是组件可以 `t("select.loading")` 引用一个两边都没有的 key，守卫全绿，
 * 而 `t()` 的兜底是 `return key`（见 `src/locales/index.ts` 的 `fallbackT`），
 * 界面直接把 `select.loading` 原文显示给用户（`aria-label` 位置则变成读屏念
 * "select dot loading"）。2026-09-29 实测一次抓出 7 处。
 *
 * 顺带拦截**对「数组型」语言项误用 `t()`**：`t()` 的返回类型是 `string`，
 * `fallbackT` 里 `typeof val === "string"` 对数组不成立 ⇒ 返回 key 原文。
 * 若调用点直接下标取值（`t("datePicker.rangePlaceholder")[1]`），拿到的是
 * **字符串第 2 个字符**（实测渲染出字母 `a`）。判定只看「紧跟着就下标 / 调数组方法」，
 * 有 `Array.isArray` 防御的写法（如 `chat-welcome.vue`）不会被误报。
 */
import { readFileSync, readdirSync, statSync } from "fs";
import { resolve, join } from "path";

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

// ── 反向检查：组件里 t("...") 引用的 key 是否真的存在 ────────────────
//
// ⚠️ 匹配式说明：`(?<![\w$])` 保证 `t` 不是某个标识符的尾巴
// （`emit(` 里的 `t` 前面是 `i`，天然不匹配）；`(?:[\w$.)\]]*\.)?`
// 允许 `deps.t(` / `i18n.t(` 这类方法调用形式。
// 只认**字面量** key —— 模板串（`` t(`${ns}.x`) ``）与变量一律跳过（无法静态判定）。
const T_CALL_RE = /(?<![\w$])(?:[\w$.)\]]*\.)?t\(\s*(["'])([A-Za-z][\w.-]*)\1/g;
/** `t("arrayKey")[0]` / `t("arrayKey").map(...)` —— 数组型语言项被当字符串用 */
const T_ARRAY_USE_RE =
  /(?<![\w$])(?:[\w$.)\]]*\.)?t\(\s*(["'])([A-Za-z][\w.-]*)\1\s*\)\s*(?:\[|\.(?:map|join|forEach|filter|length)\b)/g;

/** 递归收集 src 下的 .vue / .ts */
function collectSources(dir, out = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collectSources(full, out);
    else if (entry.isFile() && (entry.name.endsWith(".vue") || entry.name.endsWith(".ts"))) {
      out.push(full);
    }
  }
  return out;
}

/**
 * ⚠️ 扫描前必须先剥注释：文档注释里写 `t("some.key")` 作为**示例**极常见
 * （本守卫自己的说明、`tArray()` 的 JSDoc 都是），不剥就会把示例当真实调用报出来。
 * 行注释只在「行首」或「前置空白」时剥，避免吃掉字符串里的 `https://`。
 */
function stripComments(text) {
  return text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/[^\n]*/gm, "$1");
}

const missingKeyRefs = [];
const arrayKeyMisuse = [];
for (const file of collectSources(resolve(ROOT, "src"))) {
  if (!statSync(file).isFile()) continue;
  const text = stripComments(readFileSync(file, "utf-8"));
  const rel = file.slice(ROOT.length + 1).replace(/\\/g, "/");
  for (const m of text.matchAll(T_CALL_RE)) {
    const key = m[2];
    if (!zh.has(key) || !en.has(key)) missingKeyRefs.push(`${rel} → t("${key}")`);
  }
  for (const m of text.matchAll(T_ARRAY_USE_RE)) {
    const key = m[2];
    if (zh.has(key)) arrayKeyMisuse.push(`${rel} → t("${key}") 被当字符串下标/数组方法使用`);
  }
}

for (const p of missingKeyRefs) {
  console.error(`❌ [locales] ${p} —— key 在语言包中不存在，界面会直接显示 key 原文`);
}
for (const p of arrayKeyMisuse) {
  console.error(`❌ [locales] ${p} —— 该语言项是数组，t() 返回 string（fallback 下返回 key 原文）`);
}

if (onlyZh.length > 0 || onlyEn.length > 0) {
  console.error(`\n❌ 语言包 key 不同步（CODING_STANDARDS.md §8.1）。`);
  process.exit(1);
}
if (dupCount > 0) {
  console.error(`\n❌ 语言包存在重复键，请删除重复定义。`);
  process.exit(1);
}
if (missingKeyRefs.length > 0) {
  console.error(
    `\n❌ 组件引用了不存在的 i18n key（${missingKeyRefs.length} 处）。` +
      `\n   语言包新增 key 必须 zh-CN / en-US 同步；数组型语言项不要走 t()。`,
  );
  process.exit(1);
}
if (arrayKeyMisuse.length > 0) {
  console.error(`\n❌ 数组型语言项被 t() 当字符串使用（${arrayKeyMisuse.length} 处）。`);
  process.exit(1);
}
console.log("✅ Locales guard passed");
