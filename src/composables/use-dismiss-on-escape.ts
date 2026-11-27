/**
 * 让「面板走 Teleport 的下拉类组件」在焦点进入面板后仍能被 Escape 关闭。
 *
 * 问题：`YdSelect` / `YdDatePicker` / `YdTimePicker` 等把 Escape 绑在**触发器**
 * 元素上（`@keydown`）。面板一旦 `Teleport to="body"`，焦点落进面板里的按钮 /
 * 选项时事件不再经过触发器 —— 按 Escape 毫无反应。
 *
 * 与 `useOverlay` 的 `trapFocus` 是同一个理由（那里的注释已经写明「焦点一旦落到
 * body，仅靠浮层元素的 @keydown 永远收不到」），只是下拉类组件一直没有这条兜底。
 *
 * 用法：
 * ```ts
 * // 与触发器上的处理共用同一个函数
 * useDismissOnEscape(() => visible.value, () => closeByEscape());
 * ```
 *
 * ⚠️ 触发器的 `@keydown` 仍在：两条路径都会到达同一个处理函数。去重由
 * `tryClaimEscape` 的事件级 WeakSet 保证 —— 同一事件只能被认领一次，
 * 第二条路径看到的是「已被消费」。
 */
import { onUnmounted, toValue, type MaybeRefOrGetter } from "vue";
import { onEvent } from "../utils/event-registry";
import { tryClaimEscape } from "./use-escape-layer.js";

/**
 * @param active    面板当前是否打开（关闭时不参与，避免抢占 Escape）
 * @param onEscape  命中时执行的关闭动作
 * @param isTopmost 是否需要层级判断；默认 true。传 `undefined` 表示无条件
 *                  （组件本身不是「层」时，例如始终单层的面板）
 */
export function useDismissOnEscape(
  active: MaybeRefOrGetter<boolean>,
  onEscape: (event: KeyboardEvent) => void,
  isTopmost: () => boolean = () => true,
): void {
  // `MaybeRefOrGetter` 三种写法都要支持：`typeof active === "function"` 判据会
  // 让裸 `Ref` 恒为 `false`（`Ref` 不是函数），面板对 Escape 完全静默。
  const read = () => toValue(active) === true;

  const unsubscribe = onEvent("keydown", (raw) => {
    const event = raw as KeyboardEvent;
    if (event.key !== "Escape") return;
    if (!read()) return;
    // 已被其它路径（触发器 @keydown / 上层弹层）认领的同一次按键不再处理
    if (!tryClaimEscape(event, () => isTopmost())) return;
    onEscape(event);
  });

  onUnmounted(unsubscribe);
}
