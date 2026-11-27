/**
 * `check-doc-types` E 通道（签名内类型标注）的守卫测试。
 *
 * E 通道解决的是 C 通道的结构盲区：C 的 `ANNOTATION_RE` 要求反引号内**整格**
 * 恰是 `Name` 或 `Name[]`，而事件表「参数」列与方法表「签名」列写的是完整签名
 * （`(node: TreeNodeType, position: DropPosition)`），整格永不匹配。于是签名里
 * 出现的类型名从未被解析 —— 实测 `docs/components/tree-node.md` 的 `drop`
 * 事件标注 `DropPosition`，源码里根本没有这个类型（用内联联合字面量），
 * 消费者照抄 `import type { DropPosition } from "yd-admin"` 必然 TS2614，
 * 而守卫当时报「0 unresolvable」。
 *
 * 与 `tests/check-encoding-guard.test.ts` 同策略：直接调用**真实守卫可执行文件**，
 * 不在这里复刻判定逻辑 —— 复刻等于把正则的坑再踩一遍。
 *
 * ⚠️ 写入型用例跑在**独立临时 docs 目录**（守卫的 `--docs-dir=<dir>`）。
 * 往真实 `docs/components/*.md` 注入虚构类型名时，并发的本文件同类用例与
 * `guard-scan-race-robustness.test.ts` 的对照组会读到对方注入的内容，全量跑
 * 随机变红；更糟的是还剩一次 SIGKILL 把探针永久留在源码里（实测
 * `login.md` 的 `BogusLoginPayloadXyz`）。`src/` 仍读真实仓库 —— 导出闭包
 * 是「守卫要断言的事实」本身，不能替换。
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, test } from "vite-plus/test";

const ROOT = resolve(import.meta.dirname, "..");
const GUARD = join(ROOT, "scripts", "check-doc-types.js");

function runGuard(extraArgs: string[] = []): { status: number; out: string } {
  try {
    const out = execFileSync(process.execPath, [GUARD, ...extraArgs], {
      encoding: "utf-8",
      stdio: "pipe",
    });
    return { status: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { status: err.status ?? 1, out: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}

const fixtureDirs: string[] = [];

afterEach(() => {
  while (fixtureDirs.length) {
    rmSync(fixtureDirs.pop()!, { recursive: true, force: true });
  }
});

/**
 * 建一个只含被注入页面的临时 docs 目录。
 * 守卫按 `import.meta.dirname/..` 解析 `src/`（真实仓库），只把 `docs/` 换掉。
 */
function docsFixture(relPath: string, body: string): string {
  const dir = mkdtempSync(join(tmpdir(), "yd-doc-types-"));
  const abs = join(dir, relPath);
  mkdirSync(join(abs, ".."), { recursive: true });
  writeFileSync(abs, body, "utf-8");
  fixtureDirs.push(dir);
  return `--docs-dir=${dir}`;
}

describe("check-doc-types E 通道（签名内类型标注）", () => {
  test("正向对照：仓库当前状态通过，且签名标注确实被扫描", () => {
    const { status, out } = runGuard();
    expect(status).toBe(0);
    // 数量必须 > 0 —— 否则「0 unresolvable」只是「一个都没扫」的同义词
    const m = out.match(/(\d+) signature annotations/);
    expect(m).not.toBeNull();
    expect(Number(m![1])).toBeGreaterThan(0);
  });

  test("事件表签名里出现虚构类型名时报红", () => {
    const arg = docsFixture(
      "components/tree-node.md",
      [
        "# treeNode",
        "",
        "## 事件",
        "",
        "| 事件名 | 参数 | 说明 |",
        "| --- | --- | --- |",
        "| drop | `(node: TreeNodeType, position: BogusDropPositionXyz)` | x |",
        "",
      ].join("\n"),
    );
    const { status, out } = runGuard([arg]);
    expect(status).toBe(1);
    expect(out).toContain("BogusDropPositionXyz");
    // 正向对照：同页里真实存在的类型名不得被误报
    expect(out).not.toContain("TreeNodeType");
  });

  test("方法表签名里出现虚构类型名时报红（不限事件表）", () => {
    const arg = docsFixture(
      "components/login.md",
      [
        "# login",
        "",
        "## 方法",
        "",
        "| 方法 | 签名 | 说明 |",
        "| --- | --- | --- |",
        "| submit | `(data: BogusLoginPayloadXyz)` | x |",
        "",
      ].join("\n"),
    );
    const { status, out } = runGuard([arg]);
    expect(status).toBe(1);
    expect(out).toContain("BogusLoginPayloadXyz");
  });

  test("Web 内建类型（MouseEvent / FocusEvent …）不算缺陷", () => {
    const { status, out } = runGuard();
    expect(status).toBe(0);
    expect(out).not.toContain("MouseEvent");
    expect(out).not.toContain("FocusEvent");
    expect(out).not.toContain("ScrollToOptions");
  });

  test("子路径导出的类型不算缺陷（stores/chat 不进主 barrel 是有意设计）", () => {
    const { status, out } = runGuard();
    expect(status).toBe(0);
    // chat-store.md 的 Promise<ChatStoreImportResult> 走 yd-admin/stores/chat
    expect(out).not.toContain("ChatStoreImportResult");
  });

  test("同一份文档改回真实类型名后通过 —— 证明失败来自注入而非环境", () => {
    const bogus = docsFixture(
      "components/tree-node.md",
      "## 事件\n\n| 事件名 | 参数 | 说明 |\n| --- | --- | --- |\n| drop | `(node: TreeNodeType, position: BogusDropPositionXyz)` | x |\n",
    );
    expect(runGuard([bogus]).status).toBe(1);

    const clean = docsFixture(
      "components/tree-node.md",
      '## 事件\n\n| 事件名 | 参数 | 说明 |\n| --- | --- | --- |\n| drop | `(node: TreeNodeType, position: "before" | "after")` | x |\n',
    );
    expect(runGuard([clean]).status).toBe(0);
  });
});
