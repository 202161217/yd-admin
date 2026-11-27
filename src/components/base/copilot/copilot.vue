<template>
  <div :class="classes">
    <button
      v-if="showTrigger"
      ref="triggerRef"
      type="button"
      :class="ns.e('trigger')"
      :aria-label="t('copilot.open')"
      :aria-expanded="opened"
      aria-haspopup="dialog"
      @click="toggle"
    >
      <YdIcon name="sparkles" :size="22" />
    </button>

    <Teleport to="body">
      <div v-if="opened" :class="ns.e('overlay')" @click.self="onOverlay">
        <aside
          ref="panelRef"
          :class="ns.e('drawer')"
          :style="panelStyle"
          role="dialog"
          aria-modal="true"
          :aria-label="resolvedTitle"
          @keydown="onKeydown"
        >
          <header v-if="showOwnHeader" :class="ns.e('header')">
            <span>{{ resolvedTitle }}</span>
            <button
              type="button"
              :class="ns.e('close')"
              :aria-label="t('copilot.close')"
              @click="close"
            >
              <YdIcon name="close" :size="16" />
            </button>
          </header>

          <div :class="ns.e('body')">
            <slot>
              <!-- 内置默认组合：抽屉 + ChatPage（含 PromptInput），业务零拼装 -->
              <YdChatPage
                :size="size"
                :title="resolvedTitle"
                :messages="messages"
                :model="model"
                :models="modelsSafe"
                :streaming="streaming"
                :streaming-content="streamingContent"
                :placeholder="placeholder"
                :disabled="disabled"
                :show-sidebar="false"
                :show-model-selector="modelsSafe.length > 0"
                @send="(content: string, files: File[]) => emit('send', content, files)"
                @stop="emit('stop')"
                @regenerate="(messageId: string) => emit('regenerate', messageId)"
                @select-model="(name: string) => emit('select-model', name)"
              >
                <!-- 关闭按钮并入 ChatPage 自己的头部，避免出现两条标题栏 -->
                <template #header-right>
                  <button
                    type="button"
                    :class="ns.e('close')"
                    :aria-label="t('copilot.close')"
                    @click="close"
                  >
                    <YdIcon name="close" :size="16" />
                  </button>
                </template>
              </YdChatPage>
            </slot>
          </div>
        </aside>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./copilot.css";
