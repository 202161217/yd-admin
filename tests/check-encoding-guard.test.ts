import { describe, test, expect } from "vite-plus/test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * `check-encoding.js` 的 GBK 往返检测（v2）。
 *
 * 存在理由：v1 只认 3 个固定标点序列，于是 `menu.vue` 的**整个 Props 接口
 * 17 处中文注释**长期漏网 —— 它们会原样进入 `dist/*.d.ts`，消费者在 IDE 里
 * 悬停每个 prop 看到的都是乱码。v2 改为「按 GBK 反查字节 → 严格 UTF-8 解码」。
 *
 * 这里直接调用真实守卫可执行文件（而不是复刻一份判定逻辑），因为判定链上有两处
 * 只有真跑才暴露的坑：① 按 CJK 区间切段会把损坏串劈成两半（`€` 落在区间外）；
 * ② `€` 反查回来是 `A2 E3` 而非原始 `80`，字节对不齐导致严格解码失败，
 * 必须去掉末尾 1~2 字节重试。复刻逻辑等于把 bug 也复刻一遍。
 */
const ROOT = resolve(import.meta.dirname, "..");
const GUARD = join(ROOT, "scripts", "check-encoding.js");

function runGuard(extraArgs: string[] = []) {
  try {
    return {
      code: 0,
      out: execFileSync(process.execPath, [GUARD, ...extraArgs], { encoding: "utf8" }),
    };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

/** 把真实中文按「UTF-8 字节 → GBK 解码」处理，得到与线上事故同形的乱码 */
function toGbkMojibake(text: string): string {
  return new TextDecoder("gbk").decode(new TextEncoder().encode(text));
}

/**
 * 探针落在**独立临时根**的 `scripts/` 下（`--root=<dir>`），不碰真实仓库：
 * 本守卫的扫描根包含 `scripts`，探针写进真实目录会被并发扫描的同族守卫读到
 * 半成品，中断时还会永久留在被跟踪文件里（2026-11-25 实测同类事故）。
 * 守卫按 `relative(root, file)` 报路径，隔离后报告里仍是 `scripts/<name>` 这一形态。
 */
function withProbe(name: string, content: string, fn: (args: string[]) => void) {
  const dir = mkdtempSync(join(tmpdir(), "yd-encoding-"));
  mkdirSync(join(dir, "scripts"), { recursive: true });
  writeFileSync(join(dir, "scripts", name), content, "utf8");
  try {
    fn([`--root=${dir}`]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("check-encoding.js — 自检", () => {
  test("仓库当前状态干净（0 处损坏）", () => {
    const { code, out } = runGuard();
    expect(out).toContain("Encoding guard passed");
    expect(code).toBe(0);
  });

  test("注入 GBK 乱码后守卫失败，并报出还原文本", () => {
    const mojibake = toGbkMojibake("\u7011\u5e03\u6d41\u5e03\u5c40");
    withProbe("_encoding-probe.md", `# \u63a2\u9488\n\n${mojibake}\n`, (args) => {
      const { code, out } = runGuard(args);
      expect(code).toBe(1);
      expect(out).toContain("GBK mojibake");
      // 还原结果应含「瀑布」（末字可能因 trim 略有偏差，只校验稳定前缀）
      expect(out).toContain("\u7011\u5e03");
    });
  });

  test("正常中文不误报（正向对照）", () => {
    withProbe(
      "_encoding-probe-ok.md",
      "# \u63a2\u9488\n\n\u7011\u5e03\u6d41\u5e03\u5c40 / \u4efb\u52a1\u770b\u677f / \u8ba1\u7b97\u5f53\u524d\u4f7f\u7528\u7684\u83dc\u5355\u9879\u5217\u8868\n",
      (args) => {
        const { code, out } = runGuard(args);
        expect(code).toBe(0);
        expect(out).toContain("Encoding guard passed");
      },
    );
  });

  test("U+FFFD 替换字符同样被拦下", () => {
    withProbe(
      "_encoding-probe-fffd.md",
      `# \u63a2\u9488\n\n${String.fromCodePoint(0xfffd)}\n`,
      (args) => {
        const { code, out } = runGuard(args);
        expect(code).toBe(1);
        expect(out).toContain("U+FFFD");
      },
    );
  });

  test("文件首部的 BOM 被拦下（会在拼接产物里变成中间字符）", () => {
    // 单文件开头的 U+FEFF 浏览器会静态忽略，所以这里很容易被当成「无害」放过；
    // 但 build-styles.mjs 会把 tokens/*.css 按 @import 拼成 dist/tokens.css，
    // 带 BOM 的分片会让 U+FEFF 落在产物**中间** —— 那是一个非 ASCII 码点，
    // 会被拼进下一条规则的 ident，使该规则永不匹配。实测（未剥 BOM 时）
    // dist/tokens.css 出现 `/* tokens/shadow.css */\n\xEF\xBB\xBF/**…`。
    withProbe("_encoding-probe-bom.md", "\uFEFF\u63a2\u9488", (args) => {
      const { code, out } = runGuard(args);
      expect(code).toBe(1);
      expect(out).toContain("BOM (U+FEFF)");
    });
  });

  test("正文中间的 U+FEFF 不算 BOM（只有文件首字符才是）", () => {
    // 负向对照：若判定写成 line.includes("\uFEFF")，正文里合法出现的
    // 零宽不换行空格（emoji ZWJ 序列等）会被误报。
    withProbe(
      "_encoding-probe-mid.md",
      "# \u63a2\u9488\n\n\u4e2d\u95f4\u5d4c\u5165\uFEFF\u4f46\u4e0d\u5728\u9996\u4f4d\n",
      (args) => {
        const { code, out } = runGuard(args);
        expect(out).not.toContain("BOM (U+FEFF)");
        expect(code).toBe(0);
      },
    );
  });
});
