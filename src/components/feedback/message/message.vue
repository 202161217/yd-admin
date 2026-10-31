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
      <button v-if="closable" :class="e('close')" :aria-label="t('common.close')" @click="close">
        <YdIcon name="close" :size="14" />
      </button>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import "./message.css";
import { computed, onMounted, onUnmounted, ref } from "vue";
import { cn } from "../../../utils/core";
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

const messageStyle = computed(() => ({ top: `${props.offset}px` }));

function close() {
  visible.value = false;
}

function onDestroy() {
  emit("destroy");
}

onMounted(() => {
  if (props.duration > 0) {
    timer = setTimeout(() => {
      visible.value = false;
    }, props.duration);
  }
});

onUnmounted(() => {
  clearTimeout(timer);
});
</script>
