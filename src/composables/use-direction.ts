/**
 * useDirection — 书写方向（LTR / RTL）消费与方位映射
 *
 * 为什么需要它：
 *
 *   CSS 层已经全面改用逻辑属性（`margin-inline-*` / `inset-inline-*` /
 *   `border-inline-*` / `text-align: start|end`），浏览器会自动按 `dir` 镜像。
 *   但**三类东西浏览器管不了**，必须由 JS 补：
 *
 *   1. **方位名**：`placement="left"` 在 RTL 下应该是「视觉右侧」。
 *      这里提供 {@link mirrorPlacement}。
 *   2. **位移符号**：`translateX(-navOffset)` 在 RTL 下要取反（tab-bar 滚动）。
 *      这里提供 {@link dirSign}。
 *   3. **Teleport 出去的浮层**：`[dir]` 是**祖先选择器**，而 Teleport 到 `body`
 *      的节点在 DOM 上不再是 Provider 的后代 —— CSS 选择器失效。
 *      （`provide`/`inject` 仍然有效，因为 Vue 的组件树没变。）
 *      所以浮层根元素必须**显式**带 `:dir`，值从这里取。
 *
 * ⚠️ 本模块**不参与定位数学**。`getBoundingClientRect().left` 是物理左边缘，
 * popper 算出来的位置在 RTL 下本来就是对的；需要改的只是「用户说 left 时
 * 我们该给它哪个物理侧」。
 */
import { computed, type ComputedRef } from "vue";
import { useConfig } from "./use-config";
import type { TextDirection } from "../types";

export interface UseDirectionReturn {
  /** 当前书写方向 */
  textDirection: ComputedRef<TextDirection>;
  /** 是否从右到左 */
  isRtl: ComputedRef<boolean>;
  /**
   * 方向符号：LTR = `1`，RTL = `-1`。
   * 用于把「视觉位移量」换算成 CSS `translateX` 的实际值。
   */
  dirSign: ComputedRef<1 | -1>;
  /**
   * 把物理方位名按当前方向镜像。
   * `"left"` ⇄ `"right"`；`"top"` / `"bottom"` 不变。
   */
  mirrorSide: (side: "left" | "right" | "top" | "bottom") => "left" | "right" | "top" | "bottom";
}

export function useDirection(): UseDirectionReturn {
  const { textDirection } = useConfig();

  const dir = computed<TextDirection>(() => textDirection?.value ?? "ltr");
  const isRtl = computed(() => dir.value === "rtl");
  const dirSign = computed<1 | -1>(() => (isRtl.value ? -1 : 1));

  function mirrorSide(
    side: "left" | "right" | "top" | "bottom",
  ): "left" | "right" | "top" | "bottom" {
    if (!isRtl.value) return side;
    if (side === "left") return "right";
    if (side === "right") return "left";
    return side;
  }

  return { textDirection: dir, isRtl, dirSign, mirrorSide };
}

/**
 * 镜像一个 12 方位的 placement（`top` / `bottom` / `left` / `right` +
 * `-start` / `-end` 后缀）。
 *
 * 规则：
 *   · 主轴 `left` ⇄ `right` 互换；
 *   · `start` ⇄ `end` 互换（因为 start/end 是**行内**方向的语义）；
 *   · `top` / `bottom` 主轴不变，但它们的 `-start` / `-end` 后缀同样要换。
 *
 * 例（RTL 下）：
 *   `"left"`        → `"right"`
 *   `"bottom-start"` → `"bottom-end"`
 *   `"top"`         → `"top"`
 *
 * ⚠️ 用**单次正则**解析而不是连续 `replace` —— 后者在同时替换 start 与 end 时
 * 会自我覆盖（`-start` 先变成 `-end`，第二条又把新产生的 `-end` 换回 `-start`，
 * 结果是原值，看起来像没生效）。这类 bug 在单测里极易漏掉。
 */
export function mirrorPlacement<P extends string>(placement: P, isRtl: boolean): P {
  if (!isRtl) return placement;
  // 调用方从 prop 取值，显式 `:placement="null"` 会穿透 `withDefaults`；
  // 非 RTL 分支恰好提前返回，RTL 下才在 `.match` 抛。无法镜像时原样返回。
  if (typeof placement !== "string") return placement;
  const m = placement.match(/^(left|right|top|bottom)(?:-(start|end))?$/);
  if (!m) return placement;
  const [, main, suffix] = m;
  const flippedMain = main === "left" ? "right" : main === "right" ? "left" : main;
  const flippedSuffix = suffix === "start" ? "end" : suffix === "end" ? "start" : suffix;
  return (flippedSuffix ? `${flippedMain}-${flippedSuffix}` : flippedMain) as P;
}
