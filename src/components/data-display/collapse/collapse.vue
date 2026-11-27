<template>
  <div :class="collapseClasses">
    <div v-for="item in itemsSafe" :key="item.key" :class="e('item')">
      <div
        :class="[
          e('header'),
          {
            [e('header--active')]: activeKeySet.has(item.key),
            [e('header--disabled')]: item.disabled,
          },
        ]"
        role="button"
        tabindex="0"
        :aria-expanded="activeKeySet.has(item.key)"
        :aria-disabled="item.disabled || undefined"
        @click="handleToggle(item)"
        @keydown.enter="handleToggle(item)"
        @keydown.space.prevent="handleToggle(item)"
      >
        <span :class="e('title')">{{ item.title }}</span>
        <span :class="[e('arrow'), { [e('arrow--active')]: activeKeySet.has(item.key) }]">▾</span>
      </div>
      <Transition
        @before-enter="beforeEnter"
        @enter="enter"
        @after-enter="afterEnter"
        @before-leave="beforeLeave"
        @leave="leave"
        @after-leave="afterLeave"
      >
        <div v-if="activeKeySet.has(item.key)" :class="e('content')">
          <div :class="e('body')">
            <slot :name="item.key">{{ item.content }}</slot>
          </div>
        </div>
      </Transition>
    </div>
    <YdEmpty
      v-if="showEmpty && itemsSafe.length === 0"
      :description="emptyText || t('empty.description')"
    />
  </div>
</template>

<script setup lang="ts">
import "./collapse.css";
import { computed, ref, watch, onUnmounted } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdEmpty from "../empty/empty.vue";
const { e } = useNamespace("yd-collapse");
const { t } = useI18nSafe();

defineOptions({ name: "YdCollapse" });

export interface CollapseItem {
  key: string;
  title: string;
  content?: string;
  disabled?: boolean;
}

interface Props {
  items?: CollapseItem[];
  accordion?: boolean;
  modelValue?: string[];
  showEmpty?: boolean;
  emptyText?: string;
}
const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  accordion: false,
  modelValue: () => [],
  showEmpty: true,
  emptyText: "",
});
interface Emits {
  (e: "update:modelValue", value: string[]): void;
  (e: "change", value: string[]): void;
}
const emit = defineEmits<Emits>();
// 消费者可能显式传 null（接口未就绪时是常态）：`withDefaults` 只兜 undefined。
// `activeKeys` 直接承接 props 值参与 `.indexOf()` / 展开运算 —— 显式 null 时点击项头
// 会抛 TypeError（Vue 仅打一条 Unhandled error 警告，展开动画与状态全静默失效）。
const activeKeys = ref<string[]>(props.modelValue ?? []);
const activeKeySet = computed(() => new Set(activeKeys.value));

watch(
  () => props.modelValue,
  (val) => {
    activeKeys.value = val ?? [];
  },
);

const collapseClasses = computed(() => cn("yd-collapse"));

/**
 * 归一后的折叠面板项。
 * `withDefaults` 只兜 `undefined`：数组项为 `null`（后端稀疏结果、`any` 化的
 * 接口层）时模板读 `item.key` / `item.title` 会抛 TypeError，整块折叠面板挂载即崩。
 */
const itemsSafe = computed(() => {
  const list = props.items ?? [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

// 过渡兜底定时器集合：组件卸载时统一清理，避免卸载后仍回调
const pendingTimeouts = new Set<ReturnType<typeof setTimeout>>();
function scheduleTimeout(fn: () => void, ms: number): void {
  const timer = setTimeout(() => {
    pendingTimeouts.delete(timer);
    fn();
  }, ms);
  pendingTimeouts.add(timer);
}
onUnmounted(() => {
  pendingTimeouts.forEach(clearTimeout);
  pendingTimeouts.clear();
});

// Transition hooks for smooth height animation
function beforeEnter(el: Element) {
  const htmlEl = el as HTMLElement;
  htmlEl.style.height = "0";
  htmlEl.style.overflow = "hidden";
}
function enter(el: Element, done: () => void) {
  const htmlEl = el as HTMLElement;
  htmlEl.style.height = "auto";
  const height = htmlEl.scrollHeight;
  htmlEl.style.height = "0";
  let called = false;
  const safeDone = () => {
    if (called) return;
    called = true;
    done();
  };
  requestAnimationFrame(() => {
    htmlEl.style.height = `${height}px`;
    htmlEl.addEventListener("transitionend", safeDone, { once: true });
    scheduleTimeout(safeDone, 350);
  });
}
function afterEnter(el: Element) {
  const htmlEl = el as HTMLElement;
  htmlEl.style.height = "";
  htmlEl.style.overflow = "";
}
function beforeLeave(el: Element) {
  const htmlEl = el as HTMLElement;
  htmlEl.style.height = `${el.scrollHeight}px`;
  htmlEl.style.overflow = "hidden";
}
function leave(el: Element, done: () => void) {
  const htmlEl = el as HTMLElement;
  let called = false;
  const safeDone = () => {
    if (called) return;
    called = true;
    done();
  };
  requestAnimationFrame(() => {
    htmlEl.style.height = "0";
    htmlEl.addEventListener("transitionend", safeDone, { once: true });
    scheduleTimeout(safeDone, 350);
  });
}
function afterLeave(el: Element) {
  const htmlEl = el as HTMLElement;
  htmlEl.style.height = "";
  htmlEl.style.overflow = "";
}

function handleToggle(item: CollapseItem) {
  if (item.disabled) return;
  if (props.accordion) {
    activeKeys.value = activeKeySet.value.has(item.key) ? [] : [item.key];
  } else {
    const idx = activeKeys.value.indexOf(item.key);
    activeKeys.value =
      idx > -1
        ? [...activeKeys.value.slice(0, idx), ...activeKeys.value.slice(idx + 1)]
        : [...activeKeys.value, item.key];
  }
  emit("update:modelValue", activeKeys.value);
  emit("change", activeKeys.value);
}
</script>
