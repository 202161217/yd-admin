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
    <div
      v-if="categories.length"
      :class="ns.e('tabs')"
      role="tablist"
      :aria-label="t('promptLibrary.categories')"
      @keydown="onTabsKeydown"
    >
      <button
        type="button"
        role="tab"
        :id="tabId(ALL_CATEGORY)"
        :class="[ns.e('tab'), effectiveCategory === null && ns.is('active')]"
        :aria-selected="effectiveCategory === null"
        :aria-controls="tabControls"
        :tabindex="effectiveCategory === null ? 0 : -1"
        @click="activeCategory = null"
      >
        {{ t("promptLibrary.all") }}
      </button>
      <button
        v-for="cat in categories"
        :key="cat"
        type="button"
        role="tab"
        :id="tabId(cat)"
        :class="[ns.e('tab'), effectiveCategory === cat && ns.is('active')]"
        :aria-selected="effectiveCategory === cat"
        :aria-controls="tabControls"
        :tabindex="effectiveCategory === cat ? 0 : -1"
        @click="activeCategory = cat"
      >
        {{ cat }}
      </button>
    </div>

    <div v-if="loading" :class="ns.e('loading')">
      <YdAiLoader variant="dots" :aria-label="t('promptLibrary.loading')" />
    </div>

    <ul
      v-else-if="visible.length"
      :id="panelId"
      :class="ns.e('list')"
      role="tabpanel"
      :aria-labelledby="activeTabId"
    >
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

    <div v-else :id="panelId" :class="ns.e('empty')" role="tabpanel" :aria-labelledby="activeTabId">
      <slot name="empty">{{ t("promptLibrary.empty") }}</slot>
    </div>
  </section>
</template>

<script setup lang="ts">
import "./prompt-library.css";
import { computed, nextTick, ref, useId } from "vue";
import { cn } from "../../../utils/core";
import { safeEncodeURIComponent } from "../../../utils/safe-encode-uri.js";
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
// 消费者可能显式传 null（接口未就绪时是常态）：withDefaults 只兜 undefined，
// 统一在这里归一，下游按非空类型读取。
const templates = computed<PromptTemplate[]>(() => props.templates ?? []);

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
  for (const tpl of templates.value) {
    if (tpl.category) seen.add(tpl.category);
  }
  return [...seen];
});

/**
 * 生效分类 —— `activeCategory` 与当前分类清单取交集。
 *
 * `activeCategory` 是内部状态，而分类清单由 `templates` / `categories` 派生。
 * 消费者替换清单后，先前选中的分类可能已不存在；若直接使用 `activeCategory`：
 * ① 没有任何 tab 是 `aria-selected`，且全部 `tabindex="-1"` —— 键盘用户
 * 完全无法进入 tablist；② 面板的 `aria-labelledby` 指向已消失的 tab（悬空
 * idref）；③ 列表被过滤成空。回落「全部」是唯一无歧义的语义。
 */
const effectiveCategory = computed<string | null>(() => {
  const current = activeCategory.value;
  return current !== null && categories.value.includes(current) ? current : null;
});

/**
 * tab / tabpanel 的 id。
 * WAI-ARIA tabs 模式要求 tab 与 panel 双向关联（`aria-controls` ↔ `aria-labelledby`），
 * 双方都需要稳定 id；用 `useId()` 保证同页多个实例不撞。
 * tab id 由分类名派生（不是索引）—— 分类顺序变化时关联不会错位。
 */
const uid = `yd-prompt-library-${useId()}`;
const panelId = `${uid}-panel`;
const ALL_CATEGORY = "__all__";
function tabId(category: string): string {
  return `${uid}-tab-${safeEncodeURIComponent(category)}`;
}
/** 当前激活 tab 的 id（panel 的 aria-labelledby 指向它）；无分类分组时为 undefined */
const activeTabId = computed(() =>
  categories.value.length > 0 ? tabId(effectiveCategory.value ?? ALL_CATEGORY) : undefined,
);

/**
 * tab 的 `aria-controls` 目标。
 *
 * ⚠️ 面板有两个渲染位（列表 / 空态）共用一个 id，但**加载态两者都不渲染** ——
 * 此时 tablist 仍在，引用就成了悬空 idref。加载中返回 undefined。
 */
const tabControls = computed(() => (props.loading ? undefined : panelId));

/**
 * tablist 键盘导航（WAI-ARIA tabs 模式）。
 * 只有激活 tab 是 `tabindex="0"`，方向键在其间移动并**同时切换选中**
 * （自动激活 —— 本组件切换成本极低，没有理由要求用户再按一次 Enter）。
 */
function onTabsKeydown(event: KeyboardEvent): void {
  const keys = [ALL_CATEGORY, ...categories.value];
  if (keys.length === 0) return;
  const currentKey = effectiveCategory.value ?? ALL_CATEGORY;
  let index = keys.indexOf(currentKey);
  if (index < 0) index = 0;

  let nextIndex: number;
  switch (event.key) {
    case "ArrowRight":
    case "ArrowDown":
      nextIndex = (index + 1) % keys.length;
      break;
    case "ArrowLeft":
    case "ArrowUp":
      nextIndex = (index - 1 + keys.length) % keys.length;
      break;
    case "Home":
      nextIndex = 0;
      break;
    case "End":
      nextIndex = keys.length - 1;
      break;
    default:
      return;
  }
  event.preventDefault();
  const nextKey = keys[nextIndex];
  if (nextKey === undefined) return;
  activeCategory.value = nextKey === ALL_CATEGORY ? null : nextKey;
  // 焦点跟着选中走（roving tabindex 的必要一半）
  nextTick(() => {
    const tabEl = document.getElementById(tabId(nextKey));
    tabEl?.focus();
  });
}

const visible = computed<PromptTemplate[]>(() => {
  const q = query.value.trim().toLowerCase();
  return templates.value.filter((tpl) => {
    if (effectiveCategory.value !== null && tpl.category !== effectiveCategory.value) return false;
    if (!q) return true;
    // `title` 在类型上是必填 string，但 JS 消费者与后端回填的数据常常缺字段 ——
    // 同一行里 `description` 已用 `?? ""` 兜底、`title` 却是裸读，这种不对称就是遗漏位置。
    return (
      String(tpl.title ?? "")
        .toLowerCase()
        .includes(q) || (tpl.description ?? "").toLowerCase().includes(q)
    );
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
