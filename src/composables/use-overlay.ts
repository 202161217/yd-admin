/**
 * useOverlay - 模态覆盖层通用逻辑
 *
 * 提取 Modal / Drawer 的共享行为：
 * - v-model 双向同步
 * - 焦点捕获与恢复
 * - Esc / 遮罩点击关闭
 * - body 滚动锁定
 * - 暴露 open / close 方法
 */
import {
  ref,
  watch,
  onBeforeUnmount,
  onMounted,
  toValue,
  type Ref,
  type MaybeRefOrGetter,
} from "vue";
import { lockBodyScroll, unlockBodyScroll } from "./use-body-scroll-lock.js";
import { useEscapeLayer } from "./use-escape-layer.js";
import { getFocusableElements } from "./use-focus-trap.js";

// 滚动锁的引用计数实现见 `use-body-scroll-lock.ts`。
// ⚠️ 不要在这里另起一套计数：Modal / Drawer / artifact 全屏共用同一个计数器，
// 各自持有一份的话「谁先关谁解锁」，后关的浮层背后会重新变成可滚动。

export interface UseOverlayOptions {
  /** 是否点击遮罩可关闭 */
  maskClosable?: boolean;
  /** 是否按 Esc 可关闭（默认跟随 maskClosable） */
  escapeClosable?: boolean;
}

export interface UseOverlayReturn {
  /** 内部可见性状态 */
  visibleValue: Ref<boolean>;
  /** 打开前的焦点元素引用 */
  previousFocus: Ref<HTMLElement | null>;
  /** 容器 DOM 引用（用于焦点搜索） */
  containerRef: Ref<HTMLElement | undefined>;
  /** 由内部请求改变可见性（暴露的 open/close 用；会同步 v-model 与滚动锁） */
  setVisible: (on: boolean) => void;
  /** 关闭 */
  handleClose: () => void;
  /** 遮罩点击 */
  handleOverlayClick: () => void;
  /** Esc 按键 */
  handleEscape: () => void;
  /** 进入动画后 - 焦点捕获 */
  onAfterEnter: () => void;
  /** 离开动画后 - 焦点恢复 & 解锁滚动 */
  onAfterLeave: () => void;
}

/**
 * 创建覆盖层通用行为
 * @param modelValue 外部 v-model 值
 * @param emitUpdate 更新回调 (update:modelValue)
 * @param emitClose 关闭事件回调 (close)
 * @param emitOpen 打开事件回调 (open)
 * @param options 配置
 */
