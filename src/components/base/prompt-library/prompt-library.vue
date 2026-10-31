<template>
  <section :class="classes" :aria-label="title || t('promptLibrary.label')">
    <header :class="ns.e('header')">
      <span :class="ns.e('title')">{{ title || t("promptLibrary.title") }}</span>
      <span v-if="!loading" :class="ns.e('count')">{{
        t("promptLibrary.count", { n: visible.length })
      }}</span>
    </header>

    <!-- 搜索（模板多时按名称/描述过滤） -->
    <input
      v-if="searchable"
      :class="ns.e('search')"
      type="search"
      :value="query"
      :placeholder="t('promptLibrary.searchPlaceholder')"
      :aria-label="t('promptLibrary.searchPlaceholder')"
      @input="onSearch"
    />

    <!-- 分类筛选 -->
    <div v-if="categories.length" :class="ns.e('tabs')" role="tablist">
      <button
        type="button"
        role="tab"
        :class="[ns.e('tab'), activeCategory === null && ns.is('active')]"
        :aria-selected="activeCategory === null"
        @click="activeCategory = null"
      >
        {{ t("promptLibrary.all") }}
      </button>
      <button
        v-for="cat in categories"
        :key="cat"
        type="button"
        role="tab"
        :class="[ns.e('tab'), activeCategory === cat && ns.is('active')]"
        :aria-selected="activeCategory === cat"
        @click="activeCategory = cat"
      >
        {{ cat }}
      </button>
    </div>

    <div v-if="loading" :class="ns.e('loading')">
      <YdAiLoader variant="dots" :aria-label="t('promptLibrary.loading')" />
    </div>

    <ul v-else-if="visible.length" :class="ns.e('list')">
      <li v-for="item in visible" :key="item.id" :class="ns.e('item')">
        <button type="button" :class="ns.e('card')" @click="pick(item)">
          <span :class="ns.e('name')">{{ item.title }}</span>
          <span v-if="item.description" :class="ns.e('desc')">{{ item.description }}</span>
          <span v-if="item.variables?.length" :class="ns.e('vars')">
            {{ t("promptLibrary.vars", { n: item.variables.length }) }}
          </span>
        </button>
      </li>
    </ul>

    <div v-else :class="ns.e('empty')">
      <slot name="empty">{{ t("promptLibrary.empty") }}</slot>
    </div>
  </section>
</template>

<script setup lang="ts">
import "./prompt-library.css";
import { computed, ref } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { ComponentSize } from "../../../types";
import YdAiLoader from "../ai-loader/ai-loader.vue";
import type { PromptTemplate } from "./types";

defineOptions({
  name: "YdPromptLibrary",
});

interface Props {
  /** 模板清单 */
  templates?: PromptTemplate[];
  /** 分类清单（缺省从 templates 的 category 自动去重） */
  categories?: string[];
  /** 面板标题（缺省走 i18n） */
  title?: string;
  /** 是否显示搜索框 */
  searchable?: boolean;
  /** 加载中 */
  loading?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  templates: () => [],
  categories: undefined,
  title: "",
  searchable: true,
  loading: false,
  size: undefined,
});

const emit = defineEmits<{
  /** 选中模板；`content` 已把 {var} 占位符替换为 defaults 提供的值 */
  (e: "select", template: PromptTemplate, content: string): void;
}>();

const ns = useNamespace("yd-prompt-library");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);
const classes = computed(() => cn("yd-prompt-library", `yd-prompt-library--${resolvedSize.value}`));

const query = ref("");
const activeCategory = ref<string | null>(null);

/** 分类：显式传入优先，否则从模板里推导（保持首次出现顺序） */
const categories = computed<string[]>(() => {
  if (props.categories) return props.categories;
  const seen = new Set<string>();
  for (const tpl of props.templates) {
    if (tpl.category) seen.add(tpl.category);
  }
  return [...seen];
});

const visible = computed<PromptTemplate[]>(() => {
  const q = query.value.trim().toLowerCase();
  return props.templates.filter((tpl) => {
    if (activeCategory.value !== null && tpl.category !== activeCategory.value) return false;
    if (!q) return true;
    return tpl.title.toLowerCase().includes(q) || (tpl.description ?? "").toLowerCase().includes(q);
  });
});

function onSearch(e: Event): void {
  query.value = (e.target as HTMLInputElement).value;
}

/**
 * 占位符替换：`{name}` 取 `variables` 中同名项的 default，缺省保留原样。
 * 只做**单次**替换（不做递归展开），避免模板里含 `{}` 时被反复解析。
 */
function renderPromptContent(template: PromptTemplate): string {
  const defaults = new Map<string, string>();
  for (const v of template.variables ?? []) {
    if (v.default !== undefined) defaults.set(v.name, v.default);
  }
  return template.content.replace(/\{(\w+)\}/g, (whole, name: string) =>
    defaults.has(name) ? (defaults.get(name) as string) : whole,
  );
}

function pick(template: PromptTemplate): void {
  emit("select", template, renderPromptContent(template));
}
</script>
