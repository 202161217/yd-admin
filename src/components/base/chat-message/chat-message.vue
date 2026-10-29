<template>
  <div :class="ns.b()">
    <!--
      推理过程：渲染在**气泡之外**（与 YdChatPage 的消息行一致）。
      推理是「过程」不是「回答」，折叠条压在答案上方符合业界主流；两条渲染路径
      统一到这一处，也是两份实现真正合一的前提。
    -->
    <YdReasoning
      v-if="showReasoning && message.reasoning"
      :label="resolvedReasoningLabel"
      :content="message.reasoning"
      :collapsible="true"
      :streaming="isStreaming"
    />

    <YdChatBubble
      :role="message.role"
      :variant="variant"
      :size="size"
      :show-avatar="showAvatar"
      :show-name="showName"
      :show-timestamp="showTimestamp"
      :avatar-size="avatarSize"
      :timestamp="message.createdAt"
    >
      <!--
        `#body` 允许整体接管气泡正文区（工具调用 / 图片 / 正文 / 文件 / 来源 / 用量 /
        状态条），但保留气泡外壳、头像与 `#actions` 操作区。`YdChatPage` 的
        `#message-content` 细粒度插槽就映射到这里。
      -->
      <slot v-if="$slots.body" name="body" :message="message" />
      <template v-else>
        <!-- R14 工具调用与审批：挂在正文之上（审批入口必须显眼） -->
        <div v-if="showToolCalls && toolCalls.length" :class="ns.e('tool-calls')">
          <div v-if="message.interrupt" :class="ns.e('approval-hint')" role="status">
            <YdIcon name="shield" :size="14" />
            <span>{{ t("chatMessage.approvalRequired") }}</span>
          </div>
          <YdToolCall
            v-for="(tool, index) in toolCalls"
            :key="tool.id ?? `tool-${index}`"
            :tool-name="tool.name"
            :status="tool.status ?? 'pending'"
            :index="index + 1"
            :subtitle="isApprovalPending(tool) ? (tool.approvalReason ?? '') : ''"
            :input="tool.arguments"
            :output="toolOutputOf(tool)"
            :error="tool.error ?? ''"
            :size="size"
            :default-expanded="isApprovalPending(tool)"
            @approve="handleApprove(tool)"
            @reject="handleReject(tool)"
          />
        </div>

        <!-- R13 多模态：图片分片（正文之上） -->
        <div v-if="imageParts.length" :class="ns.e('media')">
          <img
            v-for="(image, index) in imageParts"
            :key="`image-${index}`"
            :class="ns.e('media-image')"
            :src="image.url"
            :alt="image.alt || image.name || t('chatMessage.imageAlt')"
            loading="lazy"
            decoding="async"
          />
        </div>

        <!--
          `#content` 允许**只替换正文**（保留推理 / 工具 / 图片 / 文件 / 来源 / 状态条）。
          `YdChatPage` 的内联编辑态与 `#message-content` 插槽都走这里：编辑态是
          「把正文换成一个 textarea」，语义上正是替换正文，而不是替换整条消息。
        -->
        <slot v-if="$slots.content" name="content" :message="message" :text="text" />
        <template v-else>
          <YdStreamingMarkdown
            v-if="isStreaming && text"
            :content="text"
            :streaming="true"
            live="off"
          />
          <YdMarkdown
            v-else-if="text"
            :model-value="text"
            :editable="false"
            :show-toolbar="false"
          />

          <!-- 流式打字光标（正文为空时也要有「正在生成」的视觉） -->
          <span v-if="isStreaming" :class="ns.e('streaming-cursor')" aria-hidden="true"></span>
        </template>

        <!-- R13 多模态：文件分片（正文之下） -->
        <div v-if="fileParts.length" :class="ns.e('attachments')">
          <YdAttachmentPreview
            v-for="(file, index) in fileParts"
            :key="`file-${index}`"
            variant="card"
            :name="file.name"
            :url="file.url"
            :file-size="file.size"
            :type="file.mimeType"
            :size="size"
            :removable="false"
          />
        </div>

        <!-- 来源引用 -->
        <YdSources
          v-if="showSources && hasSources"
          :class="ns.e('sources')"
          :sources="message.sources"
          :label="sourcesLabel ?? ''"
          :size="size"
        />

        <!-- 消息级 token 用量 -->
        <div v-if="showUsage && message.usage?.total" :class="ns.e('usage')">
          <YdTokenCounter :count="message.usage.total" :size="size" :label="resolvedUsageLabel" />
        </div>

        <!-- 状态 UI：失败可原地重试 / 已中止 -->
        <div v-if="status === 'error'" :class="ns.e('error')" role="alert">
          <YdIcon name="error-circle" :size="14" />
          <span :class="ns.e('error-text')">
            {{ message.error || t("chatMessage.errorFallback") }}
          </span>
          <YdButton size="small" :class="ns.e('error-retry')" @click="handleRetry">
            {{ t("chatMessage.retry") }}
          </YdButton>
        </div>
        <div v-else-if="status === 'aborted'" :class="ns.e('aborted')">
          <YdIcon name="alert-circle" :size="14" />
          <span>{{ t("chatMessage.aborted") }}</span>
        </div>
      </template>

      <!-- 反馈按钮：非流式 assistant 才显示（流式中点赞无意义） -->
      <YdFeedbackButtons
        v-if="showFeedback && message.role === 'assistant' && !isStreaming"
        :class="ns.e('feedback')"
        :content="text"
        :size="size"
        show-regenerate
        @like="(value) => emit('feedback', value)"
        @dislike="emit('feedback', false)"
        @copy="(content) => emit('copy', content)"
        @regenerate="emit('regenerate', message.id)"
      />

      <!-- 操作区：由外层（页面）注入版本切换 / 编辑 / 重新生成等页面级动作 -->
      <template #actions>
        <slot name="actions" />
      </template>
    </YdChatBubble>
  </div>
