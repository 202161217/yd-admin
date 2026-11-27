import { describe, test, expect, afterAll } from "vite-plus/test";
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

/**
 * `check-doc-event-payload.mjs` 的两条扩展通道（2026-11-23 第九十六轮）。
 *
 * 原守卫只比对「文档与源码都判得出类型族」的事件，两侧任一为 `unknown` 就跳过。
 * 实测这条跳过规则吞掉了两类真缺陷：
 *
 *  ① **文档写「无参数」、源码却传载荷**（`image.load` / `image.error` / `image.click`）。
 *     文档写 `-` → `typeFamily` 返回 `unknown` → 直接 `continue`，消费者照文档写
 *     无参回调，永远拿不到原生 Event。
 *  ② **文档写有参、源码是零参签名**。`srcEventTypes` 的正则要求第二个参数存在，
 *     零参签名压根不入表 → `if (!srcType) continue` 把事件当作「源码没声明」而放过。
 *
 * 本测试直接调用真实守卫可执行文件（不复刻判定逻辑）：判定链上有两处只有真跑才暴露 ——
 *  `Event` 这个裸类型名不匹配后缀式正则（`[A-Z][A-Za-z]*(?:Event|…)` 要求前缀至少
 *  一个字母），修 `typeFamily` 之前 `srcFamily` 同样是 `unknown`，两侧都跳过。
 *
 * ⚠️ **写入型用例跑在独立的临时 `docs/` 里**（`--docs-dir=<dir>`），不碰真实文档。
 * 首版直接把探针改写进 `docs/components/{image,split,upload}.md`，与同时枚举
 * `docs/**` 的其余守卫（`check-doc-slots-methods` / `check-doc-defaults` /
 * `check-doc-tables`）互相踩；更严重的是**中断即永久污染** —— 2026-11-25 实测
 * `upload.md` 的 `progress` 参数列残留成 `(file: string, percent: number)`，
 * 于是「当前仓库通过」这条正向对照在后续全量跑里单红（看起来像源码回归）。
 */
const ROOT = resolve(import.meta.dirname, "..");
const GUARD = join(ROOT, "scripts", "check-doc-event-payload.mjs");
const REAL_DOCS = join(ROOT, "docs", "components");

/** 临时 docs 目录：只放被测页面的副本，守卫的同名回落（byBase）负责找到源码组件 */
const TMP_DOCS = mkdtempSync(join(tmpdir(), "yd-doc-event-payload-"));
mkdirSync(TMP_DOCS, { recursive: true });

afterAll(() => {
  rmSync(TMP_DOCS, { recursive: true, force: true });
});

function runGuard(docsDir?: string) {
  const args = docsDir ? [GUARD, `--docs-dir=${docsDir}`] : [GUARD];
  try {
    return { code: 0, out: execFileSync(process.execPath, args, { encoding: "utf8" }) };
  } catch (err) {
    const e = err as { status?: number; stdout?: string; stderr?: string };
    return { code: e.status ?? 1, out: `${e.stdout ?? ""}${e.stderr ?? ""}` };
  }
}

/** 在临时目录里写入一份改过的页面副本（真实文档全程只读），测完删除 */
function withPatchedDoc(page: string, patch: (text: string) => string, fn: (dir: string) => void) {
  const original = readFileSync(join(REAL_DOCS, page), "utf8");
  const patched = patch(original);
  expect(patched).not.toBe(original);
  const dir = mkdtempSync(join(TMP_DOCS, "case-"));
  const target = join(dir, page);
  writeFileSync(target, patched, "utf8");
  try {
    fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

describe("check-doc-event-payload 守卫", () => {
  test("当前仓库通过（正向对照）", () => {
    const { code, out } = runGuard();
    expect(out).toContain("Doc event payload guard passed");
    expect(code).toBe(0);
  });

  test("文档把有载荷事件写成 `-` 时必须报错", () => {
    withPatchedDoc(
      "image.md",
      (t) => t.replace("| load   | `(event: Event)`", "| load   | -"),
      (dir) => {
        const { code, out } = runGuard(dir);
        expect(code).toBe(1);
        expect(out).toContain("image.md");
        expect(out).toContain("load");
        expect(out).toContain("文档=none");
      },
    );
  });

  test("文档给零参事件编造载荷时必须报错", () => {
    withPatchedDoc(
      "split.md",
      (t) => t.replace("| drag-start        | `—`", "| drag-start        | `(e: MouseEvent)`"),
      (dir) => {
        const { code, out } = runGuard(dir);
        expect(code).toBe(1);
        expect(out).toContain("split.md");
        expect(out).toContain("drag-start");
        expect(out).toContain("源码=none");
      },
    );
  });

  test("多参数事件的首参类型错误必须被抓到", () => {
    withPatchedDoc(
      "upload.md",
      (t) => t.replace("`(file, percent: number)`", "`(file: string, percent: number)`"),
      (dir) => {
        const { code, out } = runGuard(dir);
        expect(code).toBe(1);
        expect(out).toContain("upload.md");
        expect(out).toContain("progress");
        expect(out).toContain("文档=primitive");
        expect(out).toContain("源码=object");
      },
    );
  });

  test("还原后重新通过", () => {
    const { code } = runGuard();
    expect(code).toBe(0);
  });
});
