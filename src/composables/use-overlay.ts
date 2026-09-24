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
import { ref, watch, onBeforeUnmount, toValue, type Ref, type MaybeRefOrGetter } from "vue";

/**
 * 全局 Body 滚动锁引用计数
 * 当多个 overlay 同时打开时，仅最后一个关闭时才恢复滚动
 */
let bodyScrollLockCount = 0;

function lockBodyScroll(): void {
  bodyScrollLockCount++;
  document.body.style.overflow = "hidden";
}

function unlockBodyScroll(): void {
  bodyScrollLockCount = Math.max(0, bodyScrollLockCount - 1);
  if (bodyScrollLockCount === 0) {
    document.body.style.overflow = "";
  }
}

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

  let didLockScroll = false;

  // 同步外部 v-model → 内部 visibleValue，并控制 body 滚动
  watch(
    () => modelValue.value,
    (val) => {
      visibleValue.value = val;
      if (val) {
        lockBodyScroll();
        didLockScroll = true;
      }
      // 注意：不要在 watch 中 unlock，onAfterLeave 中会统一处理
      // 否则多个 overlay 同时打开时，body 滚动锁会被错误释放
    },
  );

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

  function handleEscape() {
    if (escapeClosable()) {
      handleClose();
    }
  }

  function onAfterEnter() {
    previousFocus.value = document.activeElement as HTMLElement;
    // 聚焦关闭按钮或第一个可聚焦元素
    const firstFocusable = containerRef.value?.querySelector(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    ) as HTMLElement;
    firstFocusable?.focus();
    // 启动焦点陷阱
    document.addEventListener("keydown", trapFocus);
    emitOpen?.();
  }

  function onAfterLeave() {
    // 移除焦点陷阱
    document.removeEventListener("keydown", trapFocus);
    if (didLockScroll) {
      unlockBodyScroll();
      didLockScroll = false;
    }
    previousFocus.value?.focus();
  }

  function trapFocus(e: KeyboardEvent) {
    if (e.key !== "Tab" || !containerRef.value) return;
    const focusable = containerRef.value.querySelectorAll(
      'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
    );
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
    if (didLockScroll) {
      unlockBodyScroll();
      didLockScroll = false;
    }
  });

  return {
    visibleValue,
    previousFocus,
    containerRef,
    handleClose,
    handleOverlayClick,
    handleEscape,
    onAfterEnter,
    onAfterLeave,
  };
}
