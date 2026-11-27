#!/usr/bin/env node
/**
 * Encoding guard —— 源码里不得出现**解码失败的字符**或典型的 **UTF-8 mojibake**。
 *
 * 存在理由（真实事故，2026-11-23 第十一批审计）：
 * 全库扫描发现 2 处已损坏的字符，**没有任何既有门禁能发现**：
 *
 * | 位置                                 | 损坏内容                              | 是否用户可见         |
 * | ------------------------------------ | ------------------------------------- | -------------------- |
 * | `menu.vue:466`                       | 注释里本该是长破折号的地方成了 CJK 兼容字 | 否（仅注释）       |
 * | `playground/playground-data.ts:1820` | 菜单项标签损坏（应为「任务看板」）    | **是**（演示页可见） |
 *
 * 为什么其余 30 个守卫都看不见：它们解析的是**结构**（标签名、属性名、类型字面量、
 * 表格列数），而被替换成 U+FFFD 的字符在结构上完全合法 —— 它只是一个「普通字符」。
 * `vue-tsc` 同理：字符串字面量里有替换字符不构成类型错误。
 * 而 `oxfmt` / `oxlint` 不做编码往返校验，原样透传。
 *
 * 判据（零容忍、无基线）：
 *   1. **通用 GBK 往返检测**（v2，2026-11-23 第十二批审计新增）：把文中的 CJK 连续段
 *      按 GBK 反查成字节，再用**严格** UTF-8 解码；若能还原出另一段合法中文，
 *      即证明该段是「UTF-8 中文被当成 GBK 读出」的产物。v1 只认 3 个标点序列，
 *      因此 `menu.vue` 的**整个 Props 接口 17 处中文注释**长期漏网 ——
 *      而它们会原样进入 `dist/*.d.ts`，消费者在 IDE 里悬停每个 prop 看到的都是乱码。
 *   2. `U+FFFD`（REPLACEMENT CHARACTER）—— 解码器明确表示「这个字节我读不懂」；
 *   3. 典型的 UTF-8→cp1252 双重误解产物（拉丁 mojibake，GBK 往返检测覆盖不到）。
 *
 * ⚠️ GBK 往返检测只在**连续 CJK 段**上做，且要求还原结果「也是中文且不同」：
 * 正常中文按 GBK 编码再按 UTF-8 解码几乎必然失败（GBK 双字节极少构成合法 UTF-8），
 * 因此不会误报。实测全库仅命中 `menu.vue` 的真实损坏。
 *
 * ⚠️ 模式必须**运行时由码点构造**，不能把可疑字符直接写进本文件 —— 否则守卫会
 * 抓到自己的规则表（首版实测 13 条全是自报）。同理本文件的注释与说明也不得
 * 出现这些字符，只描述它们的成因。
 *
 * 扫描范围：`src/` · `docs/`（排除 `.vitepress/cache` 构建产物）· `tests/` · `scripts/`
 * 的文本文件。`docs/changelog-archive.md` 不排除 —— 归档也不该带替换字符。
 *
 * 用法：`node scripts/check-encoding.js` / `--root=<dir>`（在 `pnpm guard` 链里）
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";

// `--root=<dir>` 供写入型用例在隔离目录里跑：本守卫的扫描根包含 `scripts`，
// 而探针必须落进某个被扫目录才可能被判定。写进真实 `scripts/` 会让并发扫描的
// 其它守卫与本守卫自己读到半成品，中断时探针还会永久留在被跟踪文件里
//（2026-11-25 实测同类事故：`upload.md` 的注入残留导致全量测试单红）。
// 覆盖 root 后 `ROOTS` 相对它展开，`relative(root, file)` 的报告路径口径不变。
const rootArg = process.argv.find((a) => a.startsWith("--root="));
const root = rootArg
  ? resolve(rootArg.slice("--root=".length))
  : resolve(import.meta.dirname, "..");
const ROOTS = ["src", "docs", "tests", "scripts"];
const SKIP_DIRS = new Set(["node_modules", "cache", "dist", ".git", "coverage"]);
const EXTS = new Set([".vue", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".css", ".md", ".json"]);

/** 本守卫自身 —— 规则表以码点构造，扫描时跳过自己避免自指 */
const SELF = resolve(import.meta.dirname, "check-encoding.js");

/**
 * 可疑序列，全部由码点拼装：
 *   E2 80 94/9C/9D 长破折号与弯引号（UTF-8）→ 被 GBK 读成 U+9225 / U+9229 / U+923D
 *   C3 A9 / C3 A8 / C2 A0（UTF-8）→ 被 cp1252 读成两组拉丁字符
 */
const MOJIBAKE_CODEPOINTS = [
  [0x9225], // E2 80 94 长破折号的 GBK 误读
  [0x9229], // E2 80 9C 左弯引号的 GBK 误读
  [0x923d], // E2 80 9D 右弯引号的 GBK 误读
  [0x00c3, 0x00a9], // C3 A9 -> 拉丁 mojibake（e-acute）
  [0x00c3, 0x00a8], // C3 A8 -> 拉丁 mojibake（e-grave）
  [0x00c2, 0x00a0], // C2 A0 -> 拉丁 mojibake（不换行空格）
];
const MOJIBAKE = MOJIBAKE_CODEPOINTS.map((cps) => String.fromCodePoint(...cps));
const REPLACEMENT = String.fromCodePoint(0xfffd);

/**
 * GBK → 字符 的正向表（Node 内置的 `TextDecoder("gbk")` 提供解码方向）。
 * 反向查表：字符 → 双字节。表外字符（ASCII、非 GBK 覆盖的 CJK 扩展区）一律跳过该段，
 * 宁可漏报也不误报。
 */
