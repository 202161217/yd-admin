/**
 * 全仓扫描型守卫在「目录枚举之后、文件读取之前」遇到文件消失时必须跳过而非崩溃。
 *
 * 缺陷背景（第一百零九轮）：`pnpm test` 全量并发（`maxWorkers: 3`）时，
 * `check-doc-defaults-guard.test.ts` 会往 `docs/components/` 与
 * `src/components/base/button/` 写临时探针文件、用完即删；与此同时
 * `doc-types-signature-guard.test.ts` 启动真实守卫扫描 `docs/**`。若删除正好落在
 * 「枚举到 → 读取前」的窗口里，守卫直接抛
 * `Error: ENOENT: no such file or directory` 并 exit 1 —— **实测在全量测试里
 * 真实复现**（606 文件中 1 个失败，失败输出含 `docs\components\_probe-doc-defaults.md`）。
 *
 * 这类崩溃不是「发现缺陷」，而是把测试基建的竞态伪装成守卫失败。
 * 判据：文件在扫描窗口内消失 ⇒ 它不属于当前仓库快照 ⇒ 跳过。
 *
 * ⚠️ 测试策略与两次失败尝试（保留记录，避免以后重蹈）：
 *  - 只有 `check-doc-types` 有**真机证据**，用错相双循环制造窗口可稳定命中
 *    （已负向验证：撤销容错后精确变红，三次连跑稳定）。
 *  - 其余三个守卫的窗口无法用任何延迟/抖动稳定命中（实测：1ms/2ms 双循环约 20%
 *    命中率；30~60ms 延迟 0%；220~340ms 延迟 0% —— Node 冷启动就占 200ms，
 *    守卫总耗时 359ms，相位极难对齐）。**不为它们编造时序博弈**，改为静态断言
 *    源码保留了容错结构 —— 这能精确区分「有容错 / 无容错」，且永不假绿。
 */
import { describe, test, expect } from "vite-plus/test";
import { execFileSync, spawn } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const DOC_TYPES = resolve(ROOT, "scripts", "check-doc-types.js");
const INTERACTIVE = resolve(ROOT, "scripts", "check-interactive-roles.js");
const EVENT_PAYLOAD = resolve(ROOT, "scripts", "check-doc-event-payload.mjs");
const DOC_DEFAULTS = resolve(ROOT, "scripts", "check-doc-defaults.js");
const DOC_SLOTS_METHODS = resolve(ROOT, "scripts", "check-doc-slots-methods.js");

// ⚠️ 抖动只发生在**独立临时 docs 目录**里（`--docs-dir=<dir>`），真实 `docs/` 与
// `src/` 全程只读。首版把探针写进真实 `docs/components` + `src/components/base/button`，
// 崩溃或被打断时最多留下 3 个被跟踪文件里的残留（2026-11-25 实测同类事故导致全量测试单红）。
// 隔离后窗口仍在：删除者与被扫描的临时 docs 目录是同一批文件，
// 「枚举到 → 读取前」的竞态形态与真机一致。

const MD_BODY = [
  "# Probe",
  "",
  "## 事件",
  "",
  "| 事件名 | 参数 | 说明 |",
  "| --- | --- | --- |",
  "| select | `(node: TreeNodeType)` | x |",
  "",
  "| 属性名 | 类型 | 默认值 | 说明 |",
  "| --- | --- | --- | --- |",
  "| size | `\"small\"` | `'small'` | x |",
  "",
].join("\n");

function runGuard(script: string, extraArgs: string[] = []): { status: number; out: string } {
  try {
    const out = execFileSync(process.execPath, [script, ...extraArgs], {
      cwd: ROOT,
      encoding: "utf-8",
    });
    return { status: 0, out };
  } catch (e) {
    const err = e as { status?: number; stdout?: string; stderr?: string };
    return { status: err.status ?? 1, out: `${err.stdout ?? ""}${err.stderr ?? ""}` };
  }
}

/**
 * 错相双循环：写入者保持探针存在（1ms），删除者周期性清空（2ms）。
 * 文件在目录里稳定存在若干毫秒，守卫必然枚举到它，删除者随后把它拿走。
 * 已负向验证：撤销 `check-doc-types` 的容错后本用例精确变红。
 */
