import { describe, test, expect } from "vite-plus/test";
import { execFileSync } from "node:child_process";
import { writeFileSync, rmSync } from "node:fs";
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

function runGuard() {
  try {
    return { code: 0, out: execFileSync(process.execPath, [GUARD], { encoding: "utf8" }) };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

/** 把真实中文按「UTF-8 字节 → GBK 解码」处理，得到与线上事故同形的乱码 */
function toGbkMojibake(text: string): string {
  return new TextDecoder("gbk").decode(new TextEncoder().encode(text));
}

/** 守卫只扫仓库固定目录，因此探针必须落在 scripts/ 下，测完删除 */
function withProbe(name: string, content: string, fn: () => void) {
  const probe = join(ROOT, "scripts", name);
  writeFileSync(probe, content, "utf8");
  try {
    fn();
  } finally {
    rmSync(probe, { force: true });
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
    withProbe("_encoding-probe.md", `# \u63a2\u9488\n\n${mojibake}\n`, () => {
      const { code, out } = runGuard();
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
      () => {
        const { code, out } = runGuard();
        expect(code).toBe(0);
        expect(out).toContain("Encoding guard passed");
      },
    );
  });

  test("U+FFFD 替换字符同样被拦下", () => {
    withProbe(
      "_encoding-probe-fffd.md",
      `# \u63a2\u9488\n\n${String.fromCodePoint(0xfffd)}\n`,
      () => {
        const { code, out } = runGuard();
        expect(code).toBe(1);
        expect(out).toContain("U+FFFD");
      },
    );
  });
});
