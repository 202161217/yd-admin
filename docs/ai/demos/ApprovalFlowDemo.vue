<script setup>
import YdConversation from "../../../src/components/base/conversation/conversation.vue";
import YdChatBubble from "../../../src/components/base/chat-bubble/chat-bubble.vue";
</script>

<template>
  <div class="ai-demo-box">
    <YdConversation aria-live="polite">
      <YdChatBubble role="user" name="你" variant="compact">
        帮我把 orders 表里 9 月的销售额汇总成报表。
      </YdChatBubble>
      <YdChatBubble role="assistant" name="Agent" variant="compact">
        我需要执行只读查询来汇总数据。已生成一条工具调用，等待你批准后才会真正运行。
        <span class="ai-approval-tag" role="status">⏳ 待审批：执行 SQL 查询（只读）</span>
      </YdChatBubble>
    </YdConversation>
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
}
.ai-approval-tag {
  display: inline-block;
  margin-top: 8px;
  padding: 2px 8px;
  border-radius: 4px;
  background: var(--yd-color-warning-light, #fff7e6);
  color: var(--yd-color-warning, #fa8c16);
  font-size: 12px;
}
</style>
