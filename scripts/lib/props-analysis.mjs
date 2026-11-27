/**
 * 组件 props 解析 — 守卫共享库
 *
 * 被两个守卫共用（避免同一套解析逻辑两处漂移）：
 *   - `check-unused-props.js`：查「组件认了但自己从不读」的死 prop；
 *   - `check-docs.js`：查「属性表行数 / props 数量」的文档覆盖率。
 *
 * 解析形态（三种，按顺序尝试）：
 *   ① `interface Props { … }` / `interface XxxProps { … }`（写在 .vue 内）
 *   ② 同名接口写在**同目录 `types.ts`**（table / AI 族组件约定）
 *   ③ inline 字面量 `defineProps<{ … }>()`
 * `extends` 基接口按名在**全库**解析展开（`BaseComponentProps` /
 * `VariantComponentProps` / `LoginBaseProps` 等集中在 src/types 或各 types.ts）。
 *
 * ⚠️⚠️ props 接口本身必须走「本文件 → 同目录 types.ts」的**定向查找**，
 *     不能查全局接口索引——库里几十个组件都叫 `interface Props`，全局索引会
 *     命中遍历顺序上的第一个，把别的组件的成员表整个搬过来。
 *     （check-unused-props 首次实现时踩过：一次产出 1206 个假阳性。）
 *     全局索引只用于解析**基接口**（名字全局唯一、有区分度）。
 *
 * ⚠️ 接口成员只取**顶层**（花括号深度 0 且圆括号深度 0）：`validationIssues?: Array<{ ruleId:
 *    string; … }>` 内联对象里的 `ruleId` 不是 prop，跨行函数签名里的形参名（`afterUpload?: (
 *    response: unknown, …`）同样不是 prop。按缩进模糊匹配会把它们
 *    收进来，制造「ruleId / response 是死 prop」这类假阳性（两者都实测踩过）。
 */
import { readFileSync, readdirSync, existsSync } from "fs";
import { resolve, join, relative, sep } from "path";

/**
 * 剥掉注释（状态机而非正则 —— 正则会误伤字符串里的 `//`）。
 * 同时处理 `.vue` 模板的 `<!-- -->`；字符串 / 模板字符串整段保留。
 */
