/**
 * 编译期契约：手写的 `TableInstance` 必须与 `YdTable` 实际 `defineExpose` 的形状
 * **逐成员完全一致**（键存在 + 类型等价 + 参数个数一致）。
 *
 * 本文件不导出任何被消费的东西，也不被任何模块导入 —— 它唯一的产物是 `vue-tsc` 的报错。
 * 必须放在 `src/` 下：主 `tsconfig.json` 的 `include` 只有 `["src", "docs/.vitepress/theme"]`，
 * `tests/**` 不在其中，所以「在测试里写断言」根本拦不住类型漂移。
 *
 * 为什么需要它：`TableInstance` 是手写的公开类型，`validate:types` 只保证它自身语法合法，
 * 完全不会发现它与组件实现脱节。实测曾漂移 24 处，例如：
 *
 *   | 声明                        | 实现实际                              |
 *   | --------------------------- | ------------------------------------- |
 *   | `validateAll: () => Promise<boolean>` | `() => ValidationError[]`（同步）  |
 *   | `startRowEdit: (row) => void`         | `(rowIndex: number) => void`       |
 *   | `cancelRowEdit: (row) => void`        | `() => void`                       |
 *   | `isZoomed: () => boolean`             | `Ref<boolean>`（实例代理解包成 boolean） |
 *   | `loadData: (data: unknown[]) => void` | `() => Promise<void>`（无参，走服务端） |
 *   | `pickAndImport: (file: File) => Promise<void>` | `() => Promise<TableRow[]>` |
 *
 * 全部属于「类型撒谎」：按类型写能编译，运行时行为完全不同。
 */

import type { TableInstance } from "../components/types";
import type YdTableComponent from "../components/data-display/table/table.vue";

/**
 * 严格相等（TS 官方 `Equals` 惯用法）。
 * 比双向 `extends` 更严：能识别「参数个数不同但互相可赋值」的情况
 * —— 这正是 `loadData: (data) => void` 被漏掉的原因。
 *
 * 导出供 `src/types/instance-contracts.ts`（其余实例接口的同类契约）复用。
 */
export type Equals<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

/**
 * 收集 `Declared` 中「在 `Instance` 上不存在、或类型不等价」的键。
 * 结果为 `never` 表示零漂移。
 */
export type DriftedKeys<Instance, Declared> = {
  [K in keyof Declared]: K extends keyof Instance
    ? Equals<Instance[K], Declared[K]> extends true
      ? never
      : K
    : K;
}[keyof Declared];

/** 断言零漂移。条件不成立时在此处报 TS2344。 */
export type AssertNoDrift<T extends never> = T;

/**
 * 漂移的键名集合。
 *
 * **此断言一旦报错，错误信息里会直接列出漂移的键名**，例如：
 * `Type 'AssertNoDrift<"validateAll" | "isZoomed">' does not satisfy the constraint 'never'.`
 * —— 按这个清单逐个对齐 `src/components/types.ts` 的 `TableInstance` 即可。
 */
export type TableInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdTableComponent>, TableInstance>
>;
