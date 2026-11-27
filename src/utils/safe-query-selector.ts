/**
 * 容错的选择器查询。
 *
 * `document.querySelector(sel)` 对**非法** CSS 选择器抛 `DOMException`，而不是
 * 返回 `null`。本库有若干「选择器由消费者传入」的入口（`YdAffix.target`、
 * `YdTour` 步骤的 `target`、`createWatermark(container)` 的容器、`YdBackTop.target`），
 * 一旦传入 `.foo[` / `#1abc` / `div>>p` 这类写错的串，调用点又多在 `onMounted`
 * 或 watcher 里 —— **组件挂载即崩溃**，且错误信息只写 "not a valid selector"，
 * 消费者很难定位到是自己的哪个 prop。
 *
 * 对这类入口，「选择器写错」与「选择器没匹配到元素」语义一致：都退回默认目标
 * （window / 不渲染）。因此这里把异常收敛成 `null`。
 *
 * ⚠️ 仅在**选择器来自外部输入**时使用。内部拼装的选择器（来自 `useId()` 等）
 * 出错属于程序缺陷，应当让它抛出来，不要用本函数掩盖。
 */
export function safeQuerySelector<T extends Element = HTMLElement>(
  selector: string,
  root: ParentNode = document,
): T | null {
  try {
    return root.querySelector<T>(selector);
  } catch {
    return null;
  }
}
