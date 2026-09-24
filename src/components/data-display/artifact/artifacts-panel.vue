<template>
  <div :class="classes">
    <!-- Tabs -->
    <div :class="ns.e('tabs')">
      <button
        v-for="item in artifacts"
        :key="item.id"
        type="button"
        :class="cn(ns.e('tab'), { [ns.is('active')]: item.id === activeId })"
        @click="activeId = item.id"
      >
        <YdIcon :name="iconFor(item.type)" :size="14" />
        <span :class="ns.e('tab-title')">{{ item.title }}</span>
      </button>
    </div>

    <!-- Toolbar -->
    <div :class="ns.e('toolbar')">
      <button
        type="button"
        :class="ns.e('btn')"
        :title="t('artifact.split')"
        :aria-pressed="split"
        @click="split = !split"
      >
        <YdIcon :name="split ? 'columns' : 'code'" :size="16" />
      </button>
      <button type="button" :class="ns.e('btn')" :title="t('artifact.copy')" @click="copyActive">
        <YdIcon name="copy" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('btn')"
        :title="t('artifact.download')"
        @click="downloadActive"
      >
        <YdIcon name="download" :size="16" />
      </button>
      <button
        v-if="versions.length > 1"
        type="button"
        :class="cn(ns.e('btn'), { [ns.is('active')]: showDiff })"
        :title="t('artifact.diff')"
        :aria-pressed="showDiff"
        @click="showDiff = !showDiff"
      >
        <YdIcon name="git-compare" :size="16" />
      </button>
      <button
        type="button"
        :class="ns.e('btn')"
        :title="t('artifact.fullscreen')"
        @click="fullscreen = true"
      >
        <YdIcon name="expand" :size="16" />
      </button>
    </div>

    <!-- Body -->
    <div :class="ns.e('body')">
      <!-- 版本对比视图（diff） -->
      <div v-if="showDiff" :class="ns.e('diff')">
        <div :class="ns.e('diff-summary')">
          <span :class="ns.e('diff-added')">+{{ diffStat.added }}</span>
          <span :class="ns.e('diff-removed')">-{{ diffStat.removed }}</span>
        </div>
        <div :class="ns.e('diff-body')" role="table" :aria-label="t('artifact.diff')">
          <div
            v-for="(line, i) in diffResult"
            :key="i"
            :class="[ns.e('diff-line'), ns.em('diff-line', line.type)]"
          >
            <span :class="ns.e('diff-sign')">{{
              line.type === "add" ? "+" : line.type === "remove" ? "-" : " "
            }}</span>
            <code :class="ns.e('diff-code')">{{ line.value }}</code>
          </div>
        </div>
      </div>

      <YdArtifact
        v-else-if="activeArtifact"
        :artifact="activeArtifact"
        :editable="true"
        :split="split"
        @update:content="onContentUpdate"
      />
      <div v-else :class="ns.e('empty')">{{ t("artifact.empty") }}</div>
    </div>

    <!-- 版本滑杆（I6） -->
    <div v-if="versions.length > 1" :class="ns.e('versions')">
      <span :class="ns.e('version-label')">
        {{ t("chatPage.versionLabel") }} {{ versionIndex + 1 }}/{{ versions.length }}
      </span>
      <input
        type="range"
        :min="0"
        :max="versions.length - 1"
        :value="versionIndex"
        :class="ns.e('version-slider')"
        :aria-label="t('chatPage.versionLabel')"
        @input="selectVersion(Number(($event.target as HTMLInputElement).value))"
      />
    </div>

    <!-- Fullscreen overlay -->
    <Teleport to="body">
      <div v-if="fullscreen" :class="ns.e('fullscreen')" role="dialog" aria-modal="true">
        <div :class="ns.e('fullscreen-bar')">
          <span>{{ activeArtifact?.title }}</span>
          <button
            type="button"
            :class="ns.e('btn')"
            :title="t('artifact.close')"
            @click="fullscreen = false"
          >
            <YdIcon name="x" :size="16" />
          </button>
        </div>
        <div :class="ns.e('fullscreen-body')">
          <YdArtifact
            v-if="activeArtifact"
            :artifact="activeArtifact"
            :editable="true"
            :split="true"
            @update:content="onContentUpdate"
          />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup lang="ts">
