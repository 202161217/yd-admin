<template>
  <div
    v-if="groupsSafe.length > 0"
    :class="ns.e('stencil')"
    @dragover.prevent
    @drop.prevent="handleDrop"
  >
    <!-- Header with search -->
    <div :class="ns.e('stencil-header')">
      <div :class="ns.e('stencil-search-wrapper')">
        <YdIcon name="search" :size="14" :class="ns.e('stencil-search-icon')" />
        <input
          v-model="searchQuery"
          :class="ns.e('stencil-search')"
          type="text"
          :placeholder="t('flowChart.search')"
        />
      </div>
    </div>

    <!-- Content with groups -->
    <div :class="ns.e('stencil-content')">
      <div v-for="group in filteredGroups" :key="group.id" :class="ns.e('stencil-group')">
        <!-- Group header -->
        <div
          :class="ns.e('stencil-group-header')"
          role="button"
          tabindex="0"
          :aria-expanded="expandedGroups.has(group.id)"
          @click="toggleGroup(group.id)"
          @keydown.enter="toggleGroup(group.id)"
          @keydown.space.prevent="toggleGroup(group.id)"
        >
          <YdIcon
            name="chevron-right"
            :size="12"
            :class="[
              ns.e('stencil-group-arrow'),
              { [ns.e('stencil-group-arrow--expanded')]: expandedGroups.has(group.id) },
            ]"
          />
          <span :class="ns.e('stencil-group-title')">{{ group.label }}</span>
          <span :class="ns.e('stencil-group-count')">{{ group.nodes.length }}</span>
        </div>

        <!-- Nodes grid (2 columns) -->
        <div v-if="expandedGroups.has(group.id)" :class="ns.e('stencil-nodes')">
          <div
            v-for="tpl in group.nodes"
            :key="tpl.id"
            :class="ns.e('stencil-node')"
            draggable="true"
            @dragstart="(e: DragEvent) => handleDragStart(tpl, e)"
          >
            <svg width="48" height="36" viewBox="0 0 48 36" :class="ns.e('stencil-node-icon')">
              <!-- rect: rounded rectangle -->
              <rect
                v-if="tpl.type === 'rect' || !tpl.type"
                x="6"
                y="8"
                width="36"
                height="20"
                rx="4"
                fill="var(--yd-color-primary-100, #e6f4ff)"
                stroke="var(--yd-color-primary-300, #91caff)"
                stroke-width="1.5"
              />
              <!-- diamond: rhombus -->
              <polygon
                v-else-if="tpl.type === 'diamond'"
                points="24,4 44,18 24,32 4,18"
                fill="var(--yd-color-warning-50, #fff7e6)"
                stroke="var(--yd-color-warning-100, #ffd591)"
                stroke-width="1.5"
              />
              <!-- circle -->
              <circle
                v-else-if="tpl.type === 'circle'"
                cx="24"
                cy="18"
                r="14"
                fill="var(--yd-color-success-50, #f6ffed)"
                stroke="var(--yd-color-success-200, #b7eb8f)"
                stroke-width="1.5"
              />
              <!-- terminal: capsule -->
              <rect
                v-else-if="tpl.type === 'terminal'"
                x="6"
                y="10"
                width="36"
                height="16"
                rx="8"
                fill="var(--yd-color-danger-50, #fff1f0)"
                stroke="var(--yd-color-danger-200, #ffa39e)"
                stroke-width="1.5"
              />
              <!-- gateway: diamond + cross -->
              <template v-else-if="tpl.type === 'gateway'">
                <polygon
                  points="24,4 44,18 24,32 4,18"
                  fill="var(--yd-color-bg-secondary, #fafafa)"
                  stroke="var(--yd-color-border, #bfbfbf)"
                  stroke-width="1.5"
                />
                <line
                  x1="14"
                  y1="18"
                  x2="34"
                  y2="18"
                  stroke="var(--yd-color-border, #bfbfbf)"
                  stroke-width="1.2"
                />
                <line
                  x1="24"
                  y1="8"
                  x2="24"
                  y2="28"
                  stroke="var(--yd-color-border, #bfbfbf)"
                  stroke-width="1.2"
                />
              </template>
              <!-- default: rectangle -->
              <rect
                v-else
                x="6"
                y="8"
                width="36"
                height="20"
                rx="3"
                fill="var(--yd-color-bg-secondary, #f5f5f5)"
                stroke="var(--yd-color-border, #d9d9d9)"
                stroke-width="1.5"
              />
            </svg>
            <span :class="ns.e('stencil-node-label')">{{ tpl.label }}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./stencil-panel.css";
import { ref, computed, onMounted } from "vue";
import type { StencilGroup, StencilNode } from "../types";
import { useNamespace } from "../../../../composables/use-namespace";
import { useI18nSafe } from "../../../../composables/use-i18n.js";
import YdIcon from "../../../base/icon/icon.vue";

defineOptions({ name: "YdStencilPanel" });

const ns = useNamespace("yd-flow-chart");
const { t } = useI18nSafe();

interface Props {
  groups: StencilGroup[];
}

const props = defineProps<Props>();

const emit = defineEmits<{
  "drag-start": [template: StencilNode, event: DragEvent];
  drop: [event: DragEvent];
}>();

// Search
const searchQuery = ref("");

/**
 * 归一后的分组列表。
 *
 * `withDefaults` 只兜 `undefined`：消费者显式传 `:stencil-groups="null"` 时
 * `null` 原样进来，`onMounted` 的 `for...of` 与 `filteredGroups` 的 `.map`
 * 都会抛 TypeError —— 节点面板整块挂载即崩。三处读取点统一从这里取。
 */
const groupsSafe = computed(() => (Array.isArray(props.groups) ? props.groups : []));

// Group expand/collapse
const expandedGroups = ref<Set<string>>(new Set());

// Initialize expanded groups on mount
onMounted(() => {
  for (const group of groupsSafe.value) {
    if (group.collapsed !== true) {
      expandedGroups.value.add(group.id);
    }
  }
});

// Toggle group expand/collapse
function toggleGroup(groupId: string) {
  const newSet = new Set(expandedGroups.value);
  if (newSet.has(groupId)) {
    newSet.delete(groupId);
  } else {
    newSet.add(groupId);
  }
  expandedGroups.value = newSet;
}

// Filter groups by search query
const filteredGroups = computed(() => {
  const query = searchQuery.value.toLowerCase().trim();
  if (!query) return groupsSafe.value;

  return groupsSafe.value
    .map((group) => ({
      ...group,
      nodes: group.nodes.filter(
        (node) =>
          // `label` 在类型上是必填 string，但 JS 消费者构造的模板数据常常缺字段 ——
          // 同一行里 `node.type?.` 已是可选链、`node.label` 却是裸读，这种不对称就是遗漏位置。
          String(node.label ?? "")
            .toLowerCase()
            .includes(query) || node.type?.toLowerCase().includes(query),
      ),
    }))
    .filter((group) => group.nodes.length > 0);
});

function handleDragStart(template: StencilNode, e: DragEvent) {
  emit("drag-start", template, e);
}

function handleDrop(e: DragEvent) {
  emit("drop", e);
}
</script>
