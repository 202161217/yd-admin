/**
 * 测试假绿守卫 —— 阻断「结构上不可能失败」的测试写法
 *
 * 背景（审计 #3，2026-11-02）：本库测试里曾有两类**看着绿但什么都没验证**的写法，
 * 它们在 62 处 / 30 个文件里长期存在，覆盖 20% 测试代码的 legacy 系列是重灾区：
 *
 *   ① **恒真断言** `expect(true).toBe(true)` —— 或整个测试体包进
 *      `try { …真断言… } catch { expect(true).toBe(true) }`，任何异常都被吞掉后恒真。
 *      最典型的危害：测试体里的真断言从未真正执行过（例如
 *      `rejects.toBeDefined()` 与实现不符，被 catch 掩盖了半年）。
 *   ② **失效的 vi.mock 路径** —— `vi.mock("../../../src/…")` 从 `tests/` 出发会
 *      解析到仓库外，vi.mock 对不存在的模块**静默失效**，测试实际跑的是真依赖。
 *      本仓 tests/branch-push-11.test.ts 的头注记录过这个坑，但仍有 17 个文件在犯。
 *
 * 两类都不产生错误、不产生警告、CI 全绿 —— 只有把断言删掉换成恒真、或把 mock 路径
 * 写错的人才会「感觉」到。因此必须由守卫兜底。
 *
 * 检查项：
 *   A. 不得出现 `expect(true).toBe(true)` / `expect(1).toBe(1)` 这类恒真断言
 *      （注释里的提及不算 —— 会剥离注释后再匹配）。
 *   B. `vi.mock("…")` 的模块说明符必须能解析到真实文件（相对路径按该测试文件解析）。
 *   C. `if (<某元素>.exists()) { …断言… }` 这类条件断言给出**警告**（不阻断）：
 *      元素不存在时整块被跳过 = 空验证。这类需要人工判断是否该改成无条件断言，
 *      故不阻断（阻断会误伤合法的「可选元素」场景）。
 *
 * 无基线、纯事实检查：新增一处即失败。
 */
import { existsSync, readFileSync, readdirSync, statSync } from "fs";
import { dirname, join, resolve } from "path";

const ROOT = resolve(import.meta.dirname, "..");
const TESTS = join(ROOT, "tests");

/** 剥离注释（块 / 行），避免注释里对坏写法的「引用」被误报 */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " "))
    .replace(/(^|[^:])\/\/[^\n]*/g, (m, p1) => p1 + " ".repeat(m.length - p1.length));
}

/** 恒真断言模式（只匹配真代码，注释已剥离） */
const TAUTOLOGY_PATTERNS = [
  /expect\(\s*true\s*\)\s*\.\s*toBe\(\s*true\s*\)/g,
  /expect\(\s*1\s*\)\s*\.\s*toBe\(\s*1\s*\)/g,
  /expect\(\s*true\s*\)\s*\.\s*toBeTruthy\(\s*\)/g,
  /expect\(\s*""\s*\)\s*\.\s*toBe\(\s*""\s*\)/g,
];

