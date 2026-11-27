/**
 * 编译期契约：`src/components/types.ts` 里手写的 `*Instance` 接口必须与组件实际
 * `defineExpose` 的形状**逐成员一致**（键存在 + 类型等价 + 参数个数一致）。
 *
 * 与 `table-instance-contract.ts` 同一套机制、同一套 `Equals` 判据
 * （helpers 从那里导入；`TableInstance` 的契约也留在那个文件里，本文件覆盖其余 **22** 个，
 * 合计 23 个 `*Instance` 接口全部有编译期约束）。
 *
 * 本文件不导出任何被消费的东西，也不被任何模块导入 —— 唯一产物是 `vue-tsc` 的报错。
 * 必须放在 `src/` 下（主 `tsconfig.json` 的 `include` 只有 `["src", "docs/.vitepress/theme"]`，
 * `tests/**` 不在其中，所以「在测试里写断言」根本拦不住类型漂移）。
 *
 * ## 为什么需要它
 *
 * 这些接口是**手写**的公开类型，`validate:types` 只保证它们自身语法合法，
 * 完全不会发现它们与组件实现脱节。实测（2026-10-09）全量比对 23 个接口，
 * 除 `TableInstance` 外的 22 个里有 **7 个漂移**，都是「类型撒谎」——
 * 按类型写能编译，运行时拿到的却是 `undefined` 或行为完全不同：
 *
 *   | 接口                   | 声明                                                                      | 实现实际                                   |
 *   | ---------------------- | ------------------------------------------------------------------------- | ------------------------------------------ |
 *   | `TreeInstance`         | `selectedKeys` / `checkedKeys` / `expandedKeys` / `indeterminateKeys: Ref` | **从未 expose**（只有 `get*Keys()` 方法）  |
 *   | `ConversationInstance` | `isAtBottom: Ref<boolean>`                                                | **从未 expose**（实际是 `getIsAtBottom()`）|
 *   | `BackTopInstance`      | `visible: Ref<boolean>`                                                   | **从未 expose**（0.4.11 已补 expose）      |
 *   | `ConversationInstance` | 缺 `followIfAtBottom` / `getIsAtBottom` / `preserveScroll`                | 均已 expose（只是类型没写）                |
 *   | `ModalInstance`        | 缺 `getDragOffset` / `getFullscreen`                                      | 均已 expose                                |
 *   | `DrawerInstance`       | 缺 `focusFirst`                                                           | 已 expose                                  |
 *   | `LoadingBarInstance`   | 缺 `getSize` / `getColor`                                                 | 均已 expose                                |
 *   | `LayoutInstance`       | 缺 `enterFullscreen` / `exitFullscreen` / `isFullscreen` / `fullscreenTabKey` | 均已 expose                            |
 *
 * ## ⚠️ 能力边界：本契约只做**正向**检查
 *
 * `DriftedKeys` 遍历的是 `keyof Declared`，因此能抓「**声明了但实现里没有 / 类型不符**」，
 * 但**抓不到**「实现里 expose 了、类型却没声明」（多出来的键被静默忽略）。
 * 反向检查无法在类型层面做：`InstanceType<typeof Comp>` 的 `keyof` 混入了
 * `$attrs` / `$props` / `DefaultKeys<…>` / `keyof ComponentCustomProperties` 等内部成员，
 * 无法与「expose 的键」区分。反向由文本守卫 `scripts/check-instance-expose.js` 覆盖，
 * 它的**正向结果必须与本文件（编译器）结论一致**，这是它的交叉验证手段。
 */

