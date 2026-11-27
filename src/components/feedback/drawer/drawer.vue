<template>
  <Teleport to="body" :disabled="!teleport">
    <Transition name="yd-drawer-fade" @after-enter="onAfterEnter" @after-leave="onAfterLeave">
      <div
        v-if="visibleValue"
        :class="e('overlay')"
        role="dialog"
        :aria-label="title || t('drawer.title')"
        :aria-modal="true"
        @click.self="handleOverlayClick"
        @keydown="onKeydown"
      >
        <!-- containerRef: Vue 3 template ref type limitation — Ref<HTMLElement | undefined> vs expected Ref<HTMLElement> -->
        <div
          :ref="containerRef as unknown as Ref<HTMLElement>"
          :class="drawerClasses"
          :style="drawerStyle"
        >
          <!-- Header -->
          <div v-if="showHeader" :class="e('header')">
            <h3 :class="e('title')">{{ title }}</h3>
            <button
              type="button"
              v-if="closable"
              :class="e('close')"
              :aria-label="t('drawer.close')"
              @click="handleClose"
            >
              <YdIcon name="close" :size="18" />
            </button>
          </div>

          <!-- Body -->
          <div :class="[e('body'), loading && e('body--loading')]">
            <slot />
            <Transition name="yd-drawer-fade">
              <div v-if="loading" :class="e('loading')">
                <YdSpin :size="32" />
              </div>
            </Transition>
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
import "./drawer.css";
import { computed, type Ref } from "vue";
import { cn } from "../../../utils/core";
import { useOverlay } from "../../../composables/use-overlay";
import { useFocusTrap } from "../../../composables/use-focus-trap";
import { useNamespace } from "../../../composables/use-namespace";
import { useDirection } from "../../../composables/use-direction";
import { t } from "../../../locales/index.js";
import YdIcon from "../../base/icon/icon.vue";
import YdButton from "../../base/button/button.vue";
import YdSpin from "../spin/spin.vue";
const { e } = useNamespace("yd-drawer");
const { mirrorSide } = useDirection();

defineOptions({
  name: "YdDrawer",
});

/**
 * YdDrawer Props
 * @description 抽屉组件，从一侧滑入的对话框
 */
interface Props {
  /** 绑定值，控制抽屉显示 */
  modelValue?: boolean;
  /** 抽屉标题 */
  title?: string;
  /** 抽屉位置 */
  placement?: "left" | "right" | "top" | "bottom";
  /** 抽屉宽度/高度 */
  width?: string | number;
  /** 是否显示头部 */
  showHeader?: boolean;
  /** 是否显示底部按钮区 */
  showFooter?: boolean;
  /** 是否显示关闭按钮 */
  closable?: boolean;
  /** 点击遮罩是否可关闭 */
  maskClosable?: boolean;
  /** 是否使用 Teleport */
  teleport?: boolean;
  /** 加载状态 */
  loading?: boolean;
  /** 取消按钮文本 */
  cancelText?: string;
  /** 确认按钮文本 */
  confirmText?: string;
  /** 确认按钮加载状态 */
  confirmLoading?: boolean;
}

const props = withDefaults(defineProps<Props>(), {
  modelValue: false,
  title: "",
  placement: "right",
  width: 400,
  showHeader: true,
  showFooter: false,
  closable: true,
  maskClosable: true,
  teleport: true,
  loading: false,
  cancelText: t("modal.cancel"),
  confirmText: t("modal.confirm"),
  confirmLoading: false,
});

interface Emits {
  (e: "update:modelValue", value: boolean): void;
  (e: "open"): void;
  (e: "close"): void;
  (e: "confirm"): void;
  (e: "cancel"): void;
}

const emit = defineEmits<Emits>();

const {
  visibleValue,
  containerRef,
  handleOverlayClick,
  onAfterEnter,
  onAfterLeave,
  handleClose,
  setVisible,
} = useOverlay(
  computed(() => props.modelValue),
  (val) => emit("update:modelValue", val),
  () => emit("close"),
  () => emit("open"),
  // 同 modal：静态对象只在 setup 求值一次，运行时改 maskClosable 不生效
  () => ({ maskClosable: props.maskClosable }),
);

/**
 * 实际生效的方位。
 *
 * `placement` 是**用户意图**（"从结束侧滑出"），默认 `"right"` 在 LTR 下
 * 就是结束侧。RTL 下用户说 `"right"` 仍应得到"结束侧"的语义 ——
 * 所以这里按方向镜像一次，再拿去选类名。
 *
 * ⚠️ CSS 侧 `.yd-drawer--left/--right` 保持**物理**定位与物理 `translateX`
 * 动画是**正确**的：这两个类描述的是"这一侧的抽屉"，方向已由本计算决定。
 * 若把它们改成逻辑属性，RTL 下 `--right` 类会跑到左侧，动画却仍从右边滑入。
 */
const effectivePlacement = computed(() => mirrorSide(props.placement));

const isVertical = computed(
  () => effectivePlacement.value === "top" || effectivePlacement.value === "bottom",
);

const drawerStyle = computed(() => {
  /**
   * ⚠️ 数字分支必须校验有限性（第九十一轮）：`width: NaN` 拼出 `"NaNpx"` 被浏览器
   * 丢弃，抽屉尺寸回到 `auto` —— 贴边的抽屉会缩成内容宽度，遮罩下只剩一条细条，
   * 看起来像抽屉根本没打开。非法值回落默认 400；`0` 保留（收起态合法）。
   */
  const size =
    typeof props.width === "number"
      ? Number.isFinite(props.width) && props.width >= 0
        ? `${props.width}px`
        : "400px"
      : props.width;
  return isVertical.value ? { height: size } : { width: size };
});

// a11y F1：焦点圈闭
const { handleTabKey, focusFirst } = useFocusTrap(containerRef);
function onKeydown(e: KeyboardEvent) {
  // Esc 统一走 use-overlay 的 document 级监听（见 modal.vue 同注释），避免双重 close
  handleTabKey(e);
}
const drawerClasses = computed(() => cn("yd-drawer", `yd-drawer--${effectivePlacement.value}`));

/**
 * 处理确认按钮点击
 */
function handleConfirm() {
  emit("confirm");
}

/**
 * 处理取消按钮点击
 */
function handleCancel() {
  visibleValue.value = false;
  emit("update:modelValue", false);
  emit("cancel");
}

defineExpose({
  /** 打开时聚焦首个可聚焦元素（a11y F1） */
  focusFirst,
  open: () => {
    setVisible(true);
  },
  close: () => {
    setVisible(false);
  },
});
</script>
