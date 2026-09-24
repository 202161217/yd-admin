<template>
  <div :class="classes" :aria-busy="loading">
    <!-- Header -->
    <button
      v-if="label || sources.length > 0"
      type="button"
      :class="ns.e('header')"
      :aria-expanded="collapsible ? isExpanded : true"
      :aria-controls="listId"
      @click="toggleExpanded"
    >
      <YdIcon name="info-circle" :size="14" />
      <span :class="ns.e('label')">{{ resolvedLabel }}</span>
      <span :class="ns.e('count')">{{ sources.length }}</span>
      <span v-if="collapsible && sources.length > 0" :class="ns.e('expand-icon')">
        <YdIcon :name="isExpanded ? 'chevronUp' : 'chevronDown'" :size="14" />
      </span>
    </button>

    <!-- Loading state -->
    <div v-if="loading" :class="ns.e('loading')">
      <span :class="ns.e('loading-dot')"></span>
      <span :class="ns.e('loading-dot')"></span>
      <span :class="ns.e('loading-dot')"></span>
    </div>

    <!-- Sources list -->
    <Transition name="yd-expand">
      <div v-if="(!collapsible || isExpanded) && !loading" :class="ns.e('list-collapse')">
        <div class="yd-expand-inner">
          <ul :class="ns.e('list')" :id="listId">
            <li
              v-for="(source, index) in displaySources"
              :key="source.url ? source.url : `${source.title}-${index}`"
              :class="ns.e('item')"
              @click="handleSourceClick(source, index)"
            >
              <a
                v-if="source.url && isSafeUrl(source.url)"
                :href="source.url"
                :target="external ? '_blank' : undefined"
                :rel="external ? 'noopener noreferrer' : undefined"
                :class="ns.e('link')"
                @click.stop
              >
                <span :class="ns.e('index')">{{ index + 1 }}</span>
                <div :class="ns.e('content')">
                  <span :class="ns.e('title')">{{ source.title }}</span>
                  <span v-if="source.snippet" :class="ns.e('snippet')">{{ source.snippet }}</span>
                </div>
                <YdIcon v-if="external" name="external-link" :size="12" :class="ns.e('external')" />
              </a>
              <div v-else :class="ns.e('link')">
                <span :class="ns.e('index')">{{ index + 1 }}</span>
                <div :class="ns.e('content')">
                  <span :class="ns.e('title')">{{ source.title }}</span>
                  <span v-if="source.snippet" :class="ns.e('snippet')">{{ source.snippet }}</span>
                </div>
              </div>
            </li>
          </ul>
        </div>
      </div>
    </Transition>

    <!-- Empty state -->
    <div v-if="!loading && sources.length === 0 && showEmpty" :class="ns.e('empty')">
      <slot name="empty">
        {{ t("sources.empty") }}
      </slot>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./sources.css";
import { ref, computed } from "vue";
import { safeHref } from "../../../utils/safe-href.js";
import { cn, generateId } from "../../../utils";
import { useConfig } from "../../../composables/use-config";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import type { ComponentSize } from "../../../types";

defineOptions({
  name: "YdSources",
});

export interface SourceItem {
  /** 来源标题 */
  title: string;
  /** 来源URL */
  url?: string;
  /** 摘要 */
  snippet?: string;
}

interface Props {
  /** 来源列表 */
  sources?: SourceItem[];
  /** 标签 */
  label?: string;
  /** 是否新窗口打开 */
  external?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
  /** 是否可折叠 */
  collapsible?: boolean;
  /** 是否默认展开 */
  defaultExpanded?: boolean;
  /** 是否显示加载状态 */
  loading?: boolean;
  /** 是否显示空状态 */
  showEmpty?: boolean;
  /** 最大显示数量 */
  maxCount?: number;
}

const props = withDefaults(defineProps<Props>(), {
  sources: () => [],
  label: "",
  external: true,
  collapsible: true,
  defaultExpanded: true,
  loading: false,
  showEmpty: true,
  maxCount: 0,
});

const emit = defineEmits<{
  /** 点击来源 */
  select: [source: SourceItem, index: number];
}>();

const ns = useNamespace("yd-sources");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();
const isExpanded = ref(props.defaultExpanded);
const listId = generateId("yd-sources");

const resolvedSize = computed(() => props.size ?? configSize.value);
const resolvedLabel = computed(() => props.label || t("sources.label"));

const classes = computed(() =>
  cn(
    "yd-sources",
    `yd-sources--${resolvedSize.value}`,
    props.loading && "yd-sources--loading",
    isExpanded.value && "yd-sources--expanded",
  ),
);

const displaySources = computed(() => {
  if (props.maxCount > 0) {
    return props.sources.slice(0, props.maxCount);
  }
  return props.sources;
});

function toggleExpanded() {
  if (props.collapsible) {
    isExpanded.value = !isExpanded.value;
  }
}

function handleSourceClick(source: SourceItem, index: number) {
  emit("select", source, index);
}

function isSafeUrl(url: string): boolean {
  // 先经 safeHref 剥离空白/控制字符混淆并拦截 javascript:/vbscript:/data:
  const cleaned = safeHref(url);
  if (!cleaned) return false;
  return /^(https?:\/\/|mailto:|#|\/)/i.test(cleaned);
}
</script>