import "./artifacts-panel.css";
import { computed, ref, watch } from "vue";
import { cn, diffLines, diffSummary } from "../../../utils";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n";
import YdIcon from "../../base/icon/icon.vue";
import YdArtifact from "./artifact.vue";
import type { ArtifactItem, ArtifactType } from "./types";

defineOptions({
  name: "YdArtifactsPanel",
});

const props = withDefaults(
  defineProps<{
    artifacts: ArtifactItem[];
    /** 当前激活 artifact id */
    modelValue?: string;
    /** 默认分屏 */
    split?: boolean;
  }>(),
  { split: true },
);

const emit = defineEmits<{
  (e: "update:modelValue", id: string): void;
  (e: "update:artifacts", items: ArtifactItem[]): void;
}>();

const ns = useNamespace("yd-artifacts-panel");
const { t } = useI18nSafe();

const innerActiveId = ref(props.artifacts[0]?.id ?? "");
const activeId = computed<string>({
  get: () => {
    if (props.modelValue !== undefined) return props.modelValue;
    return props.artifacts.some((a) => a.id === innerActiveId.value)
      ? innerActiveId.value
      : (props.artifacts[0]?.id ?? "");
  },
  set: (v) => {
    innerActiveId.value = v;
    emit("update:modelValue", v);
  },
});

const activeArtifact = computed(() => props.artifacts.find((a) => a.id === activeId.value));
const split = ref(props.split);
const fullscreen = ref(false);

// I6 版本滑杆：在 versions 快照间切换，写入当前内容
const versionIndex = ref(0);
const versions = computed(() => activeArtifact.value?.versions ?? []);
watch(activeId, () => {
  versionIndex.value = 0;
});
function selectVersion(i: number) {
  const art = activeArtifact.value;
  const snapshot = art?.versions?.[i];
  if (!art || snapshot === undefined) return;
  versionIndex.value = i;
  const next: ArtifactItem[] = props.artifacts.map((a) =>
    a.id === art.id ? { ...a, content: snapshot } : a,
  );
  emit("update:artifacts", next);
}

// 版本对比：固定对比最新两版（滑杆切换的是预览内容，不影响 diff 基准）
const showDiff = ref(false);
const diffResult = computed(() => {
  const list = versions.value;
  if (list.length < 2) return [];
  const to = list[list.length - 1] ?? "";
  const from = list[list.length - 2] ?? "";
  return diffLines(from, to);
});
const diffStat = computed(() => diffSummary(diffResult.value));
watch(activeId, () => {
  showDiff.value = false;
});

const classes = computed(() => cn("yd-artifacts-panel"));

function onContentUpdate(value: string) {
  if (!activeArtifact.value) return;
  const next = props.artifacts.map((a) =>
    a.id === activeArtifact.value!.id ? { ...a, content: value } : a,
  );
  emit("update:artifacts", next);
}

function iconFor(type: ArtifactType): string {
  return type === "code"
    ? "code"
    : type === "markdown"
      ? "file-text"
      : type === "html"
        ? "globe"
        : "bar-chart";
}

function copyActive() {
  if (activeArtifact.value) navigator.clipboard?.writeText(activeArtifact.value.content);
}

function downloadActive() {
  const a = activeArtifact.value;
  if (!a) return;
  const ext =
    a.type === "code"
      ? a.language || "txt"
      : a.type === "markdown"
        ? "md"
        : a.type === "html"
          ? "html"
          : "json";
  const blob = new Blob([a.content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = a.filename || `${a.id}.${ext}`;
  link.click();
  URL.revokeObjectURL(url);
}
</script>