import type {
  AutoCompleteInstance,
  BackTopInstance,
  CalendarInstance,
  ConversationInstance,
  DatePickerInstance,
  DrawerInstance,
  DropdownInstance,
  FlowChartInstance,
  InputInstance,
  LayoutInstance,
  ListInstance,
  LoadingBarInstance,
  LoginInstance,
  ModalInstance,
  PinInputInstance,
  PopoverInstance,
  SelectInstance,
  SplitInstance,
  TreeSelectInstance,
  TabsInstance,
  TextareaInstance,
  TreeInstance,
  UploadInstance,
} from "../components/types";
import type YdLoginComponent from "../components/base/login/login.vue";
import type YdInputComponent from "../components/base/input/input.vue";
import type YdSelectComponent from "../components/base/select/select.vue";
import type YdTreeSelectComponent from "../components/base/tree-select/tree-select.vue";
import type YdTextareaComponent from "../components/base/textarea/textarea.vue";
import type YdAutoCompleteComponent from "../components/base/auto-complete/auto-complete.vue";
import type YdPinInputComponent from "../components/base/pin-input/pin-input.vue";
import type YdDatePickerComponent from "../components/base/date-picker/date-picker.vue";
import type YdCalendarComponent from "../components/base/calendar/calendar.vue";
import type YdUploadComponent from "../components/base/upload/upload.vue";
import type YdConversationComponent from "../components/base/conversation/conversation.vue";
import type YdModalComponent from "../components/feedback/modal/modal.vue";
import type YdDrawerComponent from "../components/feedback/drawer/drawer.vue";
import type YdPopoverComponent from "../components/feedback/popover/popover.vue";
import type YdLoadingBarComponent from "../components/feedback/loading-bar/loading-bar.vue";
import type YdTabsComponent from "../components/navigation/tabs/tabs.vue";
import type YdDropdownComponent from "../components/navigation/dropdown/dropdown.vue";
import type YdBackTopComponent from "../components/navigation/back-top/back-top.vue";
import type YdLayoutComponent from "../components/layout/layout/layout.vue";
import type YdSplitComponent from "../components/layout/split/split.vue";
import type YdTreeComponent from "../components/data-display/tree/tree.vue";
import type YdListComponent from "../components/data-display/list/list.vue";
import type YdFlowChartComponent from "../components/data-display/flow-chart/flow-chart.vue";
import type { AssertNoDrift, DriftedKeys } from "./table-instance-contract";

// ============================================================================
// Base
// ============================================================================

export type LoginInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdLoginComponent>, LoginInstance>
>;

export type InputInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdInputComponent>, InputInstance>
>;

export type SelectInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdSelectComponent>, SelectInstance>
>;

export type TreeSelectInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdTreeSelectComponent>, TreeSelectInstance>
>;

export type TextareaInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdTextareaComponent>, TextareaInstance>
>;

export type AutoCompleteInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdAutoCompleteComponent>, AutoCompleteInstance>
>;

export type PinInputInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdPinInputComponent>, PinInputInstance>
>;

export type DatePickerInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdDatePickerComponent>, DatePickerInstance>
>;

export type CalendarInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdCalendarComponent>, CalendarInstance>
>;

export type UploadInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdUploadComponent>, UploadInstance>
>;

export type ConversationInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdConversationComponent>, ConversationInstance>
>;

// ============================================================================
// Feedback
// ============================================================================

export type ModalInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdModalComponent>, ModalInstance>
>;

export type DrawerInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdDrawerComponent>, DrawerInstance>
>;

export type PopoverInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdPopoverComponent>, PopoverInstance>
>;

export type LoadingBarInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdLoadingBarComponent>, LoadingBarInstance>
>;

// ============================================================================
// Navigation
// ============================================================================

export type TabsInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdTabsComponent>, TabsInstance>
>;

export type DropdownInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdDropdownComponent>, DropdownInstance>
>;

export type BackTopInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdBackTopComponent>, BackTopInstance>
>;

// ============================================================================
// Layout
// ============================================================================

export type LayoutInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdLayoutComponent>, LayoutInstance>
>;

export type SplitInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdSplitComponent>, SplitInstance>
>;

// ============================================================================
// Data Display
// ============================================================================

export type TreeInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdTreeComponent>, TreeInstance>
>;

export type ListInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdListComponent>, ListInstance>
>;

export type FlowChartInstanceContract = AssertNoDrift<
  DriftedKeys<InstanceType<typeof YdFlowChartComponent>, FlowChartInstance>
>;
