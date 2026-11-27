<template>
  <Teleport to="body" :disabled="!teleport">
    <Transition name="yd-modal-fade" @after-enter="onAfterEnterWrapped" @after-leave="onAfterLeave">
      <div
        v-if="visibleValue"
        :class="overlayClasses"
        role="dialog"
        aria-modal="true"
        :aria-labelledby="showHeader && title ? titleId : undefined"
        :aria-label="showHeader && title ? undefined : title || t('modal.title')"
        @click.self="handleOverlayClick"
        @keydown="onKeydown"
      >
        <!-- containerRef: Vue 3 template ref type limitation — Ref<HTMLElement | undefined> vs expected Ref<HTMLElement> -->
        <div
          :ref="containerRef as unknown as Ref<HTMLElement>"
          :class="modalClasses"
          :style="modalStyle"
        >
          <!-- Header -->
          <div v-if="showHeader" :class="e('header')" @mousedown="onDragStart">
            <h3 :id="titleId" :class="e('title')">{{ title }}</h3>
            <button
              type="button"
              v-if="fullscreenable"
              :class="e('fullscreen-toggle')"
              :aria-label="isFullscreen ? t('modal.restore') : t('modal.fullscreen')"
              @click="toggleFullscreen"
            >
              <YdIcon name="maximize" :size="16" />
            </button>
            <button
              type="button"
              v-if="closable"
              :class="e('close')"
              :aria-label="t('modal.close')"
              @click="handleClose"
            >
              <YdIcon name="close" :size="18" />
            </button>
          </div>

          <!-- Body -->
          <div :class="e('body')">
            <slot />
          </div>

          <!-- Footer -->
          <div v-if="$slots.footer || showFooter" :class="e('footer')">
            <slot name="footer">
              <YdButton @click="handleCancel">{{ cancelText }}</YdButton>
              <YdButton variant="primary" :loading="confirmLoading" @click="handleConfirm">{{
                confirmText
              }}</YdButton>
            </slot>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import "./modal.css";
import { computed, ref, watch, onBeforeUnmount, useId, type Ref } from "vue";
import { cn } from "../../../utils/core";
import { useOverlay } from "../../../composables/use-overlay";
import { useFocusTrap } from "../../../composables/use-focus-trap";
import YdButton from "../../base/button/button.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
import YdIcon from "../../base/icon/icon.vue";

defineOptions({
  name: "YdModal",
});

/**
 * YdModal Props
 * @description 模态对话框组件，支持聚焦管理、ARIA 属性和键盘导航
 */
interface Props {
  /** 绑定值，控制对话框显示 */
  modelValue?: boolean;
  /** 对话框标题 */
  title?: string;
  /** 对话框宽度 */
  width?: string | number;
  /** 是否显示头部 */
  showHeader?: boolean;
  /** 是否显示底部按钮区 */
  showFooter?: boolean;
  /** 是否显示关闭按钮 */
  closable?: boolean;
  /** 点击遮罩是否可关闭 */
  maskClosable?: boolean;
  /** 是否使用 Teleport 渲染到 body */
  teleport?: boolean;
  /** 取消按钮文本 */
  cancelText?: string;
  /** 确认按钮文本 */
  confirmText?: string;
  /** 确认按钮加载状态 */
  confirmLoading?: boolean;
  /** 是否可拖拽移动（通过标题栏拖拽；全屏时禁用） */
  draggable?: boolean;
  /** 是否全屏显示（v-model:fullscreen 双向绑定） */
  fullscreen?: boolean;
  /** 是否显示全屏切换按钮 */
  fullscreenable?: boolean;
}

/**
 * YdModal Emits
 */
interface Emits {
  (e: "update:modelValue", value: boolean): void;
  (e: "open"): void;
  (e: "close"): void;
  (e: "confirm"): void;
  (e: "cancel"): void;
  (e: "update:fullscreen", value: boolean): void;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  title: "",
  width: 520,
  showHeader: true,
  showFooter: true,
  closable: true,
  maskClosable: true,
  teleport: true,
  cancelText: t("modal.cancel"),
  confirmText: t("modal.confirm"),
  confirmLoading: false,
  draggable: false,
  fullscreen: false,
  fullscreenable: false,
});

const emit = defineEmits<Emits>();

const titleId = `yd-modal-title-${useId()}`;

const {
  visibleValue,
  containerRef,
  handleClose,
  handleOverlayClick,
  onAfterEnter,
  onAfterLeave,
  setVisible,
} = useOverlay(
  computed(() => props.modelValue),
  (val) => emit("update:modelValue", val),
  () => emit("close"),
  () => emit("open"),
  // 必须传 getter：对象字面量只在 setup 求值一次，运行时改 maskClosable 不生效
  // （`escapeClosable` 默认跟随它，会一起失效）
  () => ({ maskClosable: props.maskClosable }),
);

