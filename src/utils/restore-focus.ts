/**
 * 关闭 Teleport 弹层时把焦点还给触发器。
 *
 * 弹层内容被 `v-if` 卸载时，若焦点正在其中，浏览器会把 `document.activeElement`
 * 复位成 `<body>` —— 键盘用户按 Escape 关闭后位置完全丢失（实测 date-picker：
 * `button → body`）。WAI-ARIA 的 combobox / dialog 模式要求关闭后焦点回到触发器。
 *
 * ⚠️ 只在 **焦点确实在面板内** 时归还：
 * - 点击页面别处关闭弹层时，焦点已经由用户移到目标元素，抢回来是错的；
 * - 用 Tab 离开弹层时同理（焦点已按 Tab 顺序前进）。
 *
 * 因此调用方应传入「面板是否包含当前焦点」的判断结果，而不是无条件 `focus()`。
 */

/**
 * @param panel 面板元素（可能已卸载，传 null 视为「不在面板内」）
 * @param trigger 焦点要归还的元素
 */
export function restoreFocusFromPanel(
  panel: Element | null | undefined,
  trigger: HTMLElement | null | undefined,
): void {
  if (!panel || !trigger) return;
  const active = document.activeElement;
  if (!active || !panel.contains(active)) return;
  trigger.focus();
}