</template>

<script setup lang="ts">
import "./chat-message.css";
import { computed } from "vue";
import { useNamespace } from "../../../composables/use-namespace";
import { useI18nSafe } from "../../../composables/use-i18n.js";
import {
  getMessageFileParts,
  getMessageImageParts,
  getMessageStatus,
  getMessageText,
} from "../../../types/ai-message";
import type { AiToolCall } from "../../../types/ai-message";
import type { ChatMessageProps } from "./types";

import YdReasoning from "../reasoning/reasoning.vue";
import YdChatBubble from "../chat-bubble/chat-bubble.vue";
import YdStreamingMarkdown from "../streaming-markdown/streaming-markdown.vue";
import YdMarkdown from "../markdown/markdown.vue";
import YdSources from "../sources/sources.vue";
import YdToolCall from "../tool-call/tool-call.vue";
import YdTokenCounter from "../token-counter/token-counter.vue";
import YdAttachmentPreview from "../attachment-preview/attachment-preview.vue";
import YdFeedbackButtons from "../feedback-buttons/feedback-buttons.vue";
import YdButton from "../button/button.vue";
import YdIcon from "../icon/icon.vue";

defineOptions({ name: "YdChatMessage" });

const props = withDefaults(defineProps<ChatMessageProps>(), {
  showReasoning: true,
  showSources: true,
  showToolCalls: true,
  showUsage: false,
  showFeedback: true,
  showAvatar: true,
  showName: false,
  showTimestamp: false,
  avatarSize: undefined,
  variant: "default",
  size: undefined,
  reasoningLabel: undefined,
  sourcesLabel: undefined,
  usageLabel: undefined,
  streaming: false,
});

const emit = defineEmits<{
  /** `status === "error"` 的消息原地重跑 */
  retry: [messageId: string];
  /** 批准挂起的工具调用 */
  approve: [messageId: string, toolCallId: string];
  /** 拒绝挂起的工具调用 */
  reject: [messageId: string, toolCallId: string];
  /** 点赞 / 点踩（`null` = 取消，`false` = 点踩） */
  feedback: [value: boolean | null];
  /** 复制正文（`YdFeedbackButtons` 的 copy 透传） */
  copy: [content: string];
  /** 请求重新生成（`YdFeedbackButtons` 的 regenerate 透传） */
  regenerate: [messageId: string];
}>();

const ns = useNamespace("yd-chat-message");
const { t } = useI18nSafe();

const resolvedReasoningLabel = computed(
  () => props.reasoningLabel || t("chatMessage.reasoningLabel"),
);
const resolvedUsageLabel = computed(() => props.usageLabel || t("chatMessage.usageLabel"));

/**
 * 流式态：显式 `streaming` 优先，其次看消息自身状态。
 *
 * 两者都要认：`YdChatPage` 的流式占位消息用固定 id 就地改写，数据落地前
 * `status` 可能还是 `pending`；而独立使用时调用方通常只设 `message.status`。
 */
const isStreaming = computed(
  () => props.streaming || getMessageStatus(props.message) === "streaming",
);

const status = computed(() => getMessageStatus(props.message));
const text = computed(() => getMessageText(props.message.content));
const imageParts = computed(() => getMessageImageParts(props.message.content));
const fileParts = computed(() => getMessageFileParts(props.message.content));
const toolCalls = computed<AiToolCall[]>(() => props.message.toolCalls ?? []);
const hasSources = computed(() => !!props.message.sources?.length);

/**
 * 该工具调用是否正处于「等待用户审批」。
 *
 * 必须同时满足「消息挂起点指向它」与「自身仍是 approval 态」：上游若只发了
 * `requiresApproval` 却没给 `id`，`useChat` 无法回灌决议，此时不该露出无效按钮。
 */
function isApprovalPending(tool: AiToolCall): boolean {
  const interrupt = props.message.interrupt;
  return tool.status === "approval" && !!interrupt && interrupt.toolCallId === tool.id;
}

/**
 * `AiToolCall.output` 是 `unknown`（后端返回什么都有可能），
 * 收敛到 `YdToolCall` 能渲染的形态：字符串原样，对象透传，其余 String 化。
 */
function toolOutputOf(tool: AiToolCall): Record<string, unknown> | string | undefined {
  const output = tool.output;
  if (output === undefined || output === null) return undefined;
  if (typeof output === "string") return output;
  if (typeof output === "object") return output as Record<string, unknown>;
  return String(output);
}

/** 只对真正挂起、且有 id 的工具调用派发事件（避免消费方收到无效 toolCallId） */
function handleApprove(tool: AiToolCall) {
  if (!isApprovalPending(tool) || !tool.id) return;
  emit("approve", props.message.id, tool.id);
}

function handleReject(tool: AiToolCall) {
  if (!isApprovalPending(tool) || !tool.id) return;
  emit("reject", props.message.id, tool.id);
}

function handleRetry() {
  emit("retry", props.message.id);
}

defineExpose({ isStreaming });
</script>
