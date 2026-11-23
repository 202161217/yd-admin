<template>
  <div :class="classes">
    <template v-if="isChart">
      <YdChartLine
        v-if="chartType === 'line'"
        :categories="chartOption?.categories"
        :series="seriesProp"
        :data="chartOption?.data"
        :height="chartOption?.height ?? 360"
      />
      <YdChartBar
        v-else-if="chartType === 'bar'"
        :categories="chartOption?.categories"
        :series="seriesProp"
        :data="chartOption?.data"
        :height="chartOption?.height ?? 360"
      />
      <YdChartPie
        v-else-if="chartType === 'pie'"
        :data="chartOption?.data"
        :height="chartOption?.height ?? 360"
      />
      <YdChartDonut
        v-else-if="chartType === 'donut'"
        :data="chartOption?.data"
        :height="chartOption?.height ?? 360"
      />
    </template>

    <template v-else-if="isCode">
      <div :class="ns.e('code-wrap')">
        <textarea
          v-if="split && editable"
          :class="ns.e('editor')"
          :value="content"
          :aria-label="t('artifact.edit')"
          @input="onEdit"
        />
        <YdCodeBlock
          :language="artifact.language || 'text'"
          :filename="artifact.filename"
          :code="content"
          copyable
          show-line-numbers
        />
      </div>
    </template>

    <template v-else-if="isMarkdown">
      <div :class="ns.e('md-wrap')">
        <textarea
          v-if="split && editable"
          :class="ns.e('editor')"
          :value="content"
          :aria-label="t('artifact.edit')"
          @input="onEdit"
        />
        <YdMarkdown :model-value="content" :editable="false" />
      </div>
    </template>

    <template v-else-if="isHtml">
      <div :class="ns.e('html-wrap')">
        <!-- Web Preview 工具栏（I4 / W5-5）：刷新 / 新窗打开 / loading -->
        <div :class="ns.e('preview-bar')">
          <span v-if="!previewLoaded" :class="ns.e('preview-loading')">
            {{ t("artifact.previewLoading") }}
          </span>
          <span v-else :class="ns.e('preview-spacer')" aria-hidden="true"></span>
          <button
            type="button"
            :class="ns.e('preview-btn')"
            :aria-label="t('artifact.refreshPreview')"
            :title="t('artifact.refreshPreview')"
            @click="refreshPreview"
          >
            <YdIcon name="refresh" :size="13" aria-hidden="true" />
          </button>
          <button
            type="button"
            :class="ns.e('preview-btn')"
            :aria-label="t('artifact.openInNewWindow')"
            :title="t('artifact.openInNewWindow')"
            @click="openInNewWindow"
          >
            <YdIcon name="external-link" :size="13" aria-hidden="true" />
          </button>
        </div>
        <textarea
          v-if="split && editable"
          :class="ns.e('editor')"
          :value="content"
          :aria-label="t('artifact.edit')"
          @input="onEdit"
        />
        <iframe
          :key="previewKey"
          :class="ns.e('sandbox')"
          sandbox="allow-scripts"
          :title="t('artifact.previewFrame')"
          :srcdoc="srcdocContent"
          @load="previewLoaded = true"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./artifact.css";
import { computed, onBeforeUnmount, ref, watch } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../../base/icon/icon.vue";
import YdCodeBlock from "../../base/code-block/code-block.vue";
import YdMarkdown from "../../base/markdown/markdown.vue";
import YdChartLine from "../chart/chart-line.vue";
import YdChartBar from "../chart/chart-bar.vue";
import YdChartPie from "../chart/chart-pie.vue";
import YdChartDonut from "../chart/chart-donut.vue";
import type { ArtifactProps, ArtifactSeriesItem } from "./types";

defineOptions({
  name: "YdArtifact",
});

const props = withDefaults(defineProps<ArtifactProps>(), {
  editable: true,
  split: false,
});

const emit = defineEmits<{
  (e: "update:content", value: string): void;
}>();

