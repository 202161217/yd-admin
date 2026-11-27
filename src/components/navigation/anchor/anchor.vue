<template>
  <div :class="cn('yd-anchor')">
    <div v-for="item in items" :key="item.href" :class="e('link')">
      <a
        :href="item.href"
        :class="[e('title'), { [e('title--active')]: activeHref === item.href }]"
        @click.prevent="handleClick(item)"
        >{{ item.title }}</a
      >
      <div v-if="item.children?.length" :class="e('children')">
        <a
          v-for="child in item.children"
          :key="child.href"
          :href="child.href"
          :class="[e('child'), { [e('child--active')]: activeHref === child.href }]"
          @click.prevent="handleClick(child)"
          >{{ child.title }}</a
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./anchor.css";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { scrollBehavior } from "../../../utils/prefers-reduced-motion";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-anchor");
defineOptions({ name: "YdAnchor" });
export interface AnchorItem {
  title: string;
  href: string;
  children?: AnchorItem[];
}
interface Props {
  items?: AnchorItem[];
  offset?: number;
  bounds?: number;
}
const props = withDefaults(defineProps<Props>(), {
  items: () => [],
  offset: 0,
  bounds: 5,
});
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const items = computed<AnchorItem[]>(() => {
  const list = Array.isArray(props.items) ? props.items : [];
  return list.some((item) => !item) ? list.filter(Boolean) : list;
});

/**
 * ⚠️ `offset` / `bounds` 必须归一（第九十一轮），原因比样式类缺陷更重：
 * 它们拼进 `rootMargin` 字符串，而 `IntersectionObserver` 构造时**会解析** `rootMargin`，
 * 非法值直接抛 `SyntaxError: rootMargin must be specified in pixels or percent`
 * —— 不是样式失效，是**组件挂载即失败**，锚点导航整个不可用，控制台还会显示一条
 * 与「offset 传错了」毫不相干的错误。非有限值回落各自的默认值 0 / 5。
 */
function safeNumber(value: number, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

interface Emits {
  (e: "change", href: string): void;
}
const emit = defineEmits<Emits>();
const activeHref = ref("");
let observer: IntersectionObserver | null = null;
const visibleTargets = new Map<string, number>();

function handleClick(item: AnchorItem) {
  activeHref.value = item.href;
  emit("change", item.href);
  // Validate href is a safe fragment selector before DOM query
  if (!item.href || !item.href.startsWith("#")) return;
  const id = item.href.slice(1);
  if (!id || !/^[a-zA-Z0-9_-]+$/.test(id)) return;
  const target = document.getElementById(id);
  if (target) {
    target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
  }
}

function getActiveHref(): string {
  let bestHref = "";
  let bestRatio = Infinity;
  for (const [href, ratio] of visibleTargets) {
    if (ratio < bestRatio) {
      bestRatio = ratio;
      bestHref = href;
    }
  }
  return bestHref;
}

function setupObserver() {
  if (!items.value.length) return;
  // 运行环境可能没有 IntersectionObserver（旧浏览器、内嵌 WebView、SSR 后的
  // 受限宿主）。裸构造会在 onMounted 里直接抛 TypeError，整棵组件树挂载失败 ——
  // 锚点列表本身完全不依赖它，缺这个 API 时降级为「只渲染列表 + 点击跳转」。
  if (typeof IntersectionObserver === "undefined") return;
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const href = `#${entry.target.id}`;
        if (entry.isIntersecting) {
          visibleTargets.set(href, entry.intersectionRatio);
        } else {
          visibleTargets.delete(href);
        }
      }
      const newActive = getActiveHref();
      if (newActive && newActive !== activeHref.value) {
        activeHref.value = newActive;
        emit("change", newActive);
      }
    },
    {
      rootMargin: `-${safeNumber(props.offset, 0)}px 0px -${safeNumber(props.bounds, 5)}% 0px`,
      threshold: [0, 0.1, 0.25, 0.5, 0.75, 1],
    },
  );
  const allHrefs = collectHrefs(items.value);
  for (const href of allHrefs) {
    const id = href.startsWith("#") ? href.slice(1) : href;
    const target = document.getElementById(id);
    if (target) observer.observe(target);
  }
}

function collectHrefs(items: AnchorItem[]): string[] {
  const hrefs: string[] = [];
  for (const item of items) {
    hrefs.push(item.href);
    if (item.children?.length) {
      hrefs.push(...collectHrefs(item.children));
    }
  }
  return hrefs;
}

function cleanupObserver() {
  if (observer) {
    observer.disconnect();
    observer = null;
  }
  visibleTargets.clear();
}

onMounted(() => {
  setupObserver();
});

watch(
  () => items.value,
  () => {
    cleanupObserver();
    setupObserver();
  },
  { deep: true },
);

onUnmounted(() => {
  cleanupObserver();
});
</script>
