<script setup>
/**
 * 场景 2：工具审批闭环 —— interrupt 挂起 → 用户批准 → resume 续跑。
 *
 * 用 `useChat` 接一个**纯内存的假后端**（async generator），不依赖任何网络。
 * 关键点：流里出现 `requiresApproval: true` 的 `tool_call` 时，`useChat` 会
 * **挂起整个回合**（消息仍是 streaming、`isStreaming` 仍为 true），直到
 * `approve()` / `reject()` 落下决议，再消费 `resume` 返回的分片、**追加到
 * 同一条 assistant 消息**（不新增气泡）。
 */
import { useChat } from "../../../src/composables/use-chat";
import { getMessageText } from "../../../src/types/ai-message";
import YdConversation from "../../../src/components/base/conversation/conversation.vue";
import YdChatBubble from "../../../src/components/base/chat-bubble/chat-bubble.vue";

function sleep(ms, signal) {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener("abort", () => clearTimeout(timer), { once: true });
  });
}

async function* mockRequest({ signal }) {
  const segments = [
    "我先确认一下口径：按**订单创建时间**归月，金额取含税价。\n\n",
    "准备执行一条**只读**查询来汇总 9 月销售额：\n\n",
    "```sql\nselect sum(amount) from orders where month = '2026-09';\n```\n\n",
  ];
  for (const segment of segments) {
    if (signal.aborted) return;
    yield segment;
    await sleep(160, signal);
  }
  // 需要审批的工具调用 —— useChat 收到后会在此挂起
  yield {
    type: "tool_call",
    id: "sql-sum-09",
    name: "run_sql",
    arguments: { sql: "select sum(amount) from orders where month = '2026-09'" },
    requiresApproval: true,
    approvalReason: "执行只读 SQL 查询",
  };
}

async function* mockResume({ decision, signal }) {
  yield `\n\n审批结果：**${decision.approved ? "已批准" : "已拒绝"}**。\n\n`;
  await sleep(160, signal);
  if (decision.approved) {
    yield "查询返回：\n\n| 月份 | 销售额 |\n| --- | --- |\n| 2026-09 | ¥1,284,000 |\n\n";
    yield "9 月销售额合计 **¥1,284,000**，汇总完成。";
  } else {
    yield "已按你的意思中止，**没有执行任何查询**。";
  }
}

const { messages, isStreaming, pendingInterrupt, send, approve, reject } = useChat({
  request: mockRequest,
  resume: mockResume,
});
</script>

<template>
  <div class="ai-demo-box" data-verify="approval-resume">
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
        <span
          v-for="call in message.toolCalls ?? []"
          :key="call.id"
          class="ai-demo-tool"
          :data-tool-name="call.name"
          :data-tool-status="call.status"
        >
          工具 {{ call.name }} · {{ call.status }}
        </span>
      </YdChatBubble>
    </YdConversation>

    <div v-if="pendingInterrupt" class="ai-demo-approval" data-verify="ar-pending">
      <span>⏳ 待审批：执行只读 SQL 查询</span>
      <button type="button" class="ai-demo-btn" data-verify="ar-approve" @click="approve()">
        批准
      </button>
      <button
        type="button"
        class="ai-demo-btn"
        data-verify="ar-reject"
        @click="reject(undefined, '数据敏感，先不查')"
      >
        拒绝
      </button>
    </div>

    <div class="ai-demo-row">
      <button
        type="button"
        class="ai-demo-btn"
        data-verify="ar-send"
        :disabled="isStreaming"
        @click="send('帮我汇总 orders 表 9 月销售额')"
      >
        发送
      </button>
      <span
        class="ai-demo-status"
        data-verify="ar-status"
        :data-streaming="String(isStreaming)"
        :data-pending="String(Boolean(pendingInterrupt))"
        :data-message-count="messages.length"
      >
        消息 {{ messages.length }} 条 · {{ isStreaming ? "流式中" : "空闲" }}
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
.ai-demo-tool {
  display: inline-block;
  margin-top: 6px;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--vp-c-default-soft);
  font-size: 12px;
}
.ai-demo-approval {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--yd-color-warning-light, #fff7e6);
  color: var(--yd-color-warning, #fa8c16);
  font-size: 13px;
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
