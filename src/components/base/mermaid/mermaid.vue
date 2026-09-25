<template>
  <div :class="classes">
    <div v-if="showSourceToggle" :class="ns.e('bar')">
      <button type="button" :class="ns.e('src-btn')" @click="showSource = !showSource">
        {{ showSource ? t("mermaid.render") : t("mermaid.viewSource") }}
      </button>
    </div>

    <div v-if="showSource" :class="ns.e('src')">
      <YdCodeBlock language="mermaid" :code="code" copyable />
    </div>

    <template v-else>
      <div
        v-if="loading"
        :class="ns.e('skeleton')"
        role="status"
        :aria-label="t('mermaid.loading')"
      />
      <div v-else-if="error && fallback" :class="ns.e('error')">
        <YdCodeBlock language="mermaid" :code="code" copyable />
      </div>
      <div v-else-if="error" :class="ns.e('error-msg')">{{ error }}</div>
      <div v-else :class="ns.e('svg')" v-html="svg" />
    </template>
  </div>
</template>

<script setup lang="ts">
import "./mermaid.css";
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import { cn } from "../../../utils";
import { renderMermaidSvg } from "../../../utils/mermaid-render.js";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdCodeBlock from "../code-block/code-block.vue";
import type { MermaidProps } from "./types";

defineOptions({
  name: "YdMermaid",
});

const props = withDefaults(defineProps<MermaidProps>(), {
  fallback: true,
  showSourceToggle: true,
});

const ns = useNamespace("yd-mermaid");
const { t } = useI18nSafe();

const svg = ref("");
const loading = ref(true);
const error = ref<string | null>(null);
const showSource = ref(false);

const classes = computed(() => cn("yd-mermaid"));

// 竞态保护：旧一次渲染的结果不得覆盖新一次（render 内含动态 import 等待）
let renderSeq = 0;
async function render() {
  loading.value = true;
  error.value = null;
  const ticket = ++renderSeq;
  try {
    svg.value = await renderMermaidSvg(props.code);
  } catch (e) {
    // 未安装 mermaid 或渲染失败：回退为代码块（由 template 处理）
    error.value = e instanceof Error ? e.message : String(e);
  } finally {
    if (ticket === renderSeq) {
      loading.value = false;
    }
  }
}

onMounted(render);

// 300ms 防抖：代码连续变更（如流式回填）期间不逐次触发渲染
let debounceTimer: ReturnType<typeof setTimeout> | null = null;
watch(
  () => props.code,
  () => {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void render();
    }, 300);
  },
);

onUnmounted(() => {
  if (debounceTimer) clearTimeout(debounceTimer);
});
</script>