// ---- Fullscreen ----
const isFullscreen = ref(props.fullscreen);
watch(
  () => props.fullscreen,
  (v) => {
    isFullscreen.value = v;
  },
);

function toggleFullscreen() {
  isFullscreen.value = !isFullscreen.value;
  dragOffset.value = { x: 0, y: 0 };
  emit("update:fullscreen", isFullscreen.value);
}

// ---- Header drag ----
const dragOffset = ref({ x: 0, y: 0 });
let dragStart: { mx: number; my: number; ox: number; oy: number } | null = null;

function onDragStart(e: MouseEvent) {
  if (!props.draggable || isFullscreen.value) return;
  // 仅响应标题栏空白区拖拽（忽略按钮）
  const target = e.target as HTMLElement | null;
  if (target?.closest?.("button")) return;
  e.preventDefault();
  dragStart = { mx: e.clientX, my: e.clientY, ox: dragOffset.value.x, oy: dragOffset.value.y };
  document.addEventListener("mousemove", onDragMove);
  document.addEventListener("mouseup", onDragEnd);
}

function onDragMove(e: MouseEvent) {
  if (!dragStart) return;
  const maxX = window.innerWidth - 100;
  const rawX = dragStart.ox + (e.clientX - dragStart.mx);
  const rawY = dragStart.oy + (e.clientY - dragStart.my);
  dragOffset.value = {
    x: Math.min(maxX, Math.max(-maxX, rawX)),
    y: Math.min(window.innerHeight - 50, Math.max(-(window.innerHeight - 50), rawY)),
  };
}

function onDragEnd() {
  dragStart = null;
  document.removeEventListener("mousemove", onDragMove);
  document.removeEventListener("mouseup", onDragEnd);
}

onBeforeUnmount(() => {
  document.removeEventListener("mousemove", onDragMove);
  document.removeEventListener("mouseup", onDragEnd);
});

/**
 * `width` 的口径与 `YdTransfer` 一致：数字 → px，字符串 → 原样 CSS 值。
 * 数字分支此前不校验有限性 —— `NaN` / `Infinity` 拼成 `"NaNpx"` / `"Infinitypx"`，
 * 浏览器**丢弃该声明**，而 `.yd-modal` 本身没有 width 兜底，弹窗直接塌成内容宽度
 * （默认 520px 完全不生效，且没有任何报错）。
 */
const modalWidthStyle = computed(() => {
  const v = props.width;
  if (typeof v === "number") return Number.isFinite(v) ? `${v}px` : "520px";
  return v || "520px";
});

const modalStyle = computed(() => ({
  ...(isFullscreen.value
    ? { width: "100vw", height: "100vh", maxWidth: "none" }
    : { width: modalWidthStyle.value }),
  transform: `translate(${dragOffset.value.x}px, ${dragOffset.value.y}px)`,
}));

const overlayClasses = computed(() => cn("yd-modal-overlay"));

const { e, m } = useNamespace("yd-modal");

// a11y F1：焦点圈闭 + 打开时聚焦首个可聚焦元素
const { handleTabKey, focusFirst } = useFocusTrap(containerRef);
function onKeydown(e: KeyboardEvent) {
  // Esc 不在这里处理：use-overlay 的 trapFocus 已挂 document 级监听
  // （焦点落到 body 时元素级 @keydown 收不到），这里再发一次会双重 emit close
  handleTabKey(e);
}
const prevOnAfterEnter = onAfterEnter;
function onAfterEnterWrapped(...args: Parameters<typeof onAfterEnter>) {
  prevOnAfterEnter(...args);
  focusFirst();
}
const modalClasses = computed(() =>
  cn("yd-modal", isFullscreen.value && m("fullscreen"), props.draggable && m("draggable")),
);

/**
 * 处理确认按钮点击
 * 仅触发 confirm 事件，不自动关闭弹窗（由父组件通过 v-model 控制）
 */
function handleConfirm() {
  emit("confirm");
}

/**
 * 处理取消按钮点击
 * 自动关闭弹窗并触发 cancel 事件
 */
function handleCancel() {
  visibleValue.value = false;
  emit("update:modelValue", false);
  emit("cancel");
}

defineExpose({
  /** 打开弹窗（同步 v-model 与 body 滚动锁） */
  open: () => {
    setVisible(true);
  },
  /** 查询当前拖拽偏移（§9.5 查询方法） */
  getDragOffset: () => ({ ...dragOffset.value }),
  /** 查询是否处于全屏（§9.5 查询方法） */
  getFullscreen: () => isFullscreen.value,
  /** 关闭弹窗（同步 v-model） */
  close: () => {
    setVisible(false);
  },
});
</script>