export function useOverlay(
  modelValue: Ref<boolean>,
  emitUpdate: (val: boolean) => void,
  emitClose: () => void,
  emitOpen?: () => void,
  options: MaybeRefOrGetter<UseOverlayOptions> = {},
): UseOverlayReturn {
  const opts = () => toValue(options);
  const maskClosable = () => opts().maskClosable ?? true;
  const escapeClosable = () => opts().escapeClosable ?? maskClosable();

  const visibleValue = ref(modelValue.value);
  const previousFocus = ref<HTMLElement | null>(null);
  const containerRef = ref<HTMLElement | undefined>();

  // 层级栈：多层 Modal/Drawer 叠开时，只有最上层响应 Escape（五审 H）
  const escapeLayer = useEscapeLayer(() => visibleValue.value);

  /**
   * 滚动锁的「状态翻转」守卫。
   *
   * ⚠️ 不能用 `if (val) lock()` 直接调：`modelValue` 可能 true→false→true 往返，
   * 每次进 true 都上锁、但只在 `onAfterLeave` 解锁一次，计数就会永久泄漏，
   * body 从此再也滚不动。按「当前是否持锁」去重才安全。
   */
  let scrollLocked = false;
  function setScrollLock(on: boolean) {
    if (on === scrollLocked) return;
    scrollLocked = on;
    if (on) lockBodyScroll();
    else unlockBodyScroll();
  }

  // 同步外部 v-model → 内部 visibleValue，并控制 body 滚动
  watch(
    () => modelValue.value,
    (val) => {
      visibleValue.value = val;
      if (val) setScrollLock(true);
      // 注意：不要在 watch 中 unlock，onAfterLeave 中会统一处理
      // 否则多个 overlay 同时打开时，body 滚动锁会被错误释放
    },
  );

  // 挂载时 `modelValue` 已为 true 不会触发上面的 watch：`visibleValue` 在 setup 里
  // 已取到 true，但滚动锁从没上过，背景照样能滚。在 setup 阶段同步应用一次，
  // 让「初始即打开」与「之后打开」走同一条路径。
  if (visibleValue.value) setScrollLock(true);

  /**
   * 由**组件内部**（暴露的 `open()` / `close()`）请求改变可见性。
   *
   * 必须同时 emit `update:modelValue` 并切换滚动锁，否则会出现三个静默问题：
   * ① 父组件的 `v-model` 仍停留在旧值 —— 之后父组件再写同一个值不会触发
   *    `watch(modelValue)`（值没变），弹窗无法被 v-model 关掉；
   * ② 滚动锁只挂在 `watch(modelValue)` 上，直接改 `visibleValue` 会「弹窗开了、
   *    页面还能滚」；
   * ③ 父组件若用 `:modelValue` + 自己的状态机，UI 与状态从此不同步。
   */
  function setVisible(on: boolean): void {
    // 幂等判据只看内部状态：`modelValue` 要等父组件回写并重新渲染才追上，
    // 同一个 tick 内连续两次 open() 时它仍是旧值，用它判断会重复 emit。
    if (visibleValue.value === on) return;
    visibleValue.value = on;
    // 解锁统一交给 onAfterLeave（带过渡动画，此刻节点还在）
    if (on) setScrollLock(true);
    if (modelValue.value !== on) emitUpdate(on);
  }

  function handleClose() {
    visibleValue.value = false;
    emitUpdate(false);
    emitClose();
  }

  function handleOverlayClick() {
    if (maskClosable()) {
      handleClose();
    }
  }

  function handleEscape(event?: Event) {
    // 只有栈顶层响应：否则内嵌下拉 + 宿主弹窗会在一次 Escape 里同关（五审 H）
    if (event) {
      if (!escapeLayer.claim(event)) return;
    } else if (!escapeLayer.isTopmost()) {
      return;
    }
    if (escapeClosable()) {
      handleClose();
    }
  }

  /**
   * 进入完成后的初始化（采集焦点、聚焦首元素、挂焦点陷阱、emit open）。
   *
   * ⚠️ 必须由两条路径共用：`<Transition>` 未设 `appear`，**首帧渲染不会播放
   * enter 过渡，`@after-enter` 一次都不触发**（实测连 `before-enter` 都没有）。
   * 只依赖 `onAfterEnter` 会让「初始即打开」的弹窗——最常见的「点开详情直接
   * 弹层」用法——Esc 完全失效（Esc 处理挂在 trapFocus 的 document 监听上）、
   * 焦点留在 body、`open` 事件永不触发。`entered` 去重，避免未来给 Transition
   * 补 `appear` 后两条路径各执行一次。
   */
  let entered = false;
  function enter() {
    if (entered) return;
    entered = true;
    previousFocus.value = document.activeElement as HTMLElement;
    // 聚焦首个可聚焦元素。⚠️ 选择器必须排除 `disabled`：弹窗里第一个按钮常常是
    // 「确定」，表单未填完时处于禁用态，`querySelector` 选中它后 `focus()` 静默失败，
    // 焦点留在 body —— 键盘用户打开弹窗后没有任何落点（WAI-ARIA dialog 要求移入焦点）。
    // 用 getFocusableElements 而非裸 querySelector：候选集里的隐藏元素
    // （分步表单的后续步骤、display:none 的占位控件）在真实浏览器里 focus() 是 no-op，
    // 焦点会静默留回 body —— 与「选中 disabled」是同一个失效形态。
    const firstFocusable = containerRef.value
      ? getFocusableElements(containerRef.value)[0]
      : undefined;
    firstFocusable?.focus();
    // 启动焦点陷阱
    document.addEventListener("keydown", trapFocus);
    emitOpen?.();
  }

  function onAfterEnter() {
    enter();
  }

  // 首帧即打开的补入口（见 `enter` 注释：Transition 不播放 enter 时钩子不来）
  onMounted(() => {
    if (visibleValue.value) enter();
  });

  function onAfterLeave() {
    entered = false;
    // 移除焦点陷阱
    document.removeEventListener("keydown", trapFocus);
    setScrollLock(false);
    previousFocus.value?.focus();
  }

  function trapFocus(e: KeyboardEvent) {
    // Esc 走 document 级：焦点一旦落到 body（点击遮罩后的常见状态），
    // 仅靠浮层元素的 @keydown 永远收不到 —— 这里顺带处理（与 trapFocus 同一监听）
    if (e.key === "Escape") {
      handleEscape(e);
      return;
    }
    if (e.key !== "Tab" || !containerRef.value) return;
    const focusable = getFocusableElements(containerRef.value);
    if (focusable.length === 0) return;
    const first = focusable[0] as HTMLElement;
    const last = focusable[focusable.length - 1] as HTMLElement;
    if (e.shiftKey) {
      if (document.activeElement === first) {
        e.preventDefault();
        last.focus();
      }
    } else {
      if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }

  onBeforeUnmount(() => {
    document.removeEventListener("keydown", trapFocus);
    setScrollLock(false);
  });

  return {
    visibleValue,
    previousFocus,
    containerRef,
    setVisible,
    handleClose,
    handleOverlayClick,
    handleEscape,
    onAfterEnter,
    onAfterLeave,
  };
}
