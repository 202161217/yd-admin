<script setup>
import { ref } from "vue";
import YdChatBubble from "../../../src/components/base/chat-bubble/chat-bubble.vue";
import YdPromptInput from "../../../src/components/base/prompt-input/prompt-input.vue";

const draft = ref("");
</script>

<template>
  <div class="ai-demo-box">
    <YdChatBubble role="assistant" name="Copilot" variant="compact">
      我可以帮你补全代码、解释报错、生成测试。把光标停在函数上，试试快捷键唤起我。
    </YdChatBubble>
    <YdPromptInput v-model="draft" placeholder="向 Copilot 描述你的需求…" :auto-resize="true" />
  </div>
</template>

<style scoped>
.ai-demo-box {
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}
</style>