async function runGuardWhileChurning(script: string): Promise<{ status: number; out: string }> {
  const dir = mkdtempSync(join(tmpdir(), "yd-race-churn-"));
  const docsDir = join(dir, "components");
  mkdirSync(docsDir, { recursive: true });
  const targets = [join(docsDir, "_probe-race.md"), join(docsDir, "_probe-race2.md")];
  let churning = true;
  let churnCount = 0;

  const writer = (async () => {
    while (churning) {
      try {
        for (const t of targets) writeFileSync(t, MD_BODY, "utf-8");
      } catch {
        /* ignore */
      }
      await new Promise((r) => setTimeout(r, 1));
    }
  })();

  const deleter = (async () => {
    while (churning) {
      await new Promise((r) => setTimeout(r, 2));
      try {
        for (const t of targets) if (existsSync(t)) unlinkSync(t);
      } catch {
        /* ignore */
      }
      churnCount++;
    }
  })();

  const child = spawn(process.execPath, [script, `--docs-dir=${dir}`], { cwd: ROOT });
  let out = "";
  child.stdout.on("data", (d) => (out += String(d)));
  child.stderr.on("data", (d) => (out += String(d)));
  const status: number = await new Promise((res) => child.on("close", (c) => res(c ?? 1)));

  churning = false;
  await Promise.all([writer, deleter]);
  expect(churnCount, "抖动必须真的跑起来（否则窗口不存在，测试是空验证）").toBeGreaterThan(5);

  rmSync(dir, { recursive: true, force: true });
  return { status, out };
}

describe("全仓扫描守卫 — 目录枚举后文件消失必须跳过而非崩溃", () => {
  test("check-doc-types：探针高频重建/删除下不崩（真机曾复现 ENOENT）", async () => {
    const { status, out } = await runGuardWhileChurning(DOC_TYPES);
    expect(out).not.toContain("ENOENT");
    expect(status, out).toBe(0);
  });

  test("对照：真实文件内容有错时仍然报错（容错不吞真实缺陷）", () => {
    // 隔离 docs 目录：改写真实 `docs/components/tree-node.md` 会被并发的
    // `doc-types-signature-guard.test.ts` 读到注入态，反之亦然（第二百二十五轮实测）。
    const dir = mkdtempSync(join(tmpdir(), "yd-race-doctypes-"));
    try {
      const page = join(dir, "components", "tree-node.md");
      mkdirSync(join(dir, "components"), { recursive: true });
      writeFileSync(
        page,
        "## 事件\n\n| 事件名 | 参数 | 说明 |\n| --- | --- | --- |\n| drop | `(node: TreeNodeType, position: BogusDropPositionXyz)` | x |\n",
        "utf-8",
      );
      const { status, out } = runGuard(DOC_TYPES, [`--docs-dir=${dir}`]);
      expect(status).toBe(1);
      expect(out).toContain("BogusDropPositionXyz");
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("其余全仓扫描守卫的读取容错（静态断言，不做时序博弈）", () => {
  /** 在「枚举子项 → readFileSync」之间必须存在 try/catch */
  function assertGuardedRead(scriptPath: string, label: string): void {
    const src = readFileSync(scriptPath, "utf-8");
    const idx = src.indexOf("readFileSync");
    expect(idx, `${label}: 文件里应有 readFileSync`).toBeGreaterThan(-1);

    // 容错形态：readFileSync 所在行（或赋值块）被 try 包裹。
    // 用「readFileSync 之前最近 200 字符内出现 try {」+「之后 200 字符内出现 catch」判定。
    const around = src.slice(Math.max(0, idx - 400), idx + 400);
    const hasTryCatch = /try\s*\{[\s\S]{0,300}readFileSync[\s\S]{0,300}catch\s*\{/.test(src);
    expect(
      hasTryCatch,
      `${label}: readFileSync 必须被 try/catch 包裹（目录枚举与读取之间存在窗口）\n${around}`,
    ).toBe(true);
  }

  for (const [label, path] of [
    ["check-interactive-roles", INTERACTIVE],
    ["check-doc-event-payload", EVENT_PAYLOAD],
    ["check-doc-defaults", DOC_DEFAULTS],
    ["check-doc-slots-methods", DOC_SLOTS_METHODS],
  ] as Array<[string, string]>) {
    test(`${label} 的 readFileSync 有 try/catch 容错`, () => {
      assertGuardedRead(path, label);
    });
  }
});