const GBK_DECODER = new TextDecoder("gbk");
const GBK_BYTES = new Map();
for (let lead = 0x81; lead <= 0xfe; lead++) {
  for (let trail = 0x40; trail <= 0xfe; trail++) {
    if (trail === 0x7f) continue;
    const ch = GBK_DECODER.decode(Uint8Array.of(lead, trail));
    if (ch.length === 1 && ch !== REPLACEMENT && !GBK_BYTES.has(ch)) {
      GBK_BYTES.set(ch, [lead, trail]);
    }
  }
}
const UTF8_STRICT = new TextDecoder("utf-8", { fatal: true });

/**
 * 判断一段文本是否为「UTF-8 被 GBK 误读」的产物。
 *
 * 实现要点（两处都是实测踩出来的）：
 *
 * ① **不能按 CJK 码点区间切段**。损坏串里会出现 `€`（U+20AC）等落在 CJK 区间外的
 *    字符，按区间切会把一个损坏串劈成两半，两半各自都凑不出完整 UTF-8 而漏报
 *    （实测 `鐎戝竷娴佸竷灞€`）。改为逐字符反查字节累积，遇到表外字符才切块。
 *
 * ② **字节对不齐**。`€` 是这一现象的固有产物：UTF-8 的尾字节 `0x80` 单字节在 GBK
 *    里无合法单位，被解码器「借」了前一个字的后半字节，于是反查回来是 `A2 E3`
 *    而不是 `80` —— 累积的字节块末尾因此多出 1~2 个垃圾字节，严格解码必然失败。
 *    故解码失败时**去掉末尾 1、2 字节重试**（真正的损坏串在中段就已确定是合法
 *    UTF-8 的三字节序列，去掉尾巴仍能解出中文）。
 */
function restoreGbkMojibake(text) {
  let bytes = [];
  let found = null;

  const tryDecode = (buf) => {
    if (buf.length < 6) return null;
    // 去掉末尾 1、2 字节重试（见上面 ②）
    for (let trim = 0; trim <= 2; trim++) {
      const slice = trim === 0 ? buf : buf.slice(0, buf.length - trim);
      if (slice.length < 6) break;
      let restored;
      try {
        restored = UTF8_STRICT.decode(Uint8Array.from(slice));
      } catch {
        continue;
      }
      if (restored !== text && /[\u4e00-\u9fff]/.test(restored)) return restored;
    }
    return null;
  };

  const flush = () => {
    if (!found && bytes.length > 0) found = tryDecode(bytes);
    bytes = [];
  };

  for (const ch of text) {
    const pair = GBK_BYTES.get(ch);
    if (pair) bytes.push(pair[0], pair[1]);
    else flush();
  }
  flush();
  return found;
}

function walk(dir, out = []) {
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) {
      walk(p, out);
    } else if (EXTS.has(e.name.slice(e.name.lastIndexOf(".")))) {
      out.push(p);
    }
  }
  return out;
}

const problems = [];

for (const r of ROOTS) {
  const dir = join(root, r);
  let st;
  try {
    st = statSync(dir);
  } catch {
    continue;
  }
  if (!st.isDirectory()) continue;

  for (const file of walk(dir)) {
    if (resolve(file) === SELF) continue;
    let text;
    try {
      text = readFileSync(file, "utf8");
    } catch {
      continue;
    }
    const rel = relative(root, file).replace(/\\/g, "/");
    // BOM：文件首字符 U+FEFF。
    // 单文件开头浏览器会静态忽略，但本库有两条会把它变成真缺陷的路径：
    //   ① `build-styles.mjs` 按 @import 把 tokens/*.css 拼成 dist/tokens.css ——
    //      带 BOM 的分片会让 U+FEFF 落在产物**中间**，紧贴后一条规则的选择器；
    //   ② `dist/styles/*.css` 若被消费者 @import 内联，同样落到中间。
    // U+FEFF 在 CSS 里不是空白（属于非 ASCII 码点），会被拼进 ident 导致该规则不匹配。
    if (text.charCodeAt(0) === 0xfeff) {
      problems.push({ rel, line: 1, kind: "BOM (U+FEFF)", snippet: "文件以 BOM 开头" });
    }
    const lines = text.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.includes(REPLACEMENT)) {
        problems.push({ rel, line: i + 1, kind: "U+FFFD", snippet: safe(line) });
        continue;
      }
      // 通用 GBK 往返检测：整行累积字节 → 遇到表外字符时切块判定
      const hostile = restoreGbkMojibake(line);
      if (hostile) {
        problems.push({
          rel,
          line: i + 1,
          kind: `GBK mojibake → 「${safe(hostile)}」`,
          snippet: safe(line),
        });
        continue;
      }
      const hit = MOJIBAKE.findIndex((token) => line.includes(token));
      if (hit !== -1) {
        const hex = MOJIBAKE_CODEPOINTS[hit]
          .map((c) => `U+${c.toString(16).toUpperCase()}`)
          .join(" ");
        problems.push({ rel, line: i + 1, kind: `mojibake (${hex})`, snippet: safe(line) });
      }
    }
  }
}

function safe(s) {
  const t = s.trim();
  return t.length > 100 ? `${t.slice(0, 100)}…` : t;
}

if (problems.length === 0) {
  console.log("✅ Encoding guard passed（0 个替换字符 / 0 处 mojibake / 0 个 BOM）");
  process.exit(0);
}

console.error(`❌ Encoding guard failed：${problems.length} 处编码损坏\n`);
for (const p of problems) {
  console.error(`  ${p.rel}:${p.line}  [${p.kind}]`);
  console.error(`    ${p.snippet}`);
}
console.error(
  "\n修法：把损坏处还原为原本的字符（mojibake 常见于文件被以 GBK/cp1252 读出再以 UTF-8 写回）。",
);
process.exit(1);
