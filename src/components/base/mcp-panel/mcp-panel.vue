<template>
  <section :class="classes" :aria-label="title || t('mcpPanel.label')">
    <header :class="ns.e('header')">
      <span :class="ns.e('title')">{{ title || t("mcpPanel.title") }}</span>
      <span v-if="!loading" :class="ns.e('count')">{{
        t("mcpPanel.count", { n: tools.length })
      }}</span>
      <button
        v-if="refreshable"
        type="button"
        :class="ns.e('refresh')"
        :aria-label="t('mcpPanel.refresh')"
        :title="t('mcpPanel.refresh')"
        @click="$emit('refresh')"
      >
        <YdIcon name="refresh" :size="14" aria-hidden="true" />
      </button>
    </header>

    <div v-if="loading" :class="ns.e('loading')">
      <YdAiLoader variant="dots" :aria-label="t('mcpPanel.loading')" />
    </div>

    <ul v-else-if="tools.length" :class="ns.e('list')">
      <li v-for="tool in tools" :key="tool.name" :class="ns.e('item')">
        <div :class="ns.e('info')">
          <span :class="ns.e('name')">{{ tool.name }}</span>
          <span v-if="tool.description" :class="ns.e('desc')">{{ tool.description }}</span>
        </div>
        <slot name="tool" :tool="tool" :enabled="isEnabled(tool.name)">
          <button
            type="button"
            role="switch"
            :class="[ns.e('switch'), isEnabled(tool.name) && ns.is('on')]"
            :aria-checked="isEnabled(tool.name)"
            :aria-label="tool.name"
            @click="toggleTool(tool.name)"
          >
            <span :class="ns.e('knob')" aria-hidden="true"></span>
          </button>
        </slot>
      </li>
    </ul>

    <div v-else :class="ns.e('empty')">
      <slot name="empty">{{ t("mcpPanel.empty") }}</slot>
    </div>
  </section>
</template>

<script setup lang="ts">
import "./mcp-panel.css";
import { computed } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useConfig } from "../../../composables/use-config";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { McpTool } from "../../../composables/use-mcp";
import type { ComponentSize } from "../../../types";
import YdIcon from "../icon/icon.vue";
import YdAiLoader from "../ai-loader/ai-loader.vue";

defineOptions({
  name: "YdMcpPanel",
});

interface Props {
  /** 工具清单（来自 useMcp().tools） */
  tools?: McpTool[];
  /** 加载中（tools/list 在途） */
  loading?: boolean;
  /** 已启用工具名（v-model） */
  modelValue?: string[];
  /** 面板标题（缺省走 i18n） */
  title?: string;
  /** 是否显示刷新按钮 */
  refreshable?: boolean;
  /** 尺寸 */
  size?: ComponentSize;
}

const props = withDefaults(defineProps<Props>(), {
  tools: () => [],
  loading: false,
  modelValue: () => [],
  title: "",
  refreshable: true,
  size: undefined,
});

const emit = defineEmits<{
  (e: "update:modelValue", enabled: string[]): void;
  (e: "toggle", name: string, enabled: boolean): void;
  (e: "refresh"): void;
}>();

const ns = useNamespace("yd-mcp-panel");
const { size: configSize } = useConfig();
const { t } = useI18nSafe();

const resolvedSize = computed(() => props.size ?? configSize.value);

const classes = computed(() => cn("yd-mcp-panel", `yd-mcp-panel--${resolvedSize.value}`));

function isEnabled(name: string): boolean {
  return props.modelValue.includes(name);
}

function toggleTool(name: string): void {
  const enabled = !isEnabled(name);
  const next = enabled ? [...props.modelValue, name] : props.modelValue.filter((n) => n !== name);
  emit("update:modelValue", next);
  emit("toggle", name, enabled);
}
</script>
