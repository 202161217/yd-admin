<script setup lang="ts">
import { ref, computed } from "vue";
import PlaygroundLayout from "./PlaygroundLayout.vue";
import PlaygroundForm from "./PlaygroundForm.vue";
import PlaygroundDataDisplay from "./PlaygroundDataDisplay.vue";
import PlaygroundNavigation from "./PlaygroundNavigation.vue";

const theme = ref<"light" | "dark" | "corporate">("light");
const fontSize = ref<"mini" | "small" | "medium" | "large">("medium");
const textDirection = ref<"ltr" | "rtl">("ltr");
const activeSection = ref<"layout" | "form" | "data" | "nav" | "ai">("layout");

const sectionTabs = computed(() => [
  { key: "layout" as const, label: "🧱 Layout 布局" },
  { key: "form" as const, label: "📝 Form 表单控件" },
  { key: "data" as const, label: "📊 DataDisplay 数据展示" },
  { key: "nav" as const, label: "🧭 Navigation & Feedback" },
  { key: "ai" as const, label: "🤖 AI Chat & Agent" },
]);
</script>

<template>
  <YdConfigProvider :size="fontSize" :theme="theme" :text-direction="textDirection">
    <div class="yd-pg">
      <header class="yd-pg-header">
        <div class="yd-pg-brand">
          <span class="yd-pg-logo">◆</span>
          <span class="yd-pg-title">YD Admin Playground</span>
        </div>
        <ThemeToggle
          :theme="theme"
          :size="fontSize"
          :direction="textDirection"
          @update:theme="theme = $event"
          @update:size="fontSize = $event"
          @update:direction="textDirection = $event"
        />
      </header>

      <nav class="yd-pg-tabs" role="tablist">
        <button
          v-for="tab in sectionTabs"
          :key="tab.key"
          :class="['yd-pg-tab', { 'yd-pg-tab--active': activeSection === tab.key }]"
          role="tab"
          :aria-selected="activeSection === tab.key"
          @click="activeSection = tab.key"
        >
          {{ tab.label }}
        </button>
      </nav>

      <main class="yd-pg-main">
        <PlaygroundLayout v-if="activeSection === 'layout'" />
        <PlaygroundForm v-else-if="activeSection === 'form'" />
        <PlaygroundDataDisplay v-else-if="activeSection === 'data'" />
        <PlaygroundNavigation v-else-if="activeSection === 'nav'" />
        <PlaygroundAI v-else-if="activeSection === 'ai'" />
      </main>
    </div>
  </YdConfigProvider>
</template>

<style scoped>
/* ===== All .yd-pg prefixed — NO global pollution ===== */
.yd-pg {
  min-height: 100vh;
  padding: 24px;
  max-width: 1400px;
  margin: 0 auto;
}
.yd-pg-header {
  position: sticky;
  top: 0;
  z-index: 30;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 24px;
  background: var(--vp-c-bg);
  border-bottom: 1px solid var(--vp-c-divider);
  backdrop-filter: blur(12px);
  margin-bottom: 0;
  border-radius: 8px 8px 0 0;
}
.yd-pg-brand {
  display: flex;
  align-items: center;
  gap: 12px;
}
.yd-pg-logo {
  font-size: 24px;
  color: var(--yd-color-primary, #3b82f6);
}
.yd-pg-title {
  font-family: var(--yd-font-display, system-ui);
  font-size: 20px;
  font-weight: 700;
}
.yd-pg-tabs {
  display: flex;
  gap: 4px;
  padding: 12px 16px;
  background: var(--vp-c-bg);
  border-bottom: 1px solid var(--vp-c-divider);
}
.yd-pg-tab {
  padding: 8px 16px;
  border-radius: 6px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--vp-c-text-2);
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.15s ease;
}
.yd-pg-tab:hover {
  background: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}
.yd-pg-tab--active {
  background: var(--yd-color-primary, #3b82f6);
  color: #fff;
}
.yd-pg-tab:focus-visible {
  outline: 2px solid var(--yd-color-primary, #3b82f6);
  outline-offset: 1px;
}
.yd-pg-main {
  padding: 20px 0 60px;
}
</style>
