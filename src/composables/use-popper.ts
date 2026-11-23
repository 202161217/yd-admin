import { computed, onUnmounted, ref, type Ref } from "vue";
import { isClickOutside } from "../utils/click-outside";
import { onEvent } from "../utils/event-registry";
import { useEscapeLayer } from "./use-escape-layer.js";

export type PopperTrigger = "hover" | "click" | "focus" | "manual";
export type PopperScrollBehavior = "reposition" | "close";

export interface UsePopperOptions {
  /** 触发方式（可传 getter 以响应动态变化） */
  trigger: PopperTrigger | (() => PopperTrigger);
  /** 打开延迟（毫秒），hover/click 打开时使用（可传 getter 以响应动态变化） */
  delay?: number | (() => number);
  /** 悬停气泡本身时是否保持打开（popover 的交互式内容需要） */
  interactiveHover?: boolean;
  /** 滚动时的行为：重定位（popover/tooltip）或关闭（popconfirm） */
  onScroll?: PopperScrollBehavior;
  /** 视口缩放时是否重定位 */
  repositionOnResize?: boolean;
  /** click 触发时，打开是否走 delay（popover 为 true，tooltip/popconfirm 为 false） */
  clickOpenDelay?: boolean;
  /** 点击外部判断时是否把气泡本身排除在外（popover/tooltip true，popconfirm false） */
  excludePopupFromClickOutside?: boolean;
  /** 组件自有 ref：模板 ref="popupRef" 绑定到它，供点击外部判断排除气泡自身 */
  popupRef?: Ref<HTMLElement | undefined>;
  /** 受控模式：返回 props.visible 是否已提供 */
  getControlled?: () => boolean;
  /** 受控模式：读取当前 props.visible */
  getControlledValue?: () => boolean;
  /** 受控模式：通知父级更新显隐 */
  emitVisible?: (visible: boolean) => void;
  /** 显示/隐藏时的回调（用于 emit show/hide 事件） */
  onShow?: () => void;
  onHide?: () => void;
}

export interface UsePopperReturn {
  triggerRef: Ref<HTMLElement | undefined>;
  popupRef: Ref<HTMLElement | undefined>;
  /** 实际显示状态（受控时反映 props.visible） */
  visible: Ref<boolean>;
  /** 重定位计数，组件样式 computed 依赖它触发重算 */
  repositionKey: Ref<number>;
  setVisible: (value: boolean) => void;
  show: () => void;
  hide: () => void;
  toggle: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
  onTriggerClick: () => void;
  onFocusIn: () => void;
  onFocusOut: () => void;
  onPopupMouseEnter: () => void;
  onPopupMouseLeave: () => void;
}

