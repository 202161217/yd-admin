/**
 * `check-transition-names.js` 的行为测试。
 *
 * 直接调用真实可执行文件，不复刻判定逻辑 —— 过渡名的两处采集侧（模板的
 * `name="…"`、`.ts` 渲染函数的 `h(Transition, { name })`）都有各自的解析坑，
 * 复刻等于把它们再抄一遍。
 *
 * 写入型用例全部跑在**独立临时目录**（`--src-dir=<tmp>`）。原因见 AGENTS.md
 * 第一百七十四轮记录：往真实 `src/` 写探针时，其他守卫的「目录枚举 → 逐文件
 * 读取」窗口会读到半成品，全量并发下随机 ENOENT / 假违例。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { execFileSync } from "node:child_process";
import { writeFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const GUARD = resolve(ROOT, "scripts", "check-transition-names.js");

let tmpDir;

function runGuard(extraArgs = []) {
  try {
    const out = execFileSync(process.execPath, [GUARD, ...extraArgs], {
      cwd: ROOT,
      encoding: "utf-8",
    });
    return { code: 0, out };
  } catch (e) {
    return { code: e.status, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

/** 在隔离目录里写探针并跑守卫，跑完整个目录删掉。 */
function withProbe(files) {
  const dir = mkdtempSync(join(tmpDir, "case-"));
  for (const [name, body] of files) writeFileSync(join(dir, name), body, "utf-8");
  return runGuard([`--src-dir=${dir}`]);
}

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "trans-name-"));
});
afterEach(() => {
  try {
    rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    /* 已删除 */
  }
});

describe("check-transition-names 守卫", () => {
  test("基线（当前仓库 src/）通过", () => {
    const result = runGuard();
    expect(result.code).toBe(0);
    expect(result.out).toContain("过渡名检查通过");
  });

  test("过渡名缺规则时失败，报出名字与来源文件", () => {
    const result = withProbe([
      ["probe.vue", `<template><Transition name="yd-probe-missing"><i /></Transition></template>`],
    ]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("yd-probe-missing");
    expect(result.out).toContain("probe.vue");
  });

  test("正向对照：同名规则存在时通过", () => {
    const result = withProbe([
      ["probe.vue", `<template><Transition name="yd-probe-ok"><i /></Transition></template>`],
      ["probe.css", `.yd-probe-ok-enter-active { opacity: 0; }\n`],
    ]);
    expect(result.code).toBe(0);
  });

  test("规则写在 .vue 的 <style> 块里同样算定义（tree-select 的真实形态）", () => {
    const result = withProbe([
      [
        "probe.vue",
        `<template><Transition name="yd-probe-sfc"><i /></Transition></template>\n` +
          `<style>.yd-probe-sfc-enter-active { opacity: 0; }</style>`,
      ],
    ]);
    expect(result.code).toBe(0);
  });

  test(".ts 渲染函数里的 h(Transition, { name }) 也在扫描范围内", () => {
    const result = withProbe([
      [
        "probe.ts",
        `import { h, Transition } from "vue";\n` +
          `export const render = () => h(Transition, { name: "yd-probe-ts-missing" }, () => h("i"));\n`,
      ],
    ]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("yd-probe-ts-missing");
  });

  test("第二通道：BEM 元素名当过渡名直接失败", () => {
    const result = withProbe([
      [
        "probe.css",
        `.yd-probe__panel-enter-active { opacity: 0; }\n.yd-probe__panel-leave-to { opacity: 0; }\n`,
      ],
    ]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("yd-probe__panel");
    expect(result.out).toContain("probe.css");
  });

  test("CSS 有规则但无人使用只报告、不失败（消费者自建 Transition 的入口）", () => {
    const result = withProbe([["probe.css", `.yd-probe-unused-enter-active { opacity: 0; }\n`]]);
    expect(result.code).toBe(0);
  });
});
