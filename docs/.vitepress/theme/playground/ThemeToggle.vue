<script setup lang="ts">
// ThemeToggle: 完整三向切换（主题 3 档 / 尺寸 4 档 / 方向 2 档）
// 原 App.vue 的完整功能——迁移时丢失了 corporate 主题和 mini/small 尺寸档
defineProps<{
  theme: "light" | "dark" | "corporate";
  size: "mini" | "small" | "medium" | "large";
  direction: "ltr" | "rtl";
}>();

const emit = defineEmits<{
  "update:theme": [v: "light" | "dark" | "corporate"];
  "update:size": [v: "mini" | "small" | "medium" | "large"];
  "update:direction": [v: "ltr" | "rtl"];
}>();

const themeOrder: Array<"light" | "dark" | "corporate"> = ["light", "dark", "corporate"];
const sizeOrder: Array<"mini" | "small" | "medium" | "large"> = [
  "mini",
  "small",
  "medium",
  "large",
];

function cycleTheme(cur: string) {
  const idx = Math.max(0, themeOrder.indexOf(cur as any));
  const next = themeOrder[(idx + 1) % themeOrder.length]!;
  emit("update:theme", next);
}
function cycleSize(cur: string) {
  const idx = Math.max(0, sizeOrder.indexOf(cur as any));
  const next = sizeOrder[(idx + 1) % sizeOrder.length]!;
  emit("update:size", next);
}
function cycleDir(cur: string) {
  emit("update:direction", cur === "ltr" ? "rtl" : "ltr");
}

const themeIcon = (t: string) => (t === "light" ? "☀️" : t === "dark" ? "🌙" : "🏢");
</script>

<template>
  <div class="yd-pg-toggle">
    <!-- 主题：light → dark → corporate → light -->
    <YdButton size="small" variant="default" :title="`Theme: ${theme}`" @click="cycleTheme(theme)">
      {{ themeIcon(theme) }} {{ theme === "corporate" ? "🏢" : "" }}
    </YdButton>

    <!-- 尺寸：mini → small → medium → large → mini -->
    <YdButton size="small" :title="`Font size: ${size}`" @click="cycleSize(size)">
      {{ size.toUpperCase() }}
    </YdButton>

    <!-- 方向：ltr ↔ rtl -->
    <YdButton size="small" :title="`Text direction: ${direction}`" @click="cycleDir(direction)">
      {{ direction === "rtl" ? "RTL" : "LTR" }}
    </YdButton>
  </div>
</template>

<style scoped>
.yd-pg-toggle {
  display: flex;
  gap: 8px;
}
</style>
