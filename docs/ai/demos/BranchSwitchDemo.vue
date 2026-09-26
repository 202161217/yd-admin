<script setup>
/**
 * 场景 3：branch —— 重新生成不丢上一版，可来回切换。
 *
 * R15 起 `regenerate()` 不再把回答裁掉重建，而是在**同一条** assistant 消息上
 * **追加一个版本**并切过去（消息 id 不变、列表不增删）。消息顶层字段恒为
 * `versions[activeVersion]` 的镜像，所以旧消费方读 `message.content` 完全不变。
 */
import { computed } from "vue";
import { useChat } from "../../../src/composables/use-chat";
import {
  getActiveVersionIndex,
  getMessageText,
  getMessageVersionCount,
} from "../../../src/types/ai-message";
import YdConversation from "../../../src/components/base/conversation/conversation.vue";
import YdChatBubble from "../../../src/components/base/chat-bubble/chat-bubble.vue";
import YdMessageActions from "../../../src/components/base/message-actions/message-actions.vue";

function sleep(ms, signal) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => clearTimeout(timer), { once: true });
  });
}

/** 每轮换一个版本，模拟「重新生成得到不同答案」 */
const ANSWERS = [
  "**版本 A**：建议先做 1% 灰度，盯 24 小时错误率与 P99，再决定放量节奏。",
  "**版本 B**：更稳妥的是先在同构的小集群上验证一周，确认回滚演练有效后再逐步放量。",
  "**版本 C**：也可以直接全量，但必须保留一键回滚开关，并提前通知客服备好话术。",
];
let round = 0;

async function* mockRequest({ signal }) {
  const text = ANSWERS[round % ANSWERS.length];
  round += 1;
  const step = Math.ceil(text.length / 3);
  for (let i = 0; i < text.length; i += step) {
    if (signal.aborted) return;
    yield text.slice(i, i + step);
    await sleep(120, signal);
  }
}

const { messages, isStreaming, send, regenerate, switchVersion } = useChat({
  request: mockRequest,
});

const assistant = computed(() => messages.value.find((message) => message.role === "assistant"));
const versionCount = computed(() =>
  assistant.value ? getMessageVersionCount(assistant.value) : 1,
);
const versionIndex = computed(() => (assistant.value ? getActiveVersionIndex(assistant.value) : 0));
const activeText = computed(() => (assistant.value ? getMessageText(assistant.value.content) : ""));

function handleVersionChange(index) {
  if (assistant.value) switchVersion(assistant.value.id, index);
}
</script>

<template>
  <div class="ai-demo-box" data-verify="branch-switch">
    <YdConversation aria-live="polite">
      <YdChatBubble
        v-for="message in messages"
        :key="message.id"
        :role="message.role"
        :name="message.role === 'user' ? '你' : 'Agent'"
        show-name
        variant="compact"
      >
        <pre class="ai-demo-plain">{{ getMessageText(message.content) }}</pre>
      </YdChatBubble>
    </YdConversation>

    <div v-if="assistant" class="ai-demo-actions">
      <YdMessageActions
        :content="activeText"
        :show-copy="false"
        :show-regenerate="false"
        :version-count="versionCount"
        :version-index="versionIndex"
        :versions-disabled="isStreaming"
        @version-change="handleVersionChange"
      />
    </div>

    <div class="ai-demo-row">
      <button
        type="button"
        class="ai-demo-btn"
        data-verify="bs-send"
        :disabled="isStreaming"
        @click="send('发布方案怎么定？')"
      >
        发送
      </button>
      <button
        type="button"
        class="ai-demo-btn"
        data-verify="bs-regenerate"
        :disabled="isStreaming"
        @click="regenerate()"
      >
        重新生成
      </button>
      <span
        class="ai-demo-status"
        data-verify="bs-status"
        :data-version-count="versionCount"
        :data-version-index="versionIndex"
        :data-active-text="activeText"
        :data-streaming="String(isStreaming)"
      >
        版本 {{ versionIndex + 1 }}/{{ versionCount }}
      </span>
    </div>
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
.ai-demo-plain {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: inherit;
  font-size: inherit;
}
.ai-demo-actions {
  margin-top: 8px;
}
.ai-demo-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
}
.ai-demo-btn {
  padding: 6px 12px;
  border: 1px solid var(--vp-c-border);
  border-radius: 6px;
  cursor: pointer;
}
.ai-demo-btn:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.ai-demo-status {
  font-size: 12px;
  opacity: 0.75;
}
</style>
