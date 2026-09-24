import { computed, onUnmounted, ref, type Ref } from "vue";
import { isClickOutside } from "../utils/click-outside";
import { onEvent } from "../utils/event-registry";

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

  const resolveTrigger = (): PopperTrigger =>
    typeof options.trigger === "function" ? options.trigger() : options.trigger;
  const getDelay = (): number =>
    typeof options.delay === "function" ? options.delay() : (options.delay ?? 0);

  let timer: ReturnType<typeof setTimeout> | null = null;
  let rafId: number | null = null;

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
    if (resolveTrigger() === "hover") show();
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
    if (resolveTrigger() === "focus") show();
  }

  function onFocusOut(): void {
    if (resolveTrigger() === "focus") hide();
  }

  function onTriggerClick(): void {
    if (resolveTrigger() !== "click") return;
    if (options.clickOpenDelay) toggle();
    else setVisible(!visible.value);
  }

  function handleKeydown(event: Event): void {
    const e = event as KeyboardEvent;
    if (e.key === "Escape" && visible.value) hide();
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
  const unsubscribeScroll = onEvent("scroll", handleScroll, true);
  let unsubscribeResize: (() => void) | undefined;
  if (options.repositionOnResize) {
    unsubscribeResize = onEvent("resize", reposition);
  }

  onUnmounted(() => {
    unsubscribeClick();
    unsubscribeKeydown();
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
