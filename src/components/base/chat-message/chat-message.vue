<template>
  <div :class="ns.b()">
    <!--
      推理过程：渲染在**气泡之外**（与 YdChatPage 的消息行一致）。
      推理是「过程」不是「回答」，折叠条压在答案上方符合业界主流；两条渲染路径
      统一到这一处，也是两份实现真正合一的前提。
    -->
    <YdReasoning
      v-if="showReasoning && message.reasoning && !ordered"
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
      <!--
        L2 有序渲染：消息含 reasoning / tool / source 分片时，按**到达顺序**逐分片渲染。
        典型收益是「文本 → 工具 → 文本」与「推理 → 正文 → 推理」不再被压成固定区块。

        ⚠️ 只有真的带顺序化分片才走这条路：纯文本 / 多模态消息仍走下面的固定顺序分支，
        DOM 结构与既有快照完全不变（既有消费方的 CSS 选择器不受影响）。
      -->
      <template v-else-if="ordered">
        <template v-for="(unit, index) in renderUnits" :key="`unit-${index}`">
          <!-- 来源组（连续 source 分片聚合，标题只出现一次） -->
          <YdSources
            v-if="unit.kind === 'sources'"
            :class="ns.e('sources')"
            :sources="unit.items"
            :label="sourcesLabel ?? ''"
            :size="size"
          />
          <template v-else-if="unit.part.type === 'reasoning'">
            <YdReasoning
              :label="resolvedReasoningLabel"
              :content="unit.part.text"
              :collapsible="true"
              :streaming="isStreaming"
            />
          </template>
          <div v-else-if="unit.part.type === 'tool'" :class="ns.e('tool-calls')">
            <div
              v-if="message.interrupt && message.interrupt.toolCallId === unit.part.call.id"
              :class="ns.e('approval-hint')"
              role="status"
            >
              <YdIcon name="shield" :size="14" />
              <span>{{ t("chatMessage.approvalRequired") }}</span>
            </div>
            <YdToolCall
              :tool-name="unit.part.call.name"
              :status="unit.part.call.status ?? 'pending'"
              :index="index + 1"
              :subtitle="
                isApprovalPending(unit.part.call) ? (unit.part.call.approvalReason ?? '') : ''
              "
              :input="unit.part.call.arguments"
              :output="toolOutputOf(unit.part.call)"
              :error="unit.part.call.error ?? ''"
              :size="size"
              :default-expanded="isApprovalPending(unit.part.call)"
              @approve="handleApprove(unit.part.call)"
              @reject="handleReject(unit.part.call)"
            />
          </div>
          <!-- 正文：与固定顺序分支共用同一套渲染（含 #content 插槽接管） -->
          <template v-else-if="unit.part.type === 'text'">
            <slot v-if="$slots.content" name="content" :message="message" :text="text" />
            <template v-else>
              <YdStreamingMarkdown
                v-if="isStreaming && unit.part.text"
                :content="unit.part.text"
                :streaming="true"
                live="off"
              />
              <YdMarkdown
                v-else-if="unit.part.text"
                :model-value="unit.part.text"
                :editable="false"
                :show-toolbar="false"
              />
            </template>
          </template>
          <!-- 图片 / 文件分片沿用固定顺序分支的呈现方式 -->
          <div v-else-if="unit.part.type === 'image'" :class="ns.e('media')">
            <img
              :class="ns.e('media-image')"
              :src="safeHref(unit.part.url, true)"
              :alt="unit.part.alt || unit.part.name || t('chatMessage.imageAlt')"
              loading="lazy"
              decoding="async"
            />
          </div>
          <div v-else-if="unit.part.type === 'file'" :class="ns.e('attachments')">
            <YdAttachmentPreview
              variant="card"
              :name="unit.part.name"
              :url="unit.part.url"
              :file-size="unit.part.size"
              :type="unit.part.mimeType"
              :size="size"
              :removable="false"
            />
          </div>
        </template>

        <!-- 流式光标（有序分支：正文为空时也要有「正在生成」的视觉） -->
        <span v-if="isStreaming" :class="ns.e('streaming-cursor')" aria-hidden="true"></span>

        <!-- 消息级 token 用量 -->
        <div v-if="showUsage && message.usage?.total" :class="ns.e('usage')">
          <YdTokenCounter :count="message.usage.total" :size="size" :label="resolvedUsageLabel" />
        </div>

        <!-- 状态 UI -->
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
import { safeHref } from "../../../utils/safe-href";
import {
  getMessageFileParts,
  getMessageImageParts,
  getMessageStatus,
  getMessageText,
  hasOrderedParts,
} from "../../../types/ai-message";
import type {
  AiMessagePart,
  AiSourceItem,
  AiSourcePart,
  AiToolCall,
} from "../../../types/ai-message";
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
// 图片分片的 url 来自模型输出 / 外部内容 —— 接 safeHref 拦截可编程 URI，
// 放行 base64 位图 data URI（内联图片是聊天附件的常见形态）
const imageParts = computed(() =>
  getMessageImageParts(props.message.content).map((p) => ({ ...p, url: safeHref(p.url, true) })),
);
const fileParts = computed(() =>
  getMessageFileParts(props.message.content).map((p) => ({
    ...p,
    ...(p.url !== undefined ? { url: safeHref(p.url) } : {}),
  })),
);
const toolCalls = computed<AiToolCall[]>(() => props.message.toolCalls ?? []);
const hasSources = computed(() => !!props.message.sources?.length);

/**
 * 是否走有序渲染（L2）。
 *
 * 判定条件有两个，缺一不可：
 * ① 消息带 `parts`（有序序列）——纯 `content` 消息的 DOM 必须保持原样，
 *    否则既有快照与消费方 CSS 全部失效；
 * ② **仅 assistant**——用户消息的 `content` 由 `buildMessageContent()` 组装成
 *    `[text, image…, file…]`，那是「输入编排产物」而非模型输出序列。
 *    走有序会把用户附件从正文上方翻到下方，语义上没道理，也会打破快照。
 */
const ordered = computed(
  () => props.message.role === "assistant" && hasOrderedParts(props.message),
);

/** 有序分支遍历用的分片列表 */
const orderedParts = computed<AiMessagePart[]>(() => props.message.parts ?? []);

/**
 * 有序分支的渲染单元：把**连续的** source 分片聚成一组。
 *
 * 逐片渲染会让 `YdSources` 的标题（「来源」）重复出现 N 次。聚合后
 * 「来源组」作为一个整体参与顺序，位置仍由它在分片序列里的位置决定。
 */
type RenderUnit =
  | { kind: "part"; part: Exclude<AiMessagePart, AiSourcePart> }
  | { kind: "sources"; items: AiSourceItem[] };

const renderUnits = computed<RenderUnit[]>(() => {
  const units: RenderUnit[] = [];
  for (const part of orderedParts.value) {
    // 显隐 prop 必须在**这里**过滤，而不是在模板里加 v-if：
    // 过滤掉的单元不能占位，否则「显示/隐藏推理」会在正文前后留下空隙，
    // 而且聚合 source 时会把中间被隐藏的分片当成「连续」的断点。
    if (part.type === "reasoning" && !props.showReasoning) continue;
    if (part.type === "tool" && !props.showToolCalls) continue;
    if (part.type === "source" && !props.showSources) continue;

    if (part.type === "source") {
      const last = units[units.length - 1];
      if (last && last.kind === "sources") last.items.push(part.source);
      else units.push({ kind: "sources", items: [part.source] });
    } else {
      units.push({ kind: "part", part });
    }
  }
  return units;
});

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
