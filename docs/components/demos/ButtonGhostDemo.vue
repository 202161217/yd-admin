<script setup>
import YdButton from "../../../src/components/base/button/button.vue";
</script>

<template>
  <div style="display: flex; gap: 8px; flex-wrap: wrap; padding: 8px; background: #1a1a2e">
    <YdButton ghost>幽灵按钮</YdButton>
    <YdButton variant="primary" ghost>主要幽灵</YdButton>
    <YdButton variant="success" ghost>成功幽灵</YdButton>
  </div>
</template>
