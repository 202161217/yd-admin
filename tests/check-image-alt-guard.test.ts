/**
 * `check-image-alt.js` 的行为测试。
 *
 * 直接调用真实可执行文件，不复刻判定逻辑 —— 守卫自带三类解析细节：
 * 注释剥离、多行开标签匹配、字符串模板跳过；复刻等于把它们再抄一遍。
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
const GUARD = resolve(ROOT, "scripts", "check-image-alt.js");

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
function withProbe(files, extraArgs = []) {
  const dir = mkdtempSync(join(tmpDir, "case-"));
  for (const [name, body] of files) writeFileSync(join(dir, name), body, "utf-8");
  return runGuard([`--src-dir=${dir}`, ...extraArgs]);
}

beforeEach(() => {
  tmpDir = mkdtempSync(join(tmpdir(), "img-alt-"));
});
afterEach(() => {
  try {
    rmSync(tmpDir, { recursive: true, force: true });
  } catch {
    /* 已删除 */
  }
});

describe("check-image-alt 守卫", () => {
  test("基线（当前仓库 src/）通过", () => {
    const result = runGuard();
    expect(result.code).toBe(0);
    expect(result.out).toContain("Image-alt guard passed");
  });

  test("模板 <img> 缺 alt 时失败，报出文件与行号", () => {
    const result = withProbe([
      ["probe.vue", `<template><div><img src="x.png" /></div></template>`],
    ]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("缺少 alt");
    expect(result.out).toContain("probe.vue:1");
  });

  test('正向对照：alt="" 与 :alt="x" 都通过', () => {
    const result = withProbe([
      [
        "probe.vue",
        `<template><div><img src="a.png" alt="" /><img src="b.png" :alt="name" /></div></template>`,
      ],
    ]);
    expect(result.code).toBe(0);
  });

  test("多行开标签也能完整匹配（属性换行不丢）", () => {
    const result = withProbe([
      ["probe.vue", `<template><img\n  src="x.png"\n  class="pic"\n/></template>`],
    ]);
    expect(result.code).toBe(1);
    expect(result.out).toContain("probe.vue:1");
  });

  test('.ts 渲染函数 h("img", { ... }) 无 alt 时失败，有 alt 时通过', () => {
    const bad = withProbe([
      ["probe.ts", `import { h } from "vue";\nexport const r = () => h("img", { src: "x" });\n`],
    ]);
    expect(bad.code).toBe(1);
    expect(bad.out).toContain("h() 渲染函数");

    const good = withProbe([
      [
        "probe.ts",
        `import { h } from "vue";\nexport const r = () => h("img", { src: "x", alt: "" });\n`,
      ],
    ]);
    expect(good.code).toBe(0);
  });

  test("注释里的 <img> 不算违规（JSDoc / HTML 注释 / 行注释）", () => {
    const result = withProbe([
      [
        "probe.vue",
        `<template><!-- <img src="x.png" /> --><div /></template>\n` +
          `<script setup lang="ts">\n` +
          `// 不要把用户输入拼进 <img onerror>\n` +
          `/* 参考 <img src="y.png"> 的写法 */\n` +
          `</script>`,
      ],
    ]);
    expect(result.code).toBe(0);
  });

  test("字符串模板拼装计为跳过，而非失败也非静默", () => {
    const result = withProbe([["probe.ts", "export const t = (a: string) => `<img${a}>`;\n"]]);
    expect(result.code).toBe(0);
    expect(result.out).toContain("跳过");
  });
});
