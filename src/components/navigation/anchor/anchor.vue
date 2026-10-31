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
import { onMounted, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
const { e } = useNamespace("yd-anchor");
defineOptions({ name: "YdAnchor" });
interface AnchorItem {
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
    target.scrollIntoView({ behavior: "smooth", block: "start" });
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
  if (!props.items.length) return;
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
      rootMargin: `-${props.offset}px 0px -${props.bounds}% 0px`,
      threshold: [0, 0.1, 0.25, 0.5, 0.75, 1],
    },
  );
  const allHrefs = collectHrefs(props.items);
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
  () => props.items,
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
