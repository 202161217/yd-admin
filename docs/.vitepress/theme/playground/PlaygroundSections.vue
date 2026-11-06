<script setup lang="ts">
import { ref } from "vue";
import PlaygroundLayout from "./PlaygroundLayout.vue";
import PlaygroundForm from "./PlaygroundForm.vue";
import PlaygroundDataDisplay from "./PlaygroundDataDisplay.vue";
import PlaygroundFeedback from "./PlaygroundFeedback.vue";
import PlaygroundNavigation from "./PlaygroundNavigation.vue";
import PlaygroundAI from "./PlaygroundAI.vue";
import PlaygroundLogin from "./PlaygroundLogin.vue";
import PlaygroundOther from "./PlaygroundOther.vue";

const sections = [
  { id: "layout", label: "Layout 布局" },
  { id: "form", label: "Form 表单" },
  { id: "data-display", label: "Data Display 数据展示" },
  { id: "feedback", label: "Feedback 反馈" },
  { id: "navigation", label: "Navigation 导航" },
  { id: "ai", label: "AI 组件" },
  { id: "login", label: "Login 登录" },
  { id: "other", label: "Other 其他" },
];

const activeSection = ref("layout");
</script>

<template>
  <div class="yd-pg-sections">
    <nav class="yd-pg-sections__nav">
      <button
        v-for="s in sections"
        :key="s.id"
        class="yd-pg-sections__nav-btn"
        :class="{ 'is-active': activeSection === s.id }"
        @click="activeSection = s.id"
      >
        {{ s.label }}
      </button>
    </nav>
    <div class="yd-pg-sections__content">
      <PlaygroundLayout v-if="activeSection === 'layout'" />
      <PlaygroundForm v-else-if="activeSection === 'form'" />
      <PlaygroundDataDisplay v-else-if="activeSection === 'data-display'" />
      <PlaygroundFeedback v-else-if="activeSection === 'feedback'" />
      <PlaygroundNavigation v-else-if="activeSection === 'navigation'" />
      <PlaygroundAI v-else-if="activeSection === 'ai'" />
      <PlaygroundLogin v-else-if="activeSection === 'login'" />
      <PlaygroundOther v-else-if="activeSection === 'other'" />
    </div>
  </div>
</template>

<style scoped>
.yd-pg-sections {
  padding: 16px 0;
}
.yd-pg-sections__nav {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 24px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--vp-c-divider);
}
.yd-pg-sections__nav-btn {
  padding: 6px 14px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 6px;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 13px;
  cursor: pointer;
  transition: all 0.15s;
}
.yd-pg-sections__nav-btn:hover {
  color: var(--vp-c-brand-1);
  border-color: var(--vp-c-brand-1);
}
.yd-pg-sections__nav-btn.is-active {
  background: var(--vp-c-brand-1);
  color: #fff;
  border-color: var(--vp-c-brand-1);
}
.yd-pg-sections__content {
  min-height: 400px;
}
</style>
