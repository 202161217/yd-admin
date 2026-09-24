/**
 * AI 节点状态统一枚举（R11）
 *
 * AI 侧组件（ThoughtChain / ToolCall / AgentWorkflow 等）过去各自内联联合类型，
 * 表达同一套语义却取值不一（4 值 / 5 值 / 6 值），导致：
 * - 同义状态在不同组件传值需人工换算；
 * - 业务侧对同一条流程节点跨组件渲染要写多套映射。
 *
 * 现收敛为单一 `AiNodeStatus`，取三者并集（6 值）。各组件原类型保留为
 * **窄化别名**（见各自 types.ts），故为**非破坏**变更：
 * 旧代码传旧取值依然合法，新代码可直接传 6 值全集。
 */

/**
 * AI 节点统一状态
 *
 * - `pending`  待执行
 * - `running`  执行中
 * - `success`  成功
 * - `error`    失败
 * - `warning`  有警告地完成（仅部分组件原支持）
 * - `approval` 等待人工审批（仅部分组件原支持）
 */
export type AiNodeStatus = "pending" | "running" | "success" | "error" | "warning" | "approval";

/** 全部状态取值（供运行时遍历 / 测试穷举） */
export const AI_NODE_STATUSES = [
  "pending",
  "running",
  "success",
  "error",
  "warning",
  "approval",
] as const satisfies readonly AiNodeStatus[];

/** 终态：不再变化的状态 */
export const AI_NODE_TERMINAL_STATUSES = [
  "success",
  "error",
  "warning",
] as const satisfies readonly AiNodeStatus[];

/**
 * 状态归类判定
 * - `isTerminal` 是否为终态（成功 / 失败 / 警告）
 * - `isActive`   是否处于进行中（待执行 / 执行中 / 待审批）
 */
export type AiNodeStatusKind = "idle" | "active" | "terminal";

export function getAiNodeStatusKind(status: AiNodeStatus): AiNodeStatusKind {
  if (status === "pending") return "idle";
  if (status === "running" || status === "approval") return "active";
  return "terminal";
}

/* ────────────────────────────────────────────────────────────────────────────
 * R11 编译期收敛守卫
 *
 * 计划验收要求「类型级测试断言三组件 status 互相可赋值」。
 *
 * 注意：`tests/**` **不在** tsconfig 的 include 范围内（仅 src + docs/.vitepress/theme），
 * 故写在测试文件里的类型断言**不会被 `validate:types` 检查**。因此把收敛约束
 * 放在 src（本文件）中，在 CI 的 validate:types 阶段拦截。
 *
 * 这里刻意 import **组件真实的状态类型**（而非只比较 AiNodeStatus 自身的子集）：
 * 否则守卫是自证的——把 `_ThoughtExpected` 写成字面量再和 `Exclude<AiNodeStatus,…>`
 * 比，组件哪怕改成 `"pending" | "running"` 也不会报错，等于没有守卫。
 * 类型导入经 `import type` 完全擦除（`verbatimModuleSyntax` 下必然如此），
 * 不产生运行时循环依赖。
 * ──────────────────────────────────────────────────────────────────────────── */

import type { StepStatus } from "../components/base/agent-workflow/types";
import type { ThoughtStatus } from "../components/base/thought-chain/types";
import type { ToolCallStatus } from "../components/base/tool-call/types";

/** 严格类型相等判定 */
type _Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;
/** 编译期断言 */
type _Expect<T extends true> = T;

/** 任一组件状态都不允许逃逸出统一枚举（最关键的不变式） */
export type _AllStatusesWithinUnified = _Expect<
  ThoughtStatus extends AiNodeStatus
    ? ToolCallStatus extends AiNodeStatus
      ? StepStatus extends AiNodeStatus
        ? true
        : false
      : false
    : false
>;

/** ThoughtChain 状态必须是 AiNodeStatus 的精确 4 值子集 */
export type _ThoughtStatusMatchesUnified = _Expect<
  _Equals<ThoughtStatus, Extract<AiNodeStatus, "pending" | "running" | "success" | "error">>
>;

/** ToolCall 状态必须是 AiNodeStatus 去掉 warning 后的精确 5 值子集 */
export type _ToolCallStatusMatchesUnified = _Expect<
  _Equals<
    ToolCallStatus,
    Extract<AiNodeStatus, "pending" | "running" | "success" | "error" | "approval">
  >
>;

/** AgentWorkflow 状态必须是 AiNodeStatus 全集 */
export type _StepStatusMatchesUnified = _Expect<_Equals<StepStatus, AiNodeStatus>>;

/** 三组件状态并集必须恰好等于 AiNodeStatus（无遗漏、无多余） */
export type _UnionCoversAll = _Expect<
  _Equals<ThoughtStatus | ToolCallStatus | StepStatus, AiNodeStatus>
>;
