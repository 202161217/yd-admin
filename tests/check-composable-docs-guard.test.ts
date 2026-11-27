/**
 * check-composable-docs 守卫测试 — 直接执行真实脚本，不复刻判定逻辑。
 *
 * 复刻等于把守卫里的解析分支也抄一遍，两边一起错就永远发现不了。
 */
import { describe, test, expect, afterEach } from "vite-plus/test";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const ROOT = join(import.meta.dirname, "..");
const SCRIPT = join(ROOT, "scripts", "check-composable-docs.js");

function runGuard(script = SCRIPT) {
  try {
    const out = execFileSync(process.execPath, [script], { encoding: "utf8", stdio: "pipe" });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

let fixtureDir = null;

afterEach(() => {
  if (fixtureDir !== null) {
    rmSync(fixtureDir, { recursive: true, force: true });
    fixtureDir = null;
  }
});

/**
 * 在临时目录里搭一份最小仓库布局（`scripts/` + `docs/components/` + `src/composables/`），
 * 守卫按 `import.meta.dirname/..` 解析根目录，所以隔离副本不会读到真实仓库的其它页面。
 * 直接往真实 `docs/components/` 写新文件会与并发运行的其它守卫（check-docs / check-doc-types
 * / check-doc-tables …）抢同一目录，属已知竞态。
 */
function makeFixture(options: { docBody: string; sourceBody?: string }) {
  const dir = mkdtempSync(join(tmpdir(), "yd-composable-docs-"));
  mkdirSync(join(dir, "scripts"), { recursive: true });
  mkdirSync(join(dir, "docs", "components"), { recursive: true });
  mkdirSync(join(dir, "src", "composables"), { recursive: true });
  copyFileSync(SCRIPT, join(dir, "scripts", "check-composable-docs.js"));
  writeFileSync(join(dir, "docs", "components", "use-probe.md"), options.docBody, "utf8");
  if (options.sourceBody !== undefined) {
    writeFileSync(join(dir, "src", "composables", "use-probe.ts"), options.sourceBody, "utf8");
  }
  fixtureDir = dir;
  return join(dir, "scripts", "check-composable-docs.js");
}

describe("check-composable-docs", () => {
  test("真实文档：全部通过（正向对照）", () => {
    const { code, out } = runGuard();
    expect(code).toBe(0);
    expect(out).toContain("Composable-docs guard passed");
  });

  test("真实文档：不再有跳过页（位置参数通道已覆盖 use-form-validate）", () => {
    const { out } = runGuard();
    expect(out).toContain("跳过 0 页");
  });

  // ⚠️ 下面两条也在隔离 fixture 里跑：往真实 `docs/components/` 写探针会被并发的
  //    其它文档守卫（check-docs / check-doc-types / check-doc-tables /
  //    check-doc-slots-methods …）扫到半成品，造成随机失败（第一百零九轮同一类）。

  test("注入幻影返回值 ⇒ 精确报出并 exit 1", () => {
    const script = makeFixture({
      docBody: [
        "# useProbe",
        "",
        "## 返回值",
        "",
        "| 返回         | 类型     | 说明 |",
        "| ------------ | -------- | ---- |",
        "| `ok`         | `boolean`| 成功 |",
        "| `pagination` | `object` | 幻影 |",
        "",
      ].join("\n"),
      sourceBody: "export function useProbe(): { ok: boolean } {\n  return { ok: true };\n}\n",
    });

    const { code, out } = runGuard(script);
    expect(code).toBe(1);
    expect(out).toContain("幻影返回值: pagination");
  });

  test("注入幻影选项 ⇒ 精确报出并 exit 1", () => {
    const script = makeFixture({
      docBody: [
        "# useProbe",
        "",
        "## 选项",
        "",
        "| 选项          | 类型     | 说明 |",
        "| ------------- | -------- | ---- |",
        "| `a`           | `number` | 甲   |",
        "| `defaultQuery`| `object` | 幻影 |",
        "",
        "## 返回值",
        "",
        "| 返回 | 类型      | 说明 |",
        "| ---- | --------- | ---- |",
        "| `ok` | `boolean` | 成功 |",
        "",
      ].join("\n"),
      sourceBody:
        "export function useProbe(a: number): { ok: boolean } {\n  return { ok: true };\n}\n",
    });

    const { code, out } = runGuard(script);
    expect(code).toBe(1);
    expect(out).toContain("幻影选项: defaultQuery");
  });

  test("位置参数式组合式函数：文档参数名写错 ⇒ 报幻影（不跳过）", () => {
    const script = makeFixture({
      docBody: [
        "# useProbe",
        "",
        "## 选项",
        "",
        "| 参数   | 类型     | 说明 |",
        "| ------ | -------- | ---- |",
        "| `a`    | `number` | 甲   |",
        "| `ghost`| `string` | 幻影 |",
        "",
      ].join("\n"),
      sourceBody:
        "export function useProbe(a: number, b: string): { ok: boolean } {\n  return { ok: true };\n}\n",
    });

    const { code, out } = runGuard(script);
    expect(code).toBe(1);
    expect(out).toContain("幻影选项: ghost");
    expect(out).toContain("实现侧实际有: a, b");
  });

  test("位置参数式组合式函数：参数名全部一致 ⇒ 通过（正对照）", () => {
    const script = makeFixture({
      docBody: [
        "# useProbe",
        "",
        "## 选项",
        "",
        "| 参数   | 类型     | 说明 |",
        "| ------ | -------- | ---- |",
        "| `a`    | `number` | 甲   |",
        "| `b`    | `string` | 乙   |",
        "",
        "## 返回值",
        "",
        "| 返回 | 类型      | 说明 |",
        "| ---- | --------- | ---- |",
        "| `ok` | `boolean` | 成功 |",
        "",
      ].join("\n"),
      sourceBody:
        "export function useProbe(a: number, b: string): { ok: boolean } {\n  return { ok: true };\n}\n",
    });

    const { code, out } = runGuard(script);
    expect(code).toBe(0);
    expect(out).toContain("0 处幻影");
    expect(out).toContain("跳过 0 页");
  });

  test("解析不出实现侧时必须计入跳过并上报，而不是静默通过", () => {
    // 只有文档页、没有对应源码 ⇒ 跳过；跳过的页名必须出现在明细里
    const script = makeFixture({
      docBody: "# useProbe\n\n## 选项\n\n| 参数 | 类型 |\n| --- | --- |\n| `a` | `n` |\n",
    });

    const { code, out } = runGuard(script);
    expect(code).toBe(0);
    expect(out).toContain("跳过 1 页");
    expect(out).toContain("跳过明细");
    expect(out).toContain("use-probe");
  });

  test("真实 use-form-validate 的参数表已被纳入比对（不再是跳过页）", () => {
    // 只读断言：不写真实 `docs/components/`，靠「比对张数」与「跳过页数」证明这一页
    // 真的进了比对。第一百二十五轮它被整页跳过（列的是位置参数、守卫只认 Options 接口），
    // 于是参数名写错也永远通过。
    const { code, out } = runGuard();
    expect(code).toBe(0);
    expect(out).toContain("8 张表比对");
    expect(out).toContain("跳过 0 页");
    // 顺带确认该页确实是位置参数式（否则上面的数字可能因别的原因变化）
    const src = readFileSync(join(ROOT, "src", "composables", "use-form-validate.ts"), "utf8");
    expect(src).not.toContain("UseFormValidateOptions");
  });
});
