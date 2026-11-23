<template>
  <Transition name="yd-message" @after-leave="onDestroy">
    <div v-if="visible" :class="messageClasses" :style="messageStyle">
      <span :class="e('icon')">
        <YdIcon
          :name="
            variant === 'success'
              ? 'success-circle'
              : variant === 'warning'
                ? 'warning-circle'
                : variant === 'error'
                  ? 'error-circle'
                  : 'info-circle'
          "
          :size="16"
        />
      </span>
      <span :class="e('content')">{{ content }}</span>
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
  </Transition>
</template>

<script setup lang="ts">
import "./message.css";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { cn, normalizeDelay } from "../../../utils/core";
import YdIcon from "../../base/icon/icon.vue";
import { useNamespace } from "../../../composables/use-namespace";
import { t } from "../../../locales";
const { e } = useNamespace("yd-message");

defineOptions({
  name: "YdMessage",
});

interface Props {
  /** 语义变体 */
  variant?: "info" | "success" | "warning" | "error";
  content?: string;
  duration?: number;
  closable?: boolean;
  offset?: number;
}

const props = withDefaults(defineProps<Props>(), {
  variant: undefined,
  content: "",
  duration: 3000,
  closable: false,
  offset: 0,
});

interface Emits {
  (e: "destroy"): void;
}

const emit = defineEmits<Emits>();

const visible = ref(true);
let timer: ReturnType<typeof setTimeout>;

const messageClasses = computed(() => cn("yd-message", `yd-message--${props.variant ?? "info"}`));

/**
 * ⚠️ `offset` 必须归一（第九十一轮）：它是**堆叠基准**，由 `Message.config()` 的重排
 * 逻辑写入每条消息。`NaN` 拼出 `"top: NaNpx"` 被浏览器丢弃后回到 `auto`，
 * 该消息跳出自适应堆叠、直接压在页面顶部，并让后续消息的累计高度全部错位。
 * 非法值回落 0（页面顶端，与默认一致）；负数保留（向上偏移是合法用法）。
 */
const messageStyle = computed(() => ({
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
   * `setTimeout(fn, Infinity)` 被规范钳到 **1ms**（Node 直接告警
   * `TimeoutOverflowWarning`，浏览器同样把超时值截成 32 位），于是
   * 「设成 Infinity 表示永不自动关闭」的意图**反转成立刻关闭**，且毫无报错。
   * `NaN` 同样落到 1ms。非法值回落默认 3000，`0` 保留为合法值（不自动关闭）。
   */
  const ms = normalizeDelay(props.duration, 3000);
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