export function stripComments(src) {
  let out = "";
  let i = 0;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      const q = c;
      out += c;
      i++;
      while (i < n) {
        if (src[i] === "\\") {
          out += src[i] + (src[i + 1] ?? "");
          i += 2;
          continue;
        }
        out += src[i];
        if (src[i] === q) {
          i++;
          break;
        }
        i++;
      }
      continue;
    }
    if (c === "/" && src[i + 1] === "/") {
      while (i < n && src[i] !== "\n") i++;
      continue;
    }
    if (c === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    if (c === "<" && src.startsWith("<!--", i)) {
      const end = src.indexOf("-->", i + 4);
      i = end === -1 ? n : end + 3;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

/**
 * 只取接口体的**顶层成员**（花括号深度 0 **且**圆括号深度 0 的行首 `name?:` / `name:`）。
 *
 * ⚠️ 2026-10-20 补 PID 深度：`upload.vue` 的 `afterUpload?: (response: unknown, file: File) => …`
 *    跨行书写时，`    response: unknown,` 所在行的花括号深度仍是 0 —— 只看花括号会把
 *    **函数形参名**当成 prop，产出「`YdUpload.response` 是死 prop」这种假阳性。
 */
function extractTopLevelMembers(body) {
  const members = new Set();
  let brace = 0;
  let paren = 0;
  for (const line of body.split("\n")) {
    if (brace === 0 && paren === 0) {
      const m = line.match(/^\s*([A-Za-z_$][\w$]*)\??\s*:/);
      if (m) members.add(m[1]);
    }
    for (const ch of line) {
      if (ch === "{") brace++;
      else if (ch === "}") brace = Math.max(0, brace - 1);
      else if (ch === "(") paren++;
      else if (ch === ")") paren = Math.max(0, paren - 1);
    }
  }
  return members;
}

/** inline 字面量 `defineProps<{ … }>()` 的类型体（按花括号配对扫描） */
function inlinePropsBody(text) {
  const at = text.indexOf("defineProps<");
  if (at === -1) return null;
  let i = at + "defineProps<".length;
  while (i < text.length && /\s/.test(text[i])) i++;
  if (text[i] !== "{") return null;
  const start = i;
  let depth = 0;
  for (; i < text.length; i++) {
    if (text[i] === "{") depth++;
    else if (text[i] === "}") {
      depth--;
      if (depth === 0) return text.slice(start + 1, i);
    }
  }
  return null;
}

/**
 * 建立解析上下文。
 * @param {string} root 仓库根目录
 */
export function createPropsAnalysis(root) {
  const SRC = join(root, "src");

  /** 递归收集源文件（跳过 node_modules 与点目录） */
  function walkFiles(dir, out = []) {
    if (!existsSync(dir)) return out;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walkFiles(full, out);
      else if (/\.(ts|vue)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) out.push(full);
    }
    return out;
  }

  // ⚠️ 「枚举目录 → 逐文件读取」之间有窗口：写入型守卫测试（本仓有 5 个往被跟踪
  //    的真实目录写临时探针、再启动真实守卫遍历 src/）跨 worker 踩进来，删除落进
  //    枚举窗口就会让整个守卫 exit 1（实测 `check-doc-slots-methods.js` 因此报
  //    `ENOENT: _probe-doc-defaults.vue`）。文件在扫描窗口内消失 ⇒ 不属于当前
  //    仓库快照 ⇒ 跳过；内容存在但写错时必须仍报错，所以只吞 ENOENT。
  //    另外把 `raw` / `text` 两次 readFileSync 合成一次 —— 窗口减半。
  const sources = [];
  for (const file of walkFiles(SRC)) {
    let raw;
    try {
      raw = readFileSync(file, "utf8");
    } catch (err) {
      if (err.code === "ENOENT") continue;
      throw err;
    }
    sources.push({
      file,
      rel: relative(root, file).split(sep).join("/"),
      raw,
      text: stripComments(raw),
    });
  }

  /** 全库 `interface Name { … }` 索引（仅供基接口解析；props 接口不走它） */
  const interfaceMap = new Map();
  for (const s of sources) {
    const re = /interface\s+([A-Za-z_$][\w$]*)[^{]*\{/g;
    let m;
    while ((m = re.exec(s.text))) {
      if (interfaceMap.has(m[1])) continue;
      let depth = 0;
      let j = m.index + m[0].length - 1;
      for (; j < s.text.length; j++) {
        if (s.text[j] === "{") depth++;
        else if (s.text[j] === "}") {
          depth--;
          if (depth === 0) break;
        }
      }
      interfaceMap.set(m[1], { body: s.text.slice(m.index + m[0].length, j), file: s });
    }
  }

  /** 在给定文本里找接口并展开继承链（基接口走全局索引） */
  function collectFromText(text, name, seen = new Set()) {
    if (seen.has(name)) return new Set();
    seen.add(name);
    const re = new RegExp(`interface\\s+${name}(?:\\s+extends\\s+([\\w,\\s]+?))?\\s*\\{`);
    const m = text.match(re);
    if (!m) return new Set();
    let depth = 0;
    let j = m.index + m[0].length - 1;
    for (; j < text.length; j++) {
      if (text[j] === "{") depth++;
      else if (text[j] === "}") {
        depth--;
        if (depth === 0) break;
      }
    }
    const out = extractTopLevelMembers(text.slice(m.index + m[0].length, j));
    for (const base of (m[1] || "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)) {
      const entry = interfaceMap.get(base);
      if (!entry) continue;
      for (const mem of collectFromText(entry.file.text, base, seen)) out.add(mem);
    }
    return out;
  }

  /**
   * 解析单个组件的 props 成员表。
   * @returns {{ props: Set<string>, iface: string, declFile: string } | null}
   */
  function parseComponentProps(vueFile) {
    // 调用方传的是「自己枚举出来的路径」——写入型守卫测试在枚举与读取之间
    // 删除探针文件会抛 ENOENT（同 `createPropsAnalysis` 里的 `sources` 循环）。
    // 文件已不在 ⇒ 不属于当前快照 ⇒ 返回 `null`（调用方本就按可空处理）。
    let text;
    try {
      text = stripComments(readFileSync(vueFile, "utf8"));
    } catch (err) {
      if (err.code === "ENOENT") return null;
      throw err;
    }
    const gp = text.match(/defineProps<\s*([A-Za-z_$][\w$]*)\s*>/);
    const names = gp ? [gp[1]] : ["Props"];
    if (gp && gp[1] !== "Props") names.push("Props");

    const candidates = [{ file: vueFile, text }];
    const typesPath = join(vueFile, "..", "types.ts");
    if (existsSync(typesPath)) {
      // `existsSync` 与读取之间同样有窗口（探针目录整体被删）
      try {
        candidates.push({ file: typesPath, text: stripComments(readFileSync(typesPath, "utf8")) });
      } catch (err) {
        if (err.code !== "ENOENT") throw err;
      }
    }

    for (const cand of candidates) {
      for (const name of names) {
        const props = collectFromText(cand.text, name);
        if (props.size) return { props, iface: name, declFile: cand.file };
      }
    }

    const inline = inlinePropsBody(text);
    if (inline !== null) {
      const props = extractTopLevelMembers(inline);
      if (props.size) return { props, iface: "(inline)", declFile: vueFile };
    }
    return null;
  }

  /** 求声明处行号（用 raw 搜；`text` 剥过注释，行号会错位） */
  function declLine(declFile, name) {
    const entry = sources.find((s) => s.file === declFile);
    if (!entry) return 0;
    const m = entry.raw.match(new RegExp(`^\\s*${name}\\??\\s*[:;]`, "m"));
    if (!m) return 0;
    return entry.raw.slice(0, m.index).split("\n").length;
  }

  return { parseComponentProps, declLine, stripComments, sources };
}
