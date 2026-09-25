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
        <textarea
          v-if="split && editable"
          :class="ns.e('editor')"
          :value="content"
          :aria-label="t('artifact.edit')"
          @input="onEdit"
        />
        <iframe
          :class="ns.e('sandbox')"
          sandbox="allow-scripts"
          :title="t('artifact.previewFrame')"
          :srcdoc="content"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import "./artifact.css";
import { computed, ref, watch } from "vue";
import { cn } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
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

watch(
  () => props.artifact.content,
  (v) => {
    if (v !== content.value) content.value = v;
  },
);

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
