<template>
  <div :class="classes">
    <button
      type="button"
      :class="ns.e('head')"
      :aria-expanded="open"
      :aria-controls="open ? bodyId : undefined"
      @click="open = !open"
    >
      <YdIcon name="tool" :size="16" :class="ns.e('icon')" />
      <span :class="ns.e('name')">{{ call.name }}</span>
      <span :class="cn(ns.e('status'), ns.is(resolvedStatus))">
        {{ statusLabel }}
      </span>
      <YdIcon :name="open ? 'chevron-up' : 'chevron-down'" :size="14" />
    </button>

    <div v-if="open" :id="bodyId" :class="ns.e('body')">
      <component :is="renderNode" v-if="renderer" />
      <pre v-else :class="ns.e('raw')">{{ rawArgs }}</pre>
    </div>
  </div>
</template>

<script setup lang="ts">
import "./tool-ui.css";
import { computed, ref, useId } from "vue";
import { cn } from "../../../utils/core";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import YdIcon from "../icon/icon.vue";
import { getToolRenderer } from "./register-tool";
import type { AiToolCallStatus } from "../../../types/ai-message";
import type { ToolUiProps } from "./types";

defineOptions({
  name: "YdToolUi",
});

const props = withDefaults(defineProps<ToolUiProps>(), { defaultExpanded: false });

const ns = useNamespace("yd-tool-ui");
const { t } = useI18nSafe();
const open = ref(props.defaultExpanded);

const VALID_STATUS: readonly AiToolCallStatus[] = [
  "pending",
  "running",
  "success",
  "error",
  "approval",
];
/**
 * 越界 status 回落 `"running"`，并以此作为 CSS 修饰类与语言键的唯一来源。
 *
 * `AiToolCallStatus` 只是编译期约束：`use-chat.ts` 把流式 `chunk.status` 原样写回，
 * 导入的会话快照也只校验 `id` / `role`。原样透传的后果是可见文本直接渲染
 * `toolCall.weird`（`t()` 缺键时返回 key 本身，`||` 兜底永远不触发）
 * 外加 `is-weird` 这个 CSS 里不存在的修饰类。
 */
const resolvedStatus = computed<AiToolCallStatus>(() => {
  const raw = props.call.status;
  return raw && VALID_STATUS.includes(raw) ? raw : "running";
});
/** 状态文案走 toolCall.* 语言键（枚举值与 AiToolCallStatus 同源） */
const statusLabel = computed(() => t(`toolCall.${resolvedStatus.value}` as never));

/** 折叠头与内容区的 a11y 关联（`aria-controls` 指向内容容器） */
const bodyId = `yd-tool-ui-body-${useId()}`;

const renderer = computed(() => getToolRenderer(props.call.name));
/**
 * 未注册 renderer 时的原始参数展示。
 *
 * ⚠️ `JSON.stringify` 对**循环引用**抛 `TypeError`（MCP 工具返回自引用对象是常见形态），
 * 抛点在这个 computed 里 = 渲染期：用户一点开折叠面板，整个组件就地白屏。
 * 同族 `YdToolCall` 的 `formattedInput` / `formattedOutput` 与 `agent-workflow` 的
 * `stringifyJson` 都有这层 try/catch，本组件此前漏了。
 */
const rawArgs = computed(() => {
  const args = props.call.arguments;
  if (typeof args === "string") return args;
  try {
    return JSON.stringify(args ?? {}, null, 2);
  } catch {
    return String(args);
  }
});

const renderNode = () => renderer.value?.(props.call, { call: props.call });

const classes = computed(() => cn("yd-tool-ui"));
</script>