export function usePopper(options: UsePopperOptions): UsePopperReturn {
  const internalVisible = ref(false);
  const isControlled = computed(() => options.getControlled?.() ?? false);
  const visible = computed(() =>
    isControlled.value ? (options.getControlledValue?.() ?? false) : internalVisible.value,
  );
  const repositionKey = ref(0);
  const triggerRef = ref<HTMLElement>();
  const popupRef = options.popupRef ?? ref<HTMLElement>();
  // 浮层独立成层：弹层内的 popover/tooltip 按 Escape 只关自己（五审 H）
  const escapeLayer = useEscapeLayer(() => visible.value);

  const resolveTrigger = (): PopperTrigger =>
    typeof options.trigger === "function" ? options.trigger() : options.trigger;
  const getDelay = (): number =>
    typeof options.delay === "function" ? options.delay() : (options.delay ?? 0);

  let timer: ReturnType<typeof setTimeout> | null = null;
  let rafId: number | null = null;
  /**
   * 最近一次焦点移动是否由键盘导航（Tab）引起。
   *
   * 用来把「键盘聚焦」与「鼠标点击导致的聚焦」区分开：鼠标点一个 `<button>`
   * 同样会派发 `focusin`，若不加区分，点一下就会把 hover 浮层留在屏幕上，
   * 与「悬停即显示、移开即消失」的直觉冲突。
   */
  let keyboardNavigating = false;
  /** 当前浮层是否**由键盘聚焦打开** —— 只有这种才该由 `focusout` 关闭 */
  let openedByKeyboard = false;

  function setVisible(value: boolean): void {
    if (isControlled.value) {
      options.emitVisible?.(value);
    } else {
      internalVisible.value = value;
    }
    if (value) options.onShow?.();
    else options.onHide?.();
  }

  function show(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => setVisible(true), getDelay());
  }

  function hide(): void {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    setVisible(false);
  }

  // 交互式悬浮：离开触发元素后启动一个「宽限」定时器，进入气泡本身会取消它，
  // 从而使鼠标从触发器移动到气泡内容时不会误关闭（popover 的 hover-stays-open）。
  function scheduleHide(): void {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => setVisible(false), getDelay());
  }

  function toggle(): void {
    if (visible.value) hide();
    else show();
  }

  function onMouseEnter(): void {
    if (resolveTrigger() !== "hover") return;
    // 鼠标接管：此后不再由 focusout 关闭
    openedByKeyboard = false;
    show();
  }

  function onMouseLeave(): void {
    if (resolveTrigger() !== "hover") return;
    if (options.interactiveHover) scheduleHide();
    else hide();
  }

  function onPopupMouseEnter(): void {
    if (resolveTrigger() === "hover" && options.interactiveHover && timer) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function onPopupMouseLeave(): void {
    if (resolveTrigger() === "hover" && options.interactiveHover) scheduleHide();
  }

  function onFocusIn(): void {
    const trigger = resolveTrigger();
    if (trigger === "focus") {
      show();
      return;
    }
    // ⚠️ hover 触发的浮层同样要响应**键盘聚焦**：否则键盘用户永远看不到内容
    // （WAI-ARIA 的 tooltip / popover 模式都要求 hover 与 focus 等价）。
    if (trigger !== "hover" || !keyboardNavigating) return;
    openedByKeyboard = true;
    show();
  }

  function onFocusOut(): void {
    const trigger = resolveTrigger();
    if (trigger === "focus") {
      hide();
      return;
    }
    // 只关「由键盘聚焦打开」的浮层。
    // ⚠️ 不能改成判断 `keyboardNavigating`：用户点击别处时 `pointerdown` 会**先**把它
    // 重置为 false，随后的 `focusout` 就漏关了，浮层会一直挂在屏幕上。
    if (trigger !== "hover" || !openedByKeyboard) return;
    openedByKeyboard = false;
    hide();
  }

  function onTriggerClick(): void {
    if (resolveTrigger() !== "click") return;
    if (options.clickOpenDelay) toggle();
    else setVisible(!visible.value);
  }

  function handleKeydown(event: Event): void {
    const e = event as KeyboardEvent;
    // Tab 会移动焦点 → 标记为键盘导航，紧随其后的 focusin 才算「键盘聚焦」
    if (e.key === "Tab") keyboardNavigating = true;
    // 只有本层是栈顶才消费：否则弹层内的浮层按 Escape 会连带关掉宿主（五审 H）
    if (e.key === "Escape" && visible.value && escapeLayer.claim(event)) hide();
  }

  function handlePointerDown(): void {
    // 任何指针按下都说明用户在用鼠标 —— 之后的 focusin 不该触发浮层
    keyboardNavigating = false;
  }

  function handleClickOutside(event: Event): void {
    if (resolveTrigger() !== "click") return;
    if (!visible.value) return;
    const exclude = options.excludePopupFromClickOutside && popupRef.value ? [popupRef.value] : [];
    if (isClickOutside(event as MouseEvent, triggerRef.value, exclude)) hide();
  }

  function reposition(): void {
    if (rafId !== null) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      repositionKey.value++;
    });
  }

  function handleScroll(): void {
    if (!visible.value) return;
    if (options.onScroll === "close") {
      hide();
      return;
    }
    reposition();
  }

  const unsubscribeClick = onEvent("click", (event: Event) => handleClickOutside(event));
  const unsubscribeKeydown = onEvent("keydown", (event: Event) => handleKeydown(event));
  const unsubscribePointerDown = onEvent("pointerdown", handlePointerDown);
  const unsubscribeScroll = onEvent("scroll", handleScroll, true);
  let unsubscribeResize: (() => void) | undefined;
  if (options.repositionOnResize) {
    unsubscribeResize = onEvent("resize", reposition);
  }

  onUnmounted(() => {
    unsubscribeClick();
    unsubscribeKeydown();
    unsubscribePointerDown();
    unsubscribeScroll();
    unsubscribeResize?.();
    if (timer) clearTimeout(timer);
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  });

  return {
    triggerRef,
    popupRef,
    visible,
    repositionKey,
    setVisible,
    show,
    hide,
    toggle,
    onMouseEnter,
    onMouseLeave,
    onTriggerClick,
    onFocusIn,
    onFocusOut,
    onPopupMouseEnter,
    onPopupMouseLeave,
  };
}