const ns = useNamespace("yd-artifact");
const { t } = useI18nSafe();

const content = ref(props.artifact.content);

// html 沙箱的 :srcdoc 每 token 重建整个 iframe 文档（全库最贵的流式渲染路径），
// 对外部流入做 200ms 合帧；流式结束（内容不再变化）由最终一帧保证一致。
// 编辑器侧（split 模式的 textarea）走 onEdit 直写，不经此防抖。
const SRCDOC_DEBOUNCE = 200;
let srcdocTimer: ReturnType<typeof setTimeout> | null = null;
const srcdocContent = ref(content.value);

watch(
  () => props.artifact.content,
  (v) => {
    if (v !== content.value) content.value = v;
  },
);

watch(content, (v) => {
  if (!isHtml.value) {
    srcdocTimer !== null && clearTimeout(srcdocTimer);
    srcdocTimer = null;
    srcdocContent.value = v;
    return;
  }
  if (srcdocTimer !== null) clearTimeout(srcdocTimer);
  srcdocTimer = setTimeout(() => {
    srcdocTimer = null;
    srcdocContent.value = content.value;
  }, SRCDOC_DEBOUNCE);
});

onBeforeUnmount(() => {
  if (srcdocTimer !== null) clearTimeout(srcdocTimer);
});

// —— Web Preview 工具栏（I4 / W5-5）——
const previewLoaded = ref(false);
const previewKey = ref(0);

function refreshPreview(): void {
  // key 自增强制重建 iframe（清空沙箱运行态，重新执行 srcdoc）
  previewLoaded.value = false;
  previewKey.value += 1;
}

function openInNewWindow(): void {
  // srcdoc 内容经 blob URL 落到新窗口；沙箱属性由浏览器同源策略接管，
  // 这里与 iframe 一致地只放纯内容（不含父页 origin 访问能力）
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return;
  const url = URL.createObjectURL(new Blob([srcdocContent.value], { type: "text/html" }));
  window.open(url, "_blank", "noopener");
  // ⚠️ 这个 URL **故意**不 revoke —— 全库唯一一处有意的例外，不要「顺手修复」。
  // 其余 createObjectURL 都是下载链（click 后 revoke），生命周期由我们掌握；
  // 这里 URL 是**新标签页的文档来源**：`noopener` 下 `window.open` 返回 null，
  // 既监听不到新窗口的 load（无法判断何时安全），也拿不到它的 location。
  // 任何定时/卸载时 revoke 都会让用户之后刷新该标签页变成白屏 —— 那是把
  // 一次点击泄漏一份 Blob（浏览器在标签页关闭后回收）换成功能损坏。
  // 代价可接受：仅在用户主动点击「新窗口打开」时发生，且单次 Blob ≈ 预览内容大小。
}

const isChart = computed(() => props.artifact.type === "chart");
const isCode = computed(() => props.artifact.type === "code");
const isMarkdown = computed(() => props.artifact.type === "markdown");
const isHtml = computed(() => props.artifact.type === "html");
const chartType = computed(() => props.artifact.chartOption?.chartType ?? "line");
const chartOption = computed(() => props.artifact.chartOption);
const seriesProp = computed<Array<{ name: string; data: number[] }>>(() => {
  const raw = props.artifact.chartOption?.series ?? [];
  return raw.map((s) => ({ name: s.name ?? "", data: toNumberArray(s.data) }));
});

function toNumberArray(d: ArtifactSeriesItem["data"]): number[] {
  if (!Array.isArray(d)) return [];
  if (typeof d[0] === "number") return d as number[];
  return (d as Array<{ value: number }>).map((x) => x.value);
}

const classes = computed(() =>
  cn("yd-artifact", {
    [`yd-artifact--split`]: props.split && props.editable,
  }),
);

function onEdit(e: Event) {
  const value = (e.target as HTMLTextAreaElement).value;
  content.value = value;
  emit("update:content", value);
}
</script>
