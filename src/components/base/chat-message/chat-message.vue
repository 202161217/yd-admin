<template>
  <div :class="ns.b()">
    <!-- 推理过程 -->
    <YdReasoning
      v-if="showReasoning && reasoning"
      :label="resolvedReasoningLabel"
      :content="reasoning"
      :collapsible="collapsibleReasoning"
      :streaming="streaming"
    />

    <!-- 消息气泡 -->
    <YdChatBubble
      :role="role"
      :show-avatar="showAvatar"
      :show-timestamp="showTimestamp"
      :timestamp="timestamp"
    >
      <!--
        流式 Markdown。

        ⚠️ `live="off"` 是刻意的：`YdChatPage` 的消息列表（`YdConversation`）已经是一个
        role="log" 的播报源，本组件在 `streaming` 翻假的**同一帧**就被 `YdMarkdown` 替换掉
        —— 也就是说这个 live region 会在 `aria-busy` 变回 false 之前被卸载，
        留在它自己身上什么也播不出来，只会多一份重复播报的风险。
        独立使用 `YdStreamingMarkdown` 时 `live` 默认仍是 `polite`。
      -->
      <YdStreamingMarkdown
        v-if="streaming && content"
        :content="content"
        :streaming="true"
        live="off"
      />
      <!-- 普通 Markdown -->
      <YdMarkdown
        v-else-if="content && !code"
        :model-value="content"
        :editable="false"
        :show-toolbar="false"
      />
      <!-- 代码块 -->
      <YdCodeBlock v-else-if="code" :code="code" :language="language" :show-copy="true" />

      <template v-if="!streaming">
        <!-- 来源 -->
        <div v-if="showSources && hasSources" :class="ns.e('citations')">
          <span :class="ns.e('citation-label')">{{ resolvedCitationLabel }}</span>
          <YdInlineCitation
            v-for="(s, i) in sources"
            :key="s.url ? s.url : `${s.title}-${i}`"
            :index="i + 1"
            :title="s.title"
            :url="s.url"
          />
        </div>
        <YdSources v-if="showSources && hasSources" :sources="sources" />

        <!-- 工具调用 -->
        <YdToolCall
          v-for="(tool, i) in visibleToolCalls"
          :key="tool.name + i"
          :tool-name="tool.name"
          :index="i + 1"
          :status="tool.status"
          :input="tool.input"
          :output="tool.output"
          :duration="tool.duration"
        />

        <!-- 反馈按钮 -->
        <YdFeedbackButtons v-if="showFeedback" :class="ns.e('feedback')" />
      </template>
    </YdChatBubble>
  </div>
</template>

<script setup lang="ts">
import "./chat-message.css";
import { computed } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import type { ChatMessageProps } from "./types";

import YdReasoning from "../reasoning/reasoning.vue";
import YdChatBubble from "../chat-bubble/chat-bubble.vue";
import YdStreamingMarkdown from "../streaming-markdown/streaming-markdown.vue";
import YdMarkdown from "../markdown/markdown.vue";
import YdCodeBlock from "../code-block/code-block.vue";
import YdInlineCitation from "../inline-citation/inline-citation.vue";
import YdSources from "../sources/sources.vue";
import YdToolCall from "../tool-call/tool-call.vue";
import YdFeedbackButtons from "../feedback-buttons/feedback-buttons.vue";

defineOptions({ name: "YdChatMessage" });

const props = withDefaults(defineProps<ChatMessageProps>(), {
  role: "assistant",
  collapsibleReasoning: true,
  showReasoning: true,
  showAvatar: true,
  showTimestamp: true,
  showFeedback: true,
  showSources: true,
  showToolCalls: true,
});

const ns = useNamespace("yd-chat-message");
const { t } = useI18nSafe();

const resolvedReasoningLabel = computed(
  () => props.reasoningLabel || t("chatMessage.reasoningLabel"),
);
const resolvedCitationLabel = computed(() => t("chatMessage.citations"));
const hasSources = computed(() => !!props.sources?.length);
const visibleToolCalls = computed(() => (props.showToolCalls ? (props.toolCalls ?? []) : []));
const showFeedback = computed(
  () => props.showFeedback && props.role === "assistant" && !props.streaming,
);
</script>
