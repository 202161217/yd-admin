/**
 * `check-doc-defaults.js` 的行为测试。
 *
 * 直接调用真实可执行文件，不复刻判定逻辑 —— 复刻等于把「括号匹配、表格解析、
 * 字面量归一」这些实现细节也复制一遍，守卫改了两边就会漂移。
 */
import { describe, test, expect, beforeEach, afterEach } from "vite-plus/test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const GUARD = resolve(ROOT, "scripts", "check-doc-defaults.js");

function runGuard(extraArgs: string[] = []) {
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

/**
 * 注意：守卫按 `.vue` 的**文件名**匹配同名 md 页（`_probe-doc-defaults.vue` ↔
 * `_probe-doc-defaults.md`），因此两个探针必须用同一个 base name。
 * 组件名映射会得到 `Yd_probe-doc-defaults` 这种怪名字，但那条映射只用于
 * 其他路径，这里靠 `basename === base` 那一条命中。
 *
 * ⚠️ 探针写在**独立临时目录**里（`--src-dir` / `--docs-dir`），不碰真实
 * `src/components` 与 `docs/components`：这两个目录同时被 check-registration /
 * check-prop-drift / check-doc-tables 等守卫枚举，写进去会让它们读到半成品；
 * 中断时探针还会永久留在被跟踪文件里（2026-11-25 实测同类事故）。
 */
function withProbe(vueBody, mdBody, fn) {
  const srcDir = mkdtempSync(join(tmpdir(), "yd-doc-defaults-src-"));
  const docsDir = mkdtempSync(join(tmpdir(), "yd-doc-defaults-docs-"));
  writeFileSync(join(srcDir, "_probe-doc-defaults.vue"), vueBody, "utf-8");
  writeFileSync(join(docsDir, "_probe-doc-defaults.md"), mdBody, "utf-8");
  try {
    return fn([`--src-dir=${srcDir}`, `--docs-dir=${docsDir}`]);
  } finally {
    rmSync(srcDir, { recursive: true, force: true });
    rmSync(docsDir, { recursive: true, force: true });
  }
}

const VUE_OK = `<script setup lang="ts">
interface Props {
  size?: "small" | "large";
  count?: number;
  visible?: boolean;
  factory?: string[];
  i18nText?: string;
}
const props = withDefaults(defineProps<Props>(), {
  size: "small",
  count: 5,
  visible: true,
  factory: () => [],
  i18nText: "",
});
</script>
<template><div>{{ props.size }}</div></template>
`;

const MD_OK = `# Probe

| 属性名    | 类型                  | 默认值        | 说明                 |
| --------- | --------------------- | ------------- | -------------------- |
| size      | \`"small" \\| "large"\` | \`'small'\`     | 尺寸                 |
| count     | \`number\`              | \`5\`           | 数量                 |
| visible   | \`boolean\`             | \`true\`        | 可见                 |
| factory   | \`string[]\`            | \`[]\`          | 工厂（非字面量跳过） |
| i18nText  | \`string\`              | \`''\`（i18n）  | 空串回落 i18n        |
`;

let baseline;
beforeEach(() => {
  baseline = runGuard();
});
afterEach(() => {
  if (baseline.code !== 0) {
    throw new Error(`基线不绿：${baseline.out}`);
  }
});

describe("check-doc-defaults guard", () => {
  test("基线：真实文档全绿", () => {
    expect(baseline.code).toBe(0);
    expect(baseline.out).toContain("Doc-defaults guard passed");
  });

  test("正向对照：探针文档与源码一致时不报错", () => {
    withProbe(VUE_OK, MD_OK, (args) => {
      const r = runGuard(args);
      expect(r.code).toBe(0);
      // 探针被真实扫描到（属性表数 +1），而不是「文件没被识别所以没报错」
      expect(r.out).toMatch(/\d+ 张属性表/);
    });
  });

  test("负向：数字默认值写错 → 精确报出文件名与行号", () => {
    const bad = MD_OK.replace("| `5`           |", "| `6`           |");
    withProbe(VUE_OK, bad, (args) => {
      const r = runGuard(args);
      expect(r.code).toBe(1);
      expect(r.out).toContain("_probe-doc-defaults.md");
      expect(r.out).toContain("count");
      expect(r.out).toContain("6");
      expect(r.out).toContain("5");
    });
  });

  test("负向：布尔默认值写错 → 报错", () => {
    const bad = MD_OK.replace("| `true`        |", "| `false`       |");
    withProbe(VUE_OK, bad, (args) => {
      const r = runGuard(args);
      expect(r.code).toBe(1);
      expect(r.out).toContain("visible");
    });
  });

  test("负向：源码留空串回落 i18n、文档写死中文 → 报错（本轮真实缺陷形态）", () => {
    const bad = MD_OK.replace("| `''`（i18n）  |", "| `'水印'`      |");
    withProbe(VUE_OK, bad, (args) => {
      const r = runGuard(args);
      expect(r.code).toBe(1);
      expect(r.out).toContain("i18nText");
      expect(r.out).toContain("水印");
    });
  });

  test("非字面量一侧跳过：函数工厂默认值不参与比对", () => {
    // factory 文档写 []，源码是 () => []；两边都被解析成「非字面量」应跳过，
    // 因此即便把文档写成别的数组也不应报错（宁可漏报不误报）。
    const weird = MD_OK.replace("| `[]`          |", "| `['a']`       |");
    withProbe(VUE_OK, weird, (args) => {
      const r = runGuard(args);
      expect(r.code).toBe(0);
    });
  });

  test("文档写『—』表示无默认值：源码有默认值时也跳过（不误报）", () => {
    // 这是有意的保守口径：`—` 可能表达「不传即可」，与字面量默认值不冲突。
    const dash = MD_OK.replace("| `5`           |", "| —             |");
    withProbe(VUE_OK, dash, (args) => {
      const r = runGuard(args);
      expect(r.code).toBe(0);
    });
  });
});