import { computed, nextTick, ref, useSlots, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import { useFocusTrap } from "../../../composables/use-focus-trap";
import { useBodyScrollLock } from "../../../composables/use-body-scroll-lock";
import { useEscapeLayer } from "../../../composables/use-escape-layer";
import YdIcon from "../icon/icon.vue";
import YdChatPage from "../chat-page/chat-page.vue";
import type { CopilotProps } from "./types";

defineOptions({
  name: "YdCopilot",
});

const props = withDefaults(defineProps<CopilotProps>(), {
  title: "",
  variant: "panel",
  width: 420,
  closeOnOverlay: true,
  closeOnEsc: true,
  showTrigger: true,
  showHeader: true,
  messages: () => [],
  streaming: false,
  streamingContent: "",
  placeholder: "",
  disabled: false,
  model: "",
  models: () => [],
  size: "medium",
});

const emit = defineEmits<{
  (e: "update:modelValue", v: boolean): void;
  (e: "open"): void;
  (e: "close"): void;
  (e: "send", content: string, files: File[]): void;
  (e: "stop"): void;
  (e: "regenerate", messageId: string): void;
  (e: "select-model", name: string): void;
}>();

const ns = useNamespace("yd-copilot");
const { t } = useI18nSafe();
const slots = useSlots();

/**
 * 归一后的模型列表。
 *
 * `withDefaults` 只兜 `undefined`：消费者显式传 `:models="null"` 时 `null` 原样进来，
 * 模板两处 `models.length`（传子组件 + 决定是否显示选择器）都会抛 TypeError ——
 * `copilot` 挂载即崩。两处读取点统一从这里取。
 */
const modelsSafe = computed(() => (Array.isArray(props.models) ? props.models : []));

const triggerRef = ref<HTMLButtonElement | null>(null);
const panelRef = ref<HTMLElement | null>(null);

/** 展开状态（受控 v-model） */
const opened = computed({
  get: () => props.modelValue ?? false,
  set: (v) => emit("update:modelValue", v),
});

/** 未提供默认插槽时走内置 ChatPage 组合 */
const builtinMode = computed(() => !slots.default);

// 抽屉/浮层打开期间锁 body 滚动（引用计数基建）
useBodyScrollLock(computed(() => opened.value));
/** Escape 层级栈：与宿主 Modal / Drawer 叠开时只有最上层响应 */
const escapeLayer = useEscapeLayer(() => opened.value);

const resolvedTitle = computed(() => props.title || t("copilot.title"));

/**
 * 插槽模式渲染自带标题栏（与改前一致）；内置模式一律关掉——标题与关闭按钮
 * 并入 `YdChatPage` 自己的头部，避免出现上下两条标题栏。
 *
 * 注：`showHeader` 必须给显式默认值 `true`。Vue 对 `Boolean` 类型且未传的 prop
 * 会强制转成 `false`，若留空（`undefined`）则「未传」与「显式 false」无法区分。
 */
const showOwnHeader = computed(() => props.showHeader && !builtinMode.value);

// a11y F1：焦点圈闭（复用 Drawer/Modal 同一实现）
const { handleTabKey, focusFirst } = useFocusTrap(panelRef);

function toggle(): void {
  opened.value = !opened.value;
}

function close(): void {
  opened.value = false;
}

function onOverlay(): void {
  if (props.closeOnOverlay) close();
}

function onKeydown(e: KeyboardEvent): void {
  if (e.key === "Escape" || e.key === "Esc" || e.keyCode === 27) {
    // ⚠️ 必须先经 `claim()`：本监听挂在抽屉根元素上，宿主 Modal / Drawer 的
    // 焦点陷阱在 `document` 上 —— 互不知情时一次按键会同时关掉两层。
    // Tab 圈闭与层级无关，认领失败时仍要照常执行。
    if (props.closeOnEsc && escapeLayer.claim(e)) close();
    return;
  }
  handleTabKey(e);
}

/**
 * 打开时把焦点移入面板，关闭时归还触发球——键盘用户不会丢失位置。
 *
 * ⚠️ 必须 `immediate: true`：`opened` 由 `v-model` 传入，首帧即 `true` 是常见用法
 * （路由直达 / 唤起态恢复）。没有 `immediate` 时焦点留在 body、`open` 事件不触发，
 * Esc 也完全无响应 —— 面板的 keydown 挂在抽屉根元素上，收不到 document 级按键。
 * 首帧即关闭（`prev === undefined`）时必须直接返回，否则会虚假 emit 一次 `close`
 * 并把焦点抢给触发球。
 */
watch(
  opened,
  (open, prev) => {
    if (open) {
      emit("open");
      void nextTick(() => focusFirst());
      return;
    }
    if (prev === undefined) return;
    emit("close");
    triggerRef.value?.focus();
  },
  { immediate: true },
);

/**
 * 面板宽度以 CSS 变量形式注入，脏值不会报错、只会**静默丢掉宽度声明**：
 * `null` → `"nullpx"`、`NaN` → `"NaNpx"`、`Infinity` → `"Infinitypx"` 全是非法长度，
 * 浏览器回落到 CSS 里的默认值或 `auto`，抽屉宽度与设计不符且极难归因。
 */
const safeWidth = computed(() => {
  const v = props.width;
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? v : 420;
});

const panelStyle = computed<Record<string, string>>(() => ({
  "--yd-copilot-width": `${safeWidth.value}px`,
}));

const classes = computed(() =>
  cn("yd-copilot", `yd-copilot--${props.variant}`, {
    "yd-copilot--builtin": builtinMode.value,
  }),
);

defineExpose({
  /** 打开时聚焦面板内首个可聚焦元素（a11y F1） */
  focusFirst,
  open: () => {
    opened.value = true;
  },
  close,
});
</script>
