<script setup lang="ts">
import { ref } from "vue";
import ChatDemo from "./ChatDemo.vue";
import AIComponentsDemo from "./AIComponentsDemo.vue";

const activeDemo = ref<"chat" | "workflow">("chat");
</script>

<template>
  <section class="yd-pg-ai">
    <!-- Sub-switcher: Chat vs Agent Workflow -->
    <nav class="yd-pg-ai__sub-tabs" role="tablist">
      <button
        :class="['yd-pg-ai__sub-tab', { 'yd-pg-ai__sub-tab--active': activeDemo === 'chat' }]"
        role="tab"
        :aria-selected="activeDemo === 'chat'"
        @click="activeDemo = 'chat'"
      >
        💬 Chat 对话
      </button>
      <button
        :class="['yd-pg-ai__sub-tab', { 'yd-pg-ai__sub-tab--active': activeDemo === 'workflow' }]"
        role="tab"
        :aria-selected="activeDemo === 'workflow'"
        @click="activeDemo = 'workflow'"
      >
        🤖 Agent 工作流
      </button>
    </nav>

    <div class="yd-pg-ai__content">
      <ChatDemo v-if="activeDemo === 'chat'" />
      <AIComponentsDemo v-else />
    </div>
  </section>
</template>

<style scoped>
.yd-pg-ai__sub-tabs {
  display: flex;
  gap: 4px;
  padding: 8px 0 16px;
  border-bottom: 1px solid var(--vp-c-divider);
  margin-bottom: 16px;
}
.yd-pg-ai__sub-tab {
  padding: 6px 14px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}
.yd-pg-ai__sub-tab:hover {
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}
.yd-pg-ai__sub-tab--active {
  background: var(--yd-color-primary, #3b82f6);
  color: #fff;
}
.yd-pg-ai__content {
  min-height: 500px;
}
</style>
