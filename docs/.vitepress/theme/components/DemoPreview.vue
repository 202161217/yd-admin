<script setup>
defineProps({
  title: {
    type: String,
    default: "",
  },
});
</script>

<template>
  <div class="demo-preview">
    <div v-if="title" class="demo-title">{{ title }}</div>
    <div class="demo-content">
      <slot />
    </div>
  </div>
</template>

<style scoped>
.demo-preview {
  padding: 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 8px;
  margin: 24px 0;
  background: var(--vp-c-bg-soft);
}

.demo-title {
  font-weight: 600;
  margin-bottom: 12px;
  color: var(--vp-c-text-1);
}

.demo-content {
  min-height: 40px;
}
</style>
