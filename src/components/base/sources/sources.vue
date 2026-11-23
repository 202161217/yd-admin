<template>
  <div :class="classes" :aria-busy="loading">
    <!-- Header -->
    <button
      type="button"
      v-if="label || sources.length > 0"
      :class="ns.e('header')"
      :aria-expanded="collapsible ? isExpanded : true"
      :aria-controls="listRendered ? listId : undefined"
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
                v-if="safeLinkHref(source.url, true)"
                :href="safeLinkHref(source.url, true)"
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
import "../ai-dots-loading.css";
import { ref, computed, useId } from "vue";
import { safeLinkHref } from "../../../utils/safe-href.js";
import { cn } from "../../../utils/core";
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
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const sources = computed<SourceItem[]>(() => props.sources ?? []);

const emit = defineEmits<{
  /** 点击来源 */
  select: [source: SourceItem, index: number];
}>();

const ns = useNamespace("yd-sources");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();
const isExpanded = ref(props.defaultExpanded);
const listId = `yd-sources-${useId()}`;
/** 列表与 `v-if` 同源渲染；目标不存在时挂 `aria-controls` 是悬空引用 */
const listRendered = computed(() => (!props.collapsible || isExpanded.value) && !props.loading);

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

// `maxCount` 与前文 `conversation-sidebar` 是同一个约定（0 = 不截断）。
// 旧写法 `if (maxCount > 0) slice(0, maxCount)` 对 `NaN` 判为 false → 走"不截断"分支，
// 碰巧正确；但 `Infinity` 会进入 `slice(0, Infinity)`（无害却绕了一圈），
// 真正的问题是**两个组件对同一 prop 的脏值行为相反**：
// `conversation-sidebar` 未归一前 `maxCount=NaN` 渲染 0 项，这里渲染全部。
// 统一为同一判定，保证同名 prop 语义一致。
const displaySources = computed(() => {
  const raw = props.maxCount;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return sources.value;
  const max = Math.floor(raw);
  if (max <= 0 || sources.value.length <= max) return sources.value;
  return sources.value.slice(0, max);
});

function toggleExpanded() {
  if (props.collapsible) {
    isExpanded.value = !isExpanded.value;
  }
}

function handleSourceClick(source: SourceItem, index: number) {
  emit("select", source, index);
}
</script>
