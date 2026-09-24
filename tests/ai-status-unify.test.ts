/**
 * R11：AI 节点状态统一枚举 — 运行时测试
 *
 * 验收要求（计划原文）：「类型级测试断言三组件 status 互相可赋值」。
 *
 * ⚠️ 重要：`tests/**` **不在** tsconfig 的 include 范围内
 * （仅 `src` + `docs/.vitepress/theme`），因此写在本文件里的类型断言
 * **不会被 `validate:types` 检查**（已实测验证：故意写入类型错误后
 * validate:types 仍然通过）。
 *
 * 故真正的**编译期收敛守卫放在 `src/types/ai-status.ts` 中**
 * （`_ThoughtStatusMatchesUnified` / `_ToolCallStatusMatchesUnified` /
 * `_UnionCoversAll`），一旦某组件状态脱离 AiNodeStatus 即编译失败。
 *
 * 本文件负责**运行时**复核：取值集合、常量、归类函数与类型定义一致。
 * 二者互补：src 守卫保证类型收敛，本文件保证运行时行为一致。
 */
import { describe, expect, test } from "vite-plus/test";
import type { AiNodeStatus, AiNodeStatusKind } from "../src/types/ai-status";
import {
  AI_NODE_STATUSES,
  AI_NODE_TERMINAL_STATUSES,
  getAiNodeStatusKind,
} from "../src/types/ai-status";
import type { ThoughtStatus } from "../src/components/base/thought-chain";
import type { ToolCallStatus } from "../src/components/base/tool-call";
import type { StepStatus } from "../src/components/base/agent-workflow";

// ── 编译期工具（供本文件内部使用；不承担验收，见文件头说明） ──────────────
/** 严格类型相等 */
type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
/** 编译期断言 */
type Expect<T extends true> = T;

describe("R11 状态枚举收敛 — 类型级", () => {
  test("三组件状态均为 AiNodeStatus 的子集（可赋值）", () => {
    // 编译期：若任一不是子集，此处会因类型不兼容而报错
    const asAi = (s: ThoughtStatus | ToolCallStatus | StepStatus): AiNodeStatus => s;
    expect(typeof asAi).toBe("function");
  });

  test("StepStatus 与 AiNodeStatus 全等（双向可赋值）", () => {
    type _StepIsAi = Expect<Equals<StepStatus, AiNodeStatus>>;
    const forward = (s: StepStatus): AiNodeStatus => s;
    const backward = (s: AiNodeStatus): StepStatus => s;
    expect(typeof forward).toBe("function");
    expect(typeof backward).toBe("function");
    // 引用类型别名以通过 lint（类型不产生运行时开销）
    const _t: _StepIsAi = true;
    expect(_t).toBe(true);
  });

  test("ThoughtStatus 精确为 4 值子集", () => {
    type Expected = "pending" | "running" | "success" | "error";
    type _Exact = Expect<Equals<ThoughtStatus, Expected>>;
    const _t: _Exact = true;
    expect(_t).toBe(true);
  });

  test("ToolCallStatus 精确为 5 值子集（含 approval，不含 warning）", () => {
    type Expected = "pending" | "running" | "success" | "error" | "approval";
    type _Exact = Expect<Equals<ToolCallStatus, Expected>>;
    const _t: _Exact = true;
    expect(_t).toBe(true);
  });

  test("窄化子集在统一类型上不可反向赋值（编译期约束，运行时无断言）", () => {
    // 说明性用例：warning / approval 不是 ThoughtStatus 的合法值。
    // 反向赋值（AiNodeStatus → ThoughtStatus）在编译期非法，
    // 故此处仅以运行时工具校验取值集合，避免写出必然报错的代码。
    const thoughtValues: ThoughtStatus[] = ["pending", "running", "success", "error"];
    expect(thoughtValues).toHaveLength(4);
  });
});

describe("R11 状态枚举收敛 — 运行时", () => {
  test("AI_NODE_STATUSES 覆盖全部 6 值且去重", () => {
    expect(AI_NODE_STATUSES).toHaveLength(6);
    expect(new Set(AI_NODE_STATUSES).size).toBe(6);
    expect([...AI_NODE_STATUSES].sort()).toEqual(
      ["approval", "error", "pending", "running", "success", "warning"].sort(),
    );
  });

  test("三个组件的取值都在全集内（子集关系运行时复核）", () => {
    const all = new Set<string>(AI_NODE_STATUSES);
    for (const v of ["pending", "running", "success", "error"] as ThoughtStatus[]) {
      expect(all.has(v)).toBe(true);
    }
    for (const v of ["pending", "running", "success", "error", "approval"] as ToolCallStatus[]) {
      expect(all.has(v)).toBe(true);
    }
    for (const v of AI_NODE_STATUSES as readonly StepStatus[]) {
      expect(all.has(v)).toBe(true);
    }
  });

  test("终态集合为 success / error / warning", () => {
    expect([...AI_NODE_TERMINAL_STATUSES].sort()).toEqual(["error", "success", "warning"].sort());
  });

  test("getAiNodeStatusKind 归类正确", () => {
    const cases: Array<[AiNodeStatus, AiNodeStatusKind]> = [
      ["pending", "idle"],
      ["running", "active"],
      ["approval", "active"],
      ["success", "terminal"],
      ["error", "terminal"],
      ["warning", "terminal"],
    ];
    for (const [status, kind] of cases) {
      expect(getAiNodeStatusKind(status)).toBe(kind);
    }
  });

  test("全集中每个取值都有确定的归类（不遗漏）", () => {
    for (const status of AI_NODE_STATUSES) {
      expect(["idle", "active", "terminal"]).toContain(getAiNodeStatusKind(status));
    }
  });
});
