/**
 * 从**源码**提取 `sanitizeMermaidSvg` 传给 `sanitizeHtml` 的真实配置。
 *
 * 为什么要有这个模块：`audit-profile-tightening.mjs` / `audit-sanitize-allowlist.mjs`
 * 曾在页内**各写一份硬编码副本**（`USE_PROFILES: { html: true, svg: true, svgFilters: true }`），
 * 而 `mermaid-render.ts` 早已按审计 #8 收紧为 `svg-only + ADD_ATTR: ["role"]`
 * → 两份脚本都在测一份**不存在的配置**，其中 audit-sanitize-allowlist 的 4 条
 * `foreignObject` 案例因此**永久报红**（报警疲劳 = 真回归会被淹没）。
 *
 * 规则：被测配置一律从源码取；提取不出来一律 throw（宁可红，不可测空气）。
 */
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..", "..");
const SOURCE_REL = join("src", "utils", "mermaid-render.ts");

/**
 * 剥注释（含字符串保护）。
 *
 * ⚠️ 必须先剥：`sanitizeMermaidSvg` 的注释里就写着 `<svg role="graphics-document document">`，
 * 不剥的话「源码里有没有 role」这类判断会被注释本身喂饱（本仓既有教训）。
 * 用状态机而不是正则：正则会误伤字符串里的 `//`（如 `"https://..."`）。
 */
export function stripComments(src) {
  let out = "";
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (c === "/" && src[i + 1] === "*") {
      const end = src.indexOf("*/", i + 2);
      i = end < 0 ? src.length : end + 2;
    } else if (c === "/" && src[i + 1] === "/") {
      const end = src.indexOf("\n", i);
      i = end < 0 ? src.length : end;
    } else if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") j++;
        j++;
      }
      out += src.slice(i, j + 1);
      i = j + 1;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

/** 从 `openIndex` 处的开括号起按配对取到闭括号（含两端）；不配对返回 `null`。会跳过字符串 */
export function balancedSlice(src, openIndex, open, close) {
  let depth = 0;
  for (let i = openIndex; i < src.length; i++) {
    const c = src[i];
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === "\\") j++;
        j++;
      }
      i = j;
      continue;
    }
    if (c === open) depth++;
    else if (c === close) {
      depth--;
      if (depth === 0) return src.slice(openIndex, i + 1);
    }
  }
  return null;
}

/**
 * 取具名函数（`function name(...) { ... }`）的**函数体**（含花括号）；找不到返回 `null`。
 *
 * ⚠️ 锚「具名函数体」而不是「字面量 + 首次出现位置」：后者一遇格式化 / 抽函数就静默漂移。
 */
export function namedFunctionBody(src, name) {
  const m = new RegExp(`function\\s+${name}\\s*\\(`).exec(src);
  if (!m) return null;
  const braceOpen = src.indexOf("{", m.index + m[0].length);
  if (braceOpen < 0) return null;
  return balancedSlice(src, braceOpen, "{", "}");
}

/** 自证 1：剥注释器本身（假阳性比漏报更危险） */
function selfCheckStripComments() {
  const cases = [
    ["a // { 注释\n b", "a \n b"],
    ["a /* { } */ b", "a  b"],
    ['const s = "http://x{";', 'const s = "http://x{";'],
    // 模板字符串整体保留（含其中的 // 与 /*）：不会把字符串内容当注释剥掉
    ["const t = `a//b/*c*/`;", "const t = `a//b/*c*/`;"],
  ];
  for (const [input, expected] of cases) {
    const actual = stripComments(input);
    if (actual !== expected) {
      throw new Error(
        `stripComments 自证失败：${JSON.stringify(input)} → ${JSON.stringify(actual)}（期望 ${JSON.stringify(expected)}）`,
      );
    }
  }
}

/**
 * 从源码提取配置。返回 `{ config, objText, sourcePath }`。
 *
 * ⚠️ 自证 2：提取结果必须「像一份真配置」（含 `USE_PROFILES.svg === true`），
 * 否则本脚本等于在测空气 —— 与「守卫空转」同源。
 */
export function extractSanitizerConfig() {
  selfCheckStripComments();

  const sourcePath = join(ROOT, SOURCE_REL);
  const src = stripComments(readFileSync(sourcePath, "utf8"));
  const body = namedFunctionBody(src, "sanitizeMermaidSvg");
  if (body === null) {
    throw new Error("源码里找不到 `sanitizeMermaidSvg` 的函数体 —— 结构变了，必须同步调用方脚本");
  }
  const m = /sanitizeHtml\(\s*svg\s*,\s*\{/.exec(body);
  if (!m) {
    throw new Error(
      "`sanitizeMermaidSvg` 里找不到 `sanitizeHtml(svg, {` —— 结构变了，必须同步调用方脚本",
    );
  }
  const objText = balancedSlice(body, m.index + m[0].length - 1, "{", "}");
  if (objText === null) throw new Error("提取到的配置对象花括号不配对");

  // 源码是本仓文件 → 直接求值（objText 已剥注释，是合法 JS 字面量）
  const config = new Function(`return (${objText});`)();

  if (config?.USE_PROFILES?.svg !== true) {
    throw new Error(
      `提取到的配置里 USE_PROFILES.svg !== true（实际 ${JSON.stringify(config)}）→ 提取逻辑失效`,
    );
  }
  if (!Array.isArray(config.ADD_ATTR) || !config.ADD_ATTR.includes("role")) {
    throw new Error(
      `提取到的配置里 ADD_ATTR 不含 "role"（实际 ${JSON.stringify(config.ADD_ATTR)}）→ 提取逻辑失效`,
    );
  }
  return { config, objText, sourcePath };
}

/**
 * 生成「页内消毒函数」的源码片段，两个真机脚本共用。
 *
 * ⚠️ **必须注入对象**（`JSON.stringify(config)`），绝不能注入 `objText` 原文：
 * `objText` 是剥了注释的**源码文本**，`JSON.stringify` 后变成字符串字面量
 * → DOMPurify 收到「字符串配置」会**静默回落默认档**（实测：探针全绿、注入无感、
 * 一直在测默认档而不是被测配置）。audit-profile-tightening.mjs 的 F2 证伪
 * 就是这么抓到它的 —— 所以这段生成逻辑必须共享，不能各写一份。
 *
 * @param exportName 挂到 `window` 上的名字
 * @param config 传给 `DOMPurify.sanitize` 的配置对象
 */
export function sanitizeFnSource(exportName, config) {
  return `window.${exportName} = (svg) => window.__purify.sanitize(svg, ${JSON.stringify(config)});`;
}
