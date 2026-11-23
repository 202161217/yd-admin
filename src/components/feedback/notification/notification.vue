<template>
  <Transition name="yd-notification" @after-leave="onDestroy">
    <div v-if="visible" :class="notificationClasses" :style="notificationStyle">
      <div :class="e('header')">
        <span :class="e('icon')">
          <YdIcon v-if="variant === 'success'" name="success-circle" :size="18" />
          <YdIcon v-else-if="variant === 'warning'" name="warning-circle" :size="18" />
          <YdIcon v-else-if="variant === 'error'" name="error-circle" :size="18" />
          <YdIcon v-else name="info-circle" :size="18" />
        </span>
        <span :class="e('title')">{{ displayTitle }}</span>
        <button
          type="button"
          v-if="closable"
          :class="e('close')"
          :aria-label="t('common.close')"
          @click="close"
        >
          <YdIcon name="close" :size="14" />
        </button>
      </div>
      <div v-if="message" :class="e('content')">{{ message }}</div>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import "./notification.css";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { cn, normalizeDelay } from "../../../utils/core";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales/index.js";
const { e } = useNamespace("yd-notification");

defineOptions({ name: "YdNotification" });

interface Props {
  title?: string;
  message?: string;
  /** 语义变体 */
  variant?: "info" | "success" | "warning" | "error";
  duration?: number;
  closable?: boolean;
  offset?: number;
}

const props = withDefaults(defineProps<Props>(), {
  title: "",
  message: "",
  variant: undefined,
  duration: 4500,
  closable: true,
  offset: 0,
});

const displayTitle = computed(() => props.title || t("notification.title"));

interface Emits {
  (e: "destroy"): void;
}

const emit = defineEmits<Emits>();
const visible = ref(true);
let timer: ReturnType<typeof setTimeout>;

const notificationClasses = computed(() =>
  cn("yd-notification", `yd-notification--${props.variant ?? "info"}`),
);
/**
 * ⚠️ `offset` 必须归一（第九十一轮）：它是堆叠基准，`NaN` 拼出 `"top: NaNpx"`
 * 被浏览器丢弃 ⇒ 该条通知落到 `auto`、脱离右上角堆叠并撞上后续条目。
 * 非法值回落 0；负数保留。
 */
const notificationStyle = computed(() => ({
  top: `${typeof props.offset === "number" && Number.isFinite(props.offset) ? props.offset : 0}px`,
}));

function close() {
  visible.value = false;
}

function onDestroy() {
  emit("destroy");
}

onMounted(() => {
  /**
   * ⚠️ `duration` 必须归一（第九十轮）：`> 0` 挡不住 `Infinity` / `NaN` ——
   * `setTimeout(fn, Infinity)` 被规范钳到 **1ms**，于是「永不自动关闭」的意图
   * **反转成立刻关闭**。非法值回落默认 4500，`0` 保留为合法值（不自动关闭）。
   */
  const ms = normalizeDelay(props.duration, 4500);
  if (ms > 0) {
    timer = setTimeout(() => {
      visible.value = false;
    }, ms);
  }
});

onUnmounted(() => {
  clearTimeout(timer);
});
</script>