/** 解析模块说明符到真实文件（支持目录 index、TS 的 .js 说明符） */
function resolveModuleSpec(fromFile, spec) {
  if (!spec.startsWith(".")) return null; // 裸包名不在检查范围（由 node_modules 保证）
  const base = resolve(dirname(fromFile), spec);
  const stripped = base.replace(/\.(mjs|js)$/, "");
  const cands = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.vue`,
    `${base}.js`,
    join(base, "index.ts"),
    join(base, "index.vue"),
  ];
  if (stripped !== base)
    cands.push(`${stripped}.ts`, `${stripped}.vue`, join(stripped, "index.ts"));
  for (const c of cands) {
    try {
      if (existsSync(c) && statSync(c).isFile()) return c;
    } catch {
      /* ignore */
    }
  }
  return null;
}

let failed = false;
const tautologies = [];
const badMocks = [];
const conditionalAsserts = [];

for (const e of readdirSync(TESTS, { withFileTypes: true })) {
  if (!e.isFile() || !e.name.endsWith(".test.ts")) continue;
  const p = join(TESTS, e.name);
  const raw = readFileSync(p, "utf-8");
  const code = stripComments(raw);
  const codeLines = code.split("\n");
  const rel = `tests/${e.name}`;

  // A. 恒真断言
  for (const re of TAUTOLOGY_PATTERNS) {
    re.lastIndex = 0;
    let m;
    while ((m = re.exec(code)) !== null) {
      const line = code.slice(0, m.index).split("\n").length;
      tautologies.push({ file: rel, line, text: m[0].trim() });
    }
  }

  // B. vi.mock 路径可解析（只检查相对路径；裸包名如 "marked" / "mermaid" 由 node_modules 保证，
  //    且它们常在 optional peer 缺失时被 mock，属正常用法）
  for (const m of raw.matchAll(/vi\.mock\(\s*["']([^"']+)["']/g)) {
    const spec = m[1];
    if (!spec.startsWith(".")) continue;
    if (resolveModuleSpec(p, spec) === null) {
      const line = raw.slice(0, m.index).split("\n").length;
      badMocks.push({ file: rel, line, spec });
    }
  }

  // C. 条件断言（警告级）：`if (xxx.exists()) {` 且块内含 expect
  //    豁免两种合理防御性写法：
  //      ① 有 else 分支（else 内有兜底断言）
  //      ② if 块内只有操作（trigger/emit/赋值），后面紧跟全局组件渲染断言
  for (let i = 0; i < codeLines.length; i++) {
    if (!/if\s*\(([^)]*)\.exists\(\)\s*\)\s*\{/.test(codeLines[i])) continue;
    const window = codeLines.slice(i, i + 12).join("\n");

    // 豁免 ①: 有 else 分支
    if (/^\s*\}\s*else\b/m.test(window)) continue;

    // if 块内是否有 expect
    const braceCloseIdx = codeLines.findIndex((ln, j) => j > i && /^\s*\}\s*$/.test(ln));
    const blockBody = codeLines.slice(i + 1, braceCloseIdx > 0 ? braceCloseIdx : i + 12).join("\n");
    const hasExpectInBlock = /expect\s*\(/.test(blockBody);

    if (!hasExpectInBlock) continue; // 豁免 ②: if 块只有操作，没有 expect

    conditionalAsserts.push({ file: rel, line: i + 1, text: codeLines[i].trim() });
  }
}

for (const t of tautologies) {
  console.error(
    `❌ [test-quality] ${t.file}:${t.line} 恒真断言 \`${t.text}\` —— 该用例结构上不可能失败`,
  );
  failed = true;
}
if (tautologies.length) {
  console.error(
    `   修法：把恒真断言换成验证真实行为的断言；若整段包在 try/catch 里，删掉包装让异常暴露。`,
  );
}

for (const b of badMocks) {
  console.error(
    `❌ [test-quality] ${b.file}:${b.line} vi.mock 路径无法解析：\`${b.spec}\` —— mock 会**静默失效**，测试实际跑的是真依赖`,
  );
  failed = true;
}
if (badMocks.length) {
  console.error(
    `   修法：相对路径按该测试文件所在目录计算（tests/ 在仓库根下，正确写法是 "../src/…"）。`,
  );
}

for (const c of conditionalAsserts) {
  console.warn(
    `⚠️  [test-quality] ${c.file}:${c.line} 条件断言 \`${c.text}\` —— 元素不存在时整块被跳过（空验证）`,
  );
}

console.log(
  `Test-quality guard: ${tautologies.length} tautolog${tautologies.length === 1 ? "y" : "ies"}, ` +
    `${badMocks.length} unresolvable mock(s), ` +
    `${conditionalAsserts.length} conditional assert(s) [warn only]`,
);

if (failed) {
  console.error(
    `\n❌ 测试质量守卫失败：假绿测试会掩盖真实缺陷（本仓已因此漏掉过断言与实现不符的问题）。`,
  );
  process.exit(1);
}
console.log("✅ Test-quality guard passed");
